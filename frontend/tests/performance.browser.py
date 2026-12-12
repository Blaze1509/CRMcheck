"""Comparable local frontend laboratory benchmark. No real API or database traffic.
Run: python -u tests/performance.browser.py
"""
import asyncio, collections, gzip, http.server, json, mimetypes, pathlib, threading, time, urllib.parse, sys
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]/'dist'
class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        path=(ROOT/urllib.parse.urlparse(self.path).path.lstrip('/')).resolve()
        if ROOT.resolve() not in path.parents and path!=ROOT.resolve(): self.send_error(403);return
        if not path.is_file():path=ROOT/'index.html'
        body=path.read_bytes();kind=mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        compressed='gzip' in self.headers.get('Accept-Encoding','') and path.suffix in ['.html','.js','.css']
        if compressed:body=gzip.compress(body)
        self.send_response(200);self.send_header('Content-Type',kind)
        if compressed:self.send_header('Content-Encoding','gzip')
        self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)
OBS="""window.__perfAudit={lcp:0,cls:0,tasks:[]};for(const type of ['largest-contentful-paint','layout-shift','longtask']){try{new PerformanceObserver(list=>{for(const e of list.getEntries()){if(type==='largest-contentful-paint'){window.__perfAudit.lcp=e.startTime;window.__perfAudit.lcpElement={tag:e.element?.tagName,src:e.element?.getAttribute('src'),text:e.element?.textContent?.slice(0,80),loadTime:e.loadTime,renderTime:e.renderTime};}if(type==='layout-shift'&&!e.hadRecentInput)window.__perfAudit.cls+=e.value;if(type==='longtask')window.__perfAudit.tasks.push(e.duration);}}).observe({type,buffered:true});}catch{}}"""
USER={'id':991,'username':'audit-user','role':'HOST','email':'audit@example.invalid','phone':'0000000000','createdAt':'2026-12-01T00:00:00Z'}
async def scenario(p,base,label,slow=False,records=0):
    browser=await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,args=['--disable-background-networking','--disable-component-update'])
    context=await browser.new_context(viewport={'width':1365,'height':900});await context.add_init_script(OBS)
    if records:
        await context.add_init_script("localStorage.setItem('auth-storage',"+json.dumps(json.dumps({'state':{'user':USER,'token':'audit-fixture-token'},'version':0}))+ ");window.WebSocket=class {constructor(){throw new Error('Socket disabled in rendering-only benchmark')}};")
    counts=collections.Counter();errors=[]
    calls=[{'id':i+1,'customerName':'Audit Customer '+str(i+1),'phone':str(9000000000+i),'address':'Audit','problem':'Audit','category':'Laptop','status':'PENDING','createdBy':'audit-user','createdAt':'2026-12-01T10:00:00Z','assignedTo':None,'callCount':1,'dcRequired':False,'lastCalledAt':'2026-12-01T10:00:00Z'} for i in range(records)]
    async def handle(route):
        u=urllib.parse.urlparse(route.request.url);path=u.path
        if path.startswith('/auth/') or u.port==4000 or u.hostname=='deploy-call-1.onrender.com':
            counts[path]+=1
            if path.startswith('/socket.io'):await route.fulfill(status=400,body='Audit');return
            if path=='/auth/me':data=USER
            elif path=='/auth/rate-limit-status':data={'isLocked':False,'remainingAttempts':5}
            elif path=='/calls':await asyncio.sleep(.2);data=calls
            elif path=='/users':data=[USER]
            elif path in ['/categories/protected','/categories']:data=[{'id':1,'name':'Laptop','isActive':True}]
            elif path=='/notifications/unread-count':data={'count':0}
            else:data=[]
            await route.fulfill(status=200,content_type='application/json',body=json.dumps(data));return
        if u.hostname=='127.0.0.1' and u.port==urllib.parse.urlparse(base).port:await route.continue_();return
        if u.hostname=='fonts.googleapis.com':await route.fulfill(status=200,content_type='text/css',body='');return
        await route.abort()
    await context.route('**/*',handle)
    page=await context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    cdp=await context.new_cdp_session(page)
    if slow:
        await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':93750,'connectionType':'cellular3g'})
        await cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
    start=time.perf_counter();await page.goto(base+('/' if records else '/login'),wait_until='load',timeout=90000)
    if records:await page.get_by_text('Audit Customer 1',exact=True).first.wait_for(state='attached',timeout=30000)
    else:await page.get_by_role('button',name='Sign In',exact=True).wait_for(timeout=30000)
    ready=(time.perf_counter()-start)*1000;await page.wait_for_timeout(1800)
    result=await page.evaluate("""()=>({...window.__perfAudit,dom:document.getElementsByTagName('*').length,heap:performance.memory?.usedJSHeapSize,resources:performance.getEntriesByType('resource').map(r=>({name:new URL(r.name).pathname,transfer:r.transferSize})),tableRows:document.querySelectorAll('tbody tr').length})""")
    out={'scenario':label,'ready_wall_ms':round(ready,1),'lcp_ms':round(result['lcp'],1),'lcp_element':result.get('lcpElement'),'cls':round(result['cls'],4),'dom_nodes':result['dom'],'heap_bytes':result['heap'],'longest_task_ms':max(result['tasks'],default=0),'resource_count':len(result['resources']),'resource_transfer_bytes':sum(r['transfer'] for r in result['resources']),'table_rows':result['tableRows'],'api_requests':dict(counts),'browser_errors':errors}
    print(json.dumps(out),flush=True);await context.close();await browser.close()
async def main(base):
    async with async_playwright() as p:
        for i in range(3):await scenario(p,base,'after_login_'+str(i+1))
        if '--normal-only' in sys.argv:return
        for i in range(3):await scenario(p,base,'after_login_slow_'+str(i+1),slow=True)
        await scenario(p,base,'after_dashboard_1000',records=1000)
if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:asyncio.run(main('http://127.0.0.1:'+str(server.server_address[1])))
    finally:server.shutdown();server.server_close()
