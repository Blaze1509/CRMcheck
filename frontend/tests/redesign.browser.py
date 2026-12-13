"""CRM presentation audit against isolated HTTP fixtures; never writes to a real API.
Run: python -u tests/redesign.browser.py [--baseline] [--quick]
Screenshots and machine-readable evidence: ../.tmp/redesign/.
"""
import asyncio, collections, importlib.util, json, pathlib, re, sys, threading, time, urllib.parse
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT.parent / '.tmp' / 'redesign'
BASELINE = '--baseline' in sys.argv
QUICK = '--quick' in sys.argv
spec = importlib.util.spec_from_file_location('perf', ROOT/'tests'/'performance.browser.py')
perf = importlib.util.module_from_spec(spec); spec.loader.exec_module(perf)
perf.ROOT = OUT/'baseline-dist' if BASELINE else ROOT/'dist'
API = next(line.split('=', 1)[1].strip().strip('\"\'') for line in (ROOT/'.env.production').read_text().splitlines() if line.startswith('VITE_API_URL='))
USER = dict(perf.USER, username='audit-user')
CALLS = [dict(id=i+1, customerName='Audit Customer '+str(i+1), phone=str(9000000000+i), address='Audit address', problem='Laptop service request', category='Laptop', status=['PENDING','IN_PROGRESS','COMPLETED'][i%3], createdBy='audit-user', createdAt='2026-12-01T10:00:00Z', assignedTo=None, callCount=1, dcRequired=False, lastCalledAt='2026-12-01T10:00:00Z') for i in range(12)]
CUSTOMERS = [dict(id=i+1, name='Audit Customer '+str(i+1), phone=str(9000000000+i), email='audit@example.invalid', address='Audit address', outsideCalls=2, carryInServices=1, totalInteractions=3, lastActivityDate='2026-12-01T00:00:00Z', createdAt='2026-12-01T00:00:00Z') for i in range(8)]
ROUTES = ['/','/sales-dashboard','/orders','/profile','/users','/analytics','/customers','/carry-in-service','/dc','/settings/categories','/settings/brands','/settings/locations','/login','/forgot-password','/secreturl','/secreturl/manage','/share/audit','/share/sales/audit','/share-service/audit']

async def context_for(browser, width, role='HOST', authenticated=True, records=12, empty=False, auth_status=200):
    user = dict(USER, role=role)
    context = await browser.new_context(viewport={'width': width, 'height': 900}, reduced_motion='reduce')
    if authenticated:
        await context.add_init_script("localStorage.setItem('auth-storage',"+json.dumps(json.dumps({'state':{'user':user,'token':'audit-fixture-token'},'version':0}))+ ");localStorage.setItem('adminToken','audit-fixture-admin');localStorage.setItem('adminUser',"+json.dumps(json.dumps(user))+");")
    counts=collections.Counter(); mutations=[]
    async def handle(route):
        url=route.request.url; u=urllib.parse.urlparse(url); p=u.path
        if url.startswith(API.rstrip('/')+'/'):
            p='/' + url[len(API.rstrip('/')):].split('?')[0].lstrip('/');counts[p]+=1
            status=200
            if route.request.method not in ['GET','OPTIONS']:mutations.append({'path':p,'method':route.request.method})
            if p=='/auth/me': data=user;status=auth_status
            elif 'rate-limit-status' in p:data={'isLocked':False,'remainingAttempts':5}
            elif p=='/auth/verify-secret':data={'success':True,'hasAccess':True}
            elif p=='/calls':data=[] if empty else [dict(CALLS[i%12],id=i+1,customerName='Audit Customer '+str(i+1)) for i in range(records)]
            elif p=='/users':data=[user]
            elif p=='/notifications/unread-count':data={'count':0}
            elif p in ['/categories/protected','/categories','/service-categories','/service-categories/protected']:data=[{'id':1,'name':'Laptop','isActive':True}]
            elif p=='/brands':data=[{'id':1,'name':'Audit Brand','isActive':True}]
            elif p=='/locations':data=[{'id':1,'name':'Audit Location','isActive':True}]
            elif p=='/customers/directory':data=[] if empty else CUSTOMERS
            elif p.startswith('/customers/') and p.endswith('/history'):data={'calls':CALLS[:1],'services':[],'nextCallCursor':None,'nextServiceCursor':None}
            elif p.startswith('/customers/phone/'):data={'found':False}
            elif p.startswith('/share') and p.endswith('/submit'):data={'success':True}
            elif p.startswith('/share'):data={'success':'invalid' not in p,'publicToken':'audit-public-token'}
            elif p=='/auth/login':data={'token':'audit-fixture-token','user':user}
            else:data=[]
            await route.fulfill(status=status,content_type='application/json',headers={'access-control-allow-origin': route.request.headers.get('origin','*'), 'access-control-allow-credentials':'true'},body=json.dumps(data));return
        if u.hostname=='127.0.0.1':await route.continue_();return
        await route.abort()
    await context.route('**/*',handle)
    await context.add_init_script(perf.OBS)
    return context,counts,mutations

async def measure(browser, base, label, auth=False, records=12):
    context,counts,_=await context_for(browser,1365,authenticated=auth,records=records)
    page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    start=time.perf_counter();await page.goto(base+('/' if auth else '/login'),wait_until='networkidle')
    if auth:await page.get_by_text('Audit Customer 1',exact=True).first.wait_for(state='attached')
    ready=(time.perf_counter()-start)*1000
    await page.wait_for_timeout(300)
    metrics=await page.evaluate('()=>({...window.__perfAudit,dom:document.getElementsByTagName("*").length,rows:document.querySelectorAll("tbody tr").length,resources:performance.getEntriesByType("resource").length})')
    await page.screenshot(path=str(OUT/(label+'.png')),full_page=True)
    await context.close()
    return dict(scenario=label,ready_wall_ms=round(ready,1),lcp_ms=metrics['lcp'],cls=metrics['cls'],dom=metrics['dom'],rows=metrics['rows'],resources=metrics['resources'],longest_task_ms=max(metrics['tasks'],default=0),api_requests=dict(counts),errors=errors)

async def audit(browser,base):
    results=[]
    for width in [1440,768,390]:
        context,counts,mutations=await context_for(browser,width)
        page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        for route in ROUTES:
            errors.clear();await page.goto(base+route,wait_until='networkidle')
            await page.wait_for_timeout(150)
            if route=='/users':
                await page.locator('input[type="password"]').first.fill('fixture-only')
                await page.get_by_role('button',name='Verify Access',exact=True).click()
                await page.wait_for_timeout(150)
            overflow=await page.evaluate('document.documentElement.scrollWidth > window.innerWidth + 1')
            headings=await page.locator('h1,h2').all_text_contents()
            if route.startswith('/share'):
                assert 'Invalid or Expired Link' not in headings, (route, dict(counts))
            result=dict(route=route,width=width,overflow=overflow,headings=headings[:3],errors=list(errors))
            results.append(result)
            (OUT/'page-progress.json').write_text(json.dumps(results,indent=2))
            print(json.dumps(result),flush=True)
            name=route.strip('/').replace('/','-') or 'dashboard'
            await page.screenshot(path=str(OUT/(str(width)+'-'+name+'.png')),full_page=True)
        # Shared mobile navigation, collapse, notifications and modal keyboard behavior.
        await page.goto(base+'/',wait_until='networkidle')
        if width<1024:
            await page.get_by_role('button',name='Open navigation',exact=True).click()
            assert await page.locator('.crm-sidebar').is_visible()
            await page.keyboard.press('Escape');assert not await page.locator('.crm-sidebar').is_visible()
        else:
            await page.get_by_role('button',name='Collapse sidebar',exact=True).click()
            assert await page.locator('.crm-sidebar').evaluate('(el)=>el.getBoundingClientRect().width')==72
            await page.get_by_role('button',name='Expand sidebar',exact=True).click()
        await page.get_by_role('button',name='Notifications',exact=True).click()
        await page.get_by_text('No notifications to display').wait_for()
        await page.get_by_role('button',name='Notifications',exact=True).click()
        await page.get_by_role('button',name='Add New Call',exact=True).click()
        dialog=page.get_by_role('dialog');await dialog.wait_for()
        assert await dialog.get_attribute('aria-labelledby')
        assert await page.evaluate('document.querySelector("[role=dialog]").contains(document.activeElement)')
        await page.screenshot(path=str(OUT/(str(width)+'-add-call-dialog.png')),full_page=True)
        await page.keyboard.press('Escape');await dialog.wait_for(state='hidden')
        assert await page.get_by_role('button',name='Add New Call',exact=True).evaluate('(el)=>el===document.activeElement')
        assert not mutations or all(m['path']=='/auth/verify-secret' for m in mutations),mutations
        await context.close()
    assert not [r for r in results if r['overflow'] or r['errors']], results
    return results

async def roles(browser,base):
    results=[]
    for role in ['HOST','ADMIN','ENGINEER','SALES_EXECUTIVE','TALLY_CALLER','SALES_ADMIN','ACCOUNTANT','COMPANY_PAYROLL','COMPANY_BASED_ACCESS']:
        context,_,_=await context_for(browser,1365,role=role)
        page=await context.new_page();await page.goto(base+'/',wait_until='networkidle')
        links=await page.locator('.crm-navigation a').evaluate_all('(els)=>els.map(e=>e.getAttribute("href"))')
        expected=[]
        if role not in ['SALES_EXECUTIVE','TALLY_CALLER','SALES_ADMIN','ACCOUNTANT','COMPANY_PAYROLL','COMPANY_BASED_ACCESS']:expected+=['/','/carry-in-service']
        if role in ['HOST','ADMIN']:expected+=['/dc']
        if role=='HOST':expected+=['/users','/customers','/analytics']
        if role in ['HOST','SALES_EXECUTIVE','TALLY_CALLER','SALES_ADMIN']:expected+=['/sales-dashboard']
        if role in ['HOST','ACCOUNTANT','SALES_EXECUTIVE','COMPANY_PAYROLL','SALES_ADMIN','COMPANY_BASED_ACCESS']:expected+=['/orders']
        assert links==expected,(role,links,expected)
        if role!='HOST':
            await page.goto(base+'/settings/brands',wait_until='networkidle')
            assert '/settings/brands' not in page.url
        results.append(dict(role=role,links=links,pass_=True));await context.close()
    return results

async def workflows(browser,base):
    results=[]
    context,counts,mutations=await context_for(browser,1440)
    page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    await page.goto(base+'/',wait_until='networkidle')
    search=page.get_by_placeholder('Search customer, phone, category, or notes...')
    await search.fill('Audit Customer 12')
    assert await page.locator('tbody tr').count()==1
    await search.fill('')
    header=page.get_by_role('columnheader',name=re.compile('Customer'))
    await header.focus();await page.keyboard.press('Enter')
    assert await header.get_attribute('aria-sort')=='ascending'
    await page.keyboard.press('Enter');assert await header.get_attribute('aria-sort')=='descending'
    results.append('Call search and keyboard sorting retain their existing behavior')
    await page.goto(base+'/settings/brands',wait_until='networkidle')
    await page.get_by_role('button',name='Add Brand',exact=True).click()
    dialog=page.get_by_role('dialog');await dialog.wait_for()
    await dialog.locator('input').first.fill('Audit Draft')
    await page.keyboard.press('Escape');await dialog.wait_for(state='hidden')
    assert not mutations
    results.append('Settings create dialog accepts input and cancels without a mutation')
    await page.goto(base+'/share/audit',wait_until='networkidle')
    await page.locator('input[name="customerName"]').fill('Audit Submission')
    await page.locator('input[name="phone"]').fill('9000000000')
    await page.locator('select[name="category"]').select_option(label='Laptop')
    await page.locator('textarea[name="address"]').fill('Fixture address')
    await page.locator('textarea[name="problem"]').fill('Fixture service request')
    await page.get_by_role('button',name='Submit Service Call Request',exact=True).click()
    await page.get_by_role('heading',name='Request Submitted Successfully!',exact=True).wait_for()
    assert mutations==[{'path':'/share/audit/submit','method':'POST'}],mutations
    results.append('Public call form validates and submits to the existing endpoint; success state renders')
    await page.goto(base+'/share/invalid',wait_until='networkidle')
    await page.get_by_role('heading',name='Invalid or Expired Link',exact=True).wait_for()
    assert not errors,errors
    results.append('Expired shared-link error state renders')
    await context.close()
    context,_,_=await context_for(browser,390,empty=True)
    page=await context.new_page();await page.goto(base+'/',wait_until='networkidle')
    assert await page.locator('tbody tr').count()==0
    assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
    results.append('Empty mobile call view renders without overflow')
    await context.close()
    return results

async def main(base):
    async with async_playwright() as p:
        edge = '--edge-smoke' in sys.argv
        executable = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' if edge else r'C:\Program Files\Google\Chrome\Application\chrome.exe'
        browser=await p.chromium.launch(executable_path=executable,headless=True,args=['--disable-background-networking','--disable-component-update'])
        if edge:
            results=[]
            for width in [1440,390]:
                context,_,_=await context_for(browser,width)
                page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                for route in ['/','/orders','/settings/brands','/login','/share/audit','/secreturl/manage']:
                    errors.clear();await page.goto(base+route,wait_until='networkidle')
                    assert not errors,errors
                    assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
                    results.append({'route':route,'width':width,'pass':True})
                await context.close()
            (OUT/'edge-browser.json').write_text(json.dumps({'browser_version':browser.version,'pages':results},indent=2))
            print(json.dumps({'edge_passed':len(results),'browser_version':browser.version}),flush=True)
            await browser.close();return
        prefix='before' if BASELINE else 'after'
        measurements=[]
        for i in range(3):measurements.append(await measure(browser,base,prefix+'-login-'+str(i+1)))
        measurements.append(await measure(browser,base,prefix+'-dashboard-1000',auth=True,records=1000))
        report={'measurements':measurements}
        if not BASELINE and not QUICK:report.update(pages=await audit(browser,base),roles=await roles(browser,base),workflows=await workflows(browser,base))
        (OUT/(prefix+('-performance.json' if QUICK else '-browser.json'))).write_text(json.dumps(report,indent=2),encoding='utf-8')
        print(json.dumps(report),flush=True);await browser.close()

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    server=perf.http.server.ThreadingHTTPServer(('127.0.0.1',0),perf.Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:asyncio.run(main('http://127.0.0.1:'+str(server.server_address[1])))
    finally:server.shutdown();server.server_close()
