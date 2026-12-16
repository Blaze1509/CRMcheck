"""Structural presentation regressions against isolated API fixtures; no live API access."""
import asyncio,importlib.util,json,pathlib,threading,urllib.parse,re,zipfile
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('audit',pathlib.Path(__file__).with_name('ui-transformation.browser.py'));a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
OUT=a.OUT
async def main(base):
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
  results=[]
  context,counts,mutations=await a.context_for(browser,1440)
  page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  requests=[];page.on('request',lambda r:requests.append(r.url) if r.url.startswith(a.API+'/calls?') else None)
  await page.goto(base+'/',wait_until='networkidle')
  assert await page.locator('.crm-table--calls thead th').count()==8
  assert await page.locator('button.crm-column-sort').count()==9
  for label,key in [('customer','customer'),('contact','phone'),('category','category'),('problem','problem'),('status','status'),('ownership','assignment'),('date','date'),('instructions','engineerRemark'),('completion','completionRemark')]:
   control=page.get_by_role('button',name='Sort by '+label,exact=True)
   await control.focus();await page.keyboard.press('Enter');await page.wait_for_timeout(100)
   query=urllib.parse.parse_qs(urllib.parse.urlparse(requests[-1]).query)
   assert query.get('sort')==[key] and query.get('dir')==['asc'],(label,query)
  results.append('All nine call sort operations remain keyboard accessible and send the original server keys')
  for path,endpoint,controls in [
   ('/carry-in-service','/carry-in-services',[('customer','customer'),('phone','phone'),('category','category'),('description','description'),('status','status'),('date & time','date'),('users','users')]),
   ('/customers','/customers/directory',[('customer','name'),('contact','phone'),('calls','outsideCalls'),('services','carryInServices'),('total','totalInteractions'),('status','status'),('last activity','lastActivityDate')]),
   ('/orders','/orders',[('firm','firm'),('order remark','remark'),('called by','calledBy'),('status','status'),('created by','createdBy'),('created at','date')])]:
   urls=[]
   def capture(request):
    if request.url.startswith(a.API+endpoint+'?'):urls.append(request.url)
   page.on('request',capture)
   await page.goto(base+path,wait_until='networkidle')
   assert await page.locator('button.crm-column-sort').count()==len(controls)
   for label,key in controls:
    await page.get_by_role('button',name='Sort by '+label,exact=True).focus();await page.keyboard.press('Enter');await page.wait_for_timeout(120)
    query=urllib.parse.parse_qs(urllib.parse.urlparse(urls[-1]).query)
    assert query.get('sort')==[key],(path,label,query)
   page.remove_listener('request',capture)
  results.append('All twenty workshop, customer and order sort controls retain their original server sort contracts')
  await page.goto(base+'/',wait_until='networkidle')
  before=counts['/calls'];await page.locator('summary').filter(has_text='Date range').click();assert counts['/calls']==before
  await page.get_by_label('Date Field',exact=True).select_option('createdAt')
  await page.get_by_label('Start Date',exact=True).fill('2026-12-01');await page.get_by_label('End Date',exact=True).fill('2026-12-10')
  await page.get_by_role('button',name='Apply',exact=True).click();await page.wait_for_timeout(150)
  assert 'dateField=createdAt' in requests[-1]
  await page.locator('summary').filter(has_text='Date range').click()
  await page.get_by_placeholder('Search customer, phone, category, or notes...').fill('Audit')
  await page.wait_for_timeout(450)
  assert 'dateField=createdAt' in requests[-1] and 'q=Audit' in requests[-1]
  await page.locator('summary').filter(has_text='Date range').click()
  assert await page.get_by_label('Start Date',exact=True).input_value()=='2026-12-01'
  results.append('Date filters retain their values and applied queries while the refinement section is collapsed')
  await page.goto(base+'/',wait_until='networkidle')
  await page.get_by_role('button',name='Audit Customer 1',exact=True).click();await page.get_by_role('dialog').wait_for()
  await page.screenshot(path=str(OUT/'1440-call-details-restructured.png'),full_page=True)
  await page.keyboard.press('Escape')
  await page.goto(base+'/',wait_until='networkidle')
  assert not await page.locator('script[src*="exceljs"]').count()
  await page.get_by_role('button',name='Export Excel',exact=True).click()
  await page.locator('input[type=radio][value=all]').check()
  await page.get_by_role('button',name=re.compile('Next Step')).click()
  await page.get_by_label('Secret Password',exact=True).fill('fixture-only')
  async with page.expect_download() as info:await page.get_by_role('button',name='Download Excel',exact=True).click()
  download=await info.value;target=OUT/'calls-regression.xlsx';await download.save_as(str(target))
  with zipfile.ZipFile(target) as book:
   assert 'xl/worksheets/sheet1.xml' in book.namelist()
   shared=book.read('xl/sharedStrings.xml').decode();assert 'Audit Customer 1' in shared and 'Audit Customer 12' in shared
  assert mutations==[dict(path='/auth/verify-secret',method='POST')],mutations
  results.append('The existing password-gated export downloads a valid workbook containing the twelve fixture records')
  assert not errors,errors;await context.close()
  engineers=[dict(name='Engineer Alpha',totalAssigned=3,completed=2,pending=1,completionRate=67,avgResolutionTime=120),dict(name='Engineer Beta',totalAssigned=10,completed=8,pending=2,completionRate=80,avgResolutionTime=3.5),dict(name='Engineer Gamma',totalAssigned=5,completed=1,pending=4,completionRate=20,avgResolutionTime=12.25)]
  for width in [1440,390]:
   context,_,_=await a.context_for(browser,width)
   await context.route(re.compile(re.escape(a.API)+'/analytics/engineers.*'),lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(engineers)))
   page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   await page.goto(base+'/analytics',wait_until='networkidle')
   summary=await page.locator('.crm-report-summary').inner_text();assert 'Engineers\n3' in summary and 'Completed calls\n11' in summary and 'Pending calls\n7' in summary,summary
   assert await page.locator('.crm-engineer-bar-group').count()==3
   assert await page.locator('.crm-engineer-bar-group .crm-chart-fill').count()==9
   assert '3.5h' in await page.locator('.crm-resolution-chart').inner_text()
   assert '80%' in await page.locator('.crm-rate-chart').inner_text()
   assert not await page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
   await page.screenshot(path=str(OUT/(str(width)+'-analytics-comparisons.png')),full_page=True)
   assert not errors,errors;await context.close()
  results.append('Workload, completion rate, resolution times and summary totals reflect the supplied three-engineer API response at desktop/mobile widths')
  context,_,_=await a.context_for(browser,1440,role='COMPANY_BASED_ACCESS');page=await context.new_page()
  await page.goto(base+'/orders',wait_until='networkidle')
  for label in ['Edit','Hold','Bill','Transport','Cancel','Revert']:assert not await page.get_by_role('button',name=label,exact=True).count(),label
  assert not await page.get_by_text('Audit Brand',exact=True).count()
  results.append('Company-scoped orders retain the existing read-only actions and HOST-only brand visibility')
  await context.close();await browser.close()
  (OUT/'structural-browser.json').write_text(json.dumps(dict(checks=results),indent=2));print(json.dumps(results,indent=2))
if __name__=='__main__':
 server=a.perf.http.server.ThreadingHTTPServer(('127.0.0.1',0),a.perf.Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:asyncio.run(main('http://127.0.0.1:'+str(server.server_address[1])))
 finally:server.shutdown();server.server_close()
