"""Run with: python tests/realtime.browser.py (requires installed Python Playwright + Chrome).
Uses the existing production build and an isolated Socket.IO/HTTP fixture. No real API or DB.
"""
import asyncio
import json
import re
import zipfile
import os
from pathlib import Path
import subprocess
import time
import urllib.parse
import urllib.request
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]
USER = {"id": 991, "username": "audit-user", "role": "HOST", "email": "audit@example.invalid", "phone": "0000000000", "createdAt": "2026-12-01T00:00:00Z"}
SERVER = r"""
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {createRequire} = require('node:module');
const {Server} = createRequire(path.resolve('../backend/package.json'))('socket.io');
const root = path.resolve('dist');
const user = JSON.parse(process.env.AUDIT_USER);
const apiOrigin = process.env.AUDIT_API_ORIGIN;
let calls = Array.from({length:100},(_,i)=>({id:i+1,customerName:'Audit Customer '+(i+1),phone:String(9000000000+i),address:'Audit',problem:'Audit',category:'Laptop',status:'PENDING',createdBy:user.username,createdAt:'2026-12-01T10:00:00Z',assignedTo:null,callCount:1,dcRequired:false,lastCalledAt:'2026-12-01T10:00:00Z'}));
let orders = [];
let unreadCount = 0;
let authStatus = 200;
let counts = {};
let totalConnections = 0;
let rejectedConnections = 0;
let categoryDelay = 300;
let lastOrdersQuery = '';
const json = (res,data,status=200) => { res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data)); };
const server = http.createServer(async(req,res)=>{
 const url = new URL(req.url,'http://fixture');const route=url.pathname;
 if(route==='/_audit/auth-status'){authStatus=Number(url.searchParams.get('status'));return json(res,{ok:true});}
 if(route==='/_audit/state')return json(res,{active:io.engine.clientsCount,totalConnections,rejectedConnections,counts,lastOrdersQuery,socketIds:[...io.sockets.sockets.keys()]});
 if(route==='/_audit/drop'){for(const s of io.sockets.sockets.values())s.conn.close();return json(res,{ok:true});}
 if(route==='/_audit/logout'){io.emit('force_logout',{message:'Audit session revoked'});io.disconnectSockets(true);return json(res,{ok:true});}
 if(route==='/_audit/order'){
  const order={id:990,salesEntryId:991,orderRemark:'Audit order',status:'PENDING',brandName:'Audit Brand',dispatchFrom:'Audit Location',createdBy:user.username,createdById:user.id,createdAt:'2026-12-12T10:00:00Z',holds:[],salesEntry:{id:991,firmName:'Audit Firm Record',city:'Audit City',area:'Audit Area',contactPerson1Name:'Audit Contact',contactPerson1Number:'0000000000',gstNo:'AUDIT'}};
  orders=[order];io.emit('order_created',order);return json(res,{ok:true});
 }
 if(route==='/_audit/notification'){unreadCount++;io.emit('notification_created',{id:unreadCount,userId:user.username,message:'Audit notification '+unreadCount,type:'CALL',isRead:false,createdAt:new Date().toISOString()});return json(res,{ok:true});}
 if(route==='/_audit/reset-counts'){counts={};return json(res,{ok:true});}
 if(route==='/_audit/category-delay'){categoryDelay=Number(url.searchParams.get('ms'));return json(res,{ok:true});}
 const api = {
  '/auth/me':user,'/auth/verify-secret':{success:true,hasAccess:true},'/auth/rate-limit-status':{isLocked:false,remainingAttempts:5},
  '/calls':calls,'/calls/dc':[],'/users':[user],'/orders':orders,
  '/categories/protected':[{id:1,name:'Laptop',isActive:true}],
  '/service-categories/protected':[{id:1,name:'Laptop',isActive:true}],
  '/brands':[{id:1,name:'Audit Brand',isActive:true}],'/locations':[{id:1,name:'Audit Location',isActive:true}],
  '/carry-in-services':[],'/sales-entries':[],'/sales-logs':[],'/notifications/unread-count':{count:unreadCount},'/notifications':[],
  '/customers/directory':[{id:991,name:'Audit Directory Customer',phone:'9000000000',outsideCalls:1,carryInServices:0,totalInteractions:1,createdAt:'2026-12-01T00:00:00Z'}],'/customers/991/history':{calls:[calls[0]],services:[],nextCallCursor:null,nextServiceCursor:null},'/cities':[],'/areas':[]
 };
 if(Object.hasOwn(api,route)&&!req.headers.accept?.includes('text/html')){
  counts[route]=(counts[route]||0)+1;
  if(route==='/auth/me'&&authStatus!==200)return json(res,{error:authStatus===401?'Invalid token':'Authentication is temporarily unavailable'},authStatus);
  if(route==='/orders')lastOrdersQuery=url.search;
  if(route==='/categories/protected')await new Promise(r=>setTimeout(r,categoryDelay));
  return json(res,api[route]);
 }
 const requested=path.resolve(root,'.'+decodeURIComponent(route));
 if(requested!==root&&!requested.startsWith(root+path.sep))return json(res,{error:'Invalid path'},400);
 let file=requested;
 if(!fs.existsSync(file)||!fs.statSync(file).isFile())file=path.join(root,'index.html');
 let data=fs.readFileSync(file);const ext=path.extname(file);
 if(ext==='.js')data=Buffer.from(data.toString().split(apiOrigin).join('http://127.0.0.1:'+server.address().port));
 if(ext==='.html')data=Buffer.from(data.toString().replace(/<link[^>]*https:\/\/fonts\.[^>]*>/g,''));
 res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png'})[ext]||'application/octet-stream'});res.end(data);
});
const io=new Server(server,{cors:{origin:true}});
io.use((socket,next)=>{if(socket.handshake.auth.token!=='audit-fixture-token'){rejectedConnections++;return next(new Error('Invalid token'));}next();});
io.on('connection',()=>{totalConnections++;});
server.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({port:server.address().port})));
"""

def control(base, path):
    with urllib.request.urlopen(base + path, timeout=5) as response:
        return json.load(response)

async def wait_state(base, predicate, timeout=15):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        state = await asyncio.to_thread(control, base, '/_audit/state')
        if predicate(state):
            return state
        await asyncio.sleep(.1)
    raise AssertionError(('Fixture state did not converge', state))

def token_script(token):
    return "if (!sessionStorage.getItem('audit-initialized')) { localStorage.setItem('auth-storage'," + json.dumps(json.dumps({'state':{'user':USER,'token':token},'version':0})) + "); sessionStorage.setItem('audit-initialized','1'); }"

async def main():
    origin = next(line.split('=',1)[1].strip().strip('\"\'') for line in (ROOT/'.env.production').read_text().splitlines() if line.startswith('VITE_API_URL='))
    env = dict(os.environ, AUDIT_USER=json.dumps(USER), AUDIT_API_ORIGIN=origin)
    fixture = subprocess.Popen(['node','-e',SERVER],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    try:
        line = await asyncio.to_thread(fixture.stdout.readline)
        if not line:
            raise RuntimeError(fixture.stderr.read())
        base='http://127.0.0.1:'+str(json.loads(line)['port'])
        async with async_playwright() as p:
            browser=await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
            context=await browser.new_context(viewport={'width':1365,'height':900})
            await context.add_init_script(token_script('audit-fixture-token'))
            page=await context.new_page(); errors=[]; external=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r: external.append(r.url) if urllib.parse.urlparse(r.url).hostname not in ['127.0.0.1','localhost'] else None)
            await page.goto(base+'/',wait_until='load')
            await page.get_by_text('Audit Customer 1',exact=True).first.wait_for()
            await wait_state(base, lambda s: s['active']==1 and len(s['socketIds'])==1)
            await page.wait_for_timeout(700)
            initial=control(base,'/_audit/state')
            assert initial['counts'].get('/categories/protected')==1, initial
            assert await page.locator('tbody tr').count()==100
            before_export=await page.evaluate("performance.getEntriesByType('resource').map(r=>r.name)")
            assert not any('exceljs.min-' in name for name in before_export)
            await page.get_by_role('button',name='Export Excel',exact=True).click()
            await page.locator('input[type=radio][value=all]').check()
            await page.get_by_role('button',name=re.compile('Next Step')).click()
            await page.locator('input[type=password]').fill('audit-secret')
            async with page.expect_download(timeout=20000) as download_info:
                await page.get_by_role('button',name='Download Excel',exact=True).click()
            download=await download_info.value
            assert download.suggested_filename.endswith('.xlsx')
            with zipfile.ZipFile(await download.path()) as workbook:
                assert 'xl/workbook.xml' in workbook.namelist()
                assert b'Audit Customer 1' in workbook.read('xl/sharedStrings.xml')
            after_export=await page.evaluate("performance.getEntriesByType('resource').map(r=>r.name)")
            assert any('exceljs.min-' in name for name in after_export)
            await page.set_viewport_size({'width':390,'height':844})
            await page.get_by_text('Audit Customer 1',exact=True).first.wait_for(state='visible')
            assert await page.locator('tbody tr').count()==0
            await page.set_viewport_size({'width':1365,'height':900})
            await page.locator('tbody tr').first.wait_for()
            assert await page.locator('tbody tr').count()==100
            print(json.dumps({'test':'on-demand Excel export workbook and desktop/mobile view isolation','passed':True,'rows_exported':100,'desktop_rows':100,'mobile_table_rows':0}))
            for route in ['/orders','/carry-in-service','/settings/brands','/settings/locations','/settings/categories','/dc','/']:
                if route.startswith('/settings/'):
                    settings_toggle = page.get_by_role('button',name='Settings',exact=True).first
                    if await settings_toggle.get_attribute('aria-expanded') != 'true':
                        await settings_toggle.click()
                await page.locator('a[href="'+route+'"]').first.click()
                await page.wait_for_url(base+route)
                await page.wait_for_timeout(100)
                state=control(base,'/_audit/state')
                assert state['totalConnections']==initial['totalConnections'], (route,state)
                assert state['socketIds']==initial['socketIds'], (route,state)
            await page.locator('a[href="/orders"]').first.click()
            await page.wait_for_url(base+'/orders')
            control(base,'/_audit/order')
            await page.get_by_text('Audit Firm Record',exact=True).first.wait_for()
            dates=page.locator('input[type=date]')
            if await dates.count()>=2:
                await dates.first.fill('2026-12-01')
                await wait_state(base, lambda s: 'startDate=2026-12-01' in s['lastOrdersQuery'])
            before=control(base,'/_audit/state')
            control(base,'/_audit/drop')
            await wait_state(base, lambda s: s['totalConnections']>before['totalConnections'] and s['active']==1 and s['counts'].get('/orders',0)>before['counts']['/orders'])
            recovered=control(base,'/_audit/state')
            assert recovered['counts']['/orders']==before['counts']['/orders']+1, recovered
            assert recovered['lastOrdersQuery']==before['lastOrdersQuery'], recovered
            await page.get_by_role('button',name='Notifications',exact=True).click()
            await wait_state(base, lambda s: s['counts'].get('/notifications',0)>=1)
            notification_before=control(base,'/_audit/state')
            control(base,'/_audit/notification')
            await page.get_by_text('Audit notification 1',exact=True).first.wait_for()
            await wait_state(base, lambda s: s['counts'].get('/notifications/unread-count',0)>notification_before['counts']['/notifications/unread-count'])
            notification_after=control(base,'/_audit/state')
            assert notification_after['counts'].get('/notifications',0)==notification_before['counts'].get('/notifications',0), notification_after
            print(json.dumps({'test':'shared lookup requests and event-driven notification list updates','passed':True,'category_requests_for_100_calls':initial['counts'].get('/categories/protected'),'notification_list_refetches_on_event':0}))
            await page.get_by_role('button',name='Notifications',exact=True).click()
            await page.locator('a[href="/customers"]').first.click()
            await page.wait_for_url(base+'/customers')
            history_before=control(base,'/_audit/state')
            await page.get_by_text('Audit Directory Customer',exact=True).first.click()
            await page.get_by_text('Service Calls History (1)',exact=False).first.wait_for()
            history_after=control(base,'/_audit/state')
            assert history_after['counts'].get('/calls',0)==history_before['counts'].get('/calls',0)
            assert history_after['counts'].get('/carry-in-services',0)==history_before['counts'].get('/carry-in-services',0)
            assert history_after['counts'].get('/customers/991/history',0)==1
            assert await page.evaluate("getComputedStyle(document.body).overflow")=='hidden'
            await page.get_by_role('button',name='Close Details',exact=True).click()
            assert await page.evaluate("getComputedStyle(document.body).overflow")!='hidden'
            print(json.dumps({'test':'targeted customer history and native modal scroll lock','passed':True,'history_requests':1,'whole_business_history_requests':0}))
            control(base,'/_audit/logout')
            await page.wait_for_url(base+'/login')
            await page.wait_for_timeout(1500)
            after=control(base,'/_audit/state')
            assert after['active']==0, after
            assert after['totalConnections']==recovered['totalConnections'], after
            assert not errors, errors
            assert not external, external
            print(json.dumps({'test':'real Socket.IO navigation, event delivery, network recovery and forced logout','passed':True,'initial_connections':initial['totalConnections'],'connections_after_navigation':before['totalConnections'],'active_after_logout':after['active'],'recovery_order_refreshes':recovered['counts']['/orders']-before['counts']['/orders'],'category_requests_after_item_02':initial['counts'].get('/categories/protected'),'browser_errors':errors}))
            await context.close()
            context=await browser.new_context();await context.add_init_script(token_script('invalid-fixture-token'));page=await context.new_page()
            await page.goto(base+'/orders');await page.wait_for_url(base+'/login');await page.wait_for_timeout(1200)
            assert control(base,'/_audit/state')['active']==0
            print(json.dumps({'test':'invalid socket credentials reject session without reconnect loop','passed':True}))
            await context.close()
            control(base,'/_audit/auth-status?status=503')
            context=await browser.new_context();await context.add_init_script(token_script('audit-fixture-token'));page=await context.new_page()
            calls_before=control(base,'/_audit/state')['counts'].get('/calls',0)
            await page.goto(base+'/')
            await page.get_by_role('heading',name='Connection temporarily unavailable',exact=True).wait_for()
            assert await page.evaluate("JSON.parse(localStorage.getItem('auth-storage')).state.token")=='audit-fixture-token'
            assert control(base,'/_audit/state')['counts'].get('/calls',0)==calls_before
            assert control(base,'/_audit/state')['active']==0
            control(base,'/_audit/auth-status?status=200')
            await page.get_by_role('button',name='Retry connection',exact=True).click()
            await page.get_by_text('Audit Customer 1',exact=True).first.wait_for()
            await wait_state(base,lambda state:state['active']==1)
            assert await page.evaluate("JSON.parse(localStorage.getItem('auth-storage')).state.token")=='audit-fixture-token'
            print(json.dumps({'test':'temporary database/session outage preserves token, blocks private reads and recovers on retry','passed':True}))
            await context.close();await wait_state(base,lambda state:state['active']==0)
            control(base,'/_audit/auth-status?status=401')
            context=await browser.new_context();await context.add_init_script(token_script('audit-fixture-token'));page=await context.new_page()
            await page.goto(base+'/')
            await page.wait_for_url(base+'/login')
            assert await page.evaluate("JSON.parse(localStorage.getItem('auth-storage')).state.token") is None
            print(json.dumps({'test':'explicit invalid-session response still clears credentials and redirects to login','passed':True}))
            await context.close();await browser.close()

    finally:
        fixture.terminate()
        try: fixture.wait(timeout=5)
        except subprocess.TimeoutExpired: fixture.kill();fixture.wait()

if __name__=='__main__': asyncio.run(main())
