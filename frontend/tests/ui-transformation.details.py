"""Additional fixture-only dialog, access and accessibility checks.
Run after ui-transformation.browser.py; uses its immutable after-dist snapshot.
"""
import asyncio, importlib.util, json, pathlib, threading, re, sys
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('audit',pathlib.Path(__file__).with_name('ui-transformation.browser.py'))
audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(audit)
OUT=audit.OUT
CASES={
 '/':['Add New Call','Export Excel','Share Form','Edit','Assign','Complete'],
 '/orders':['Add Order','Export Excel','Hold','Bill','Transport','Revert','Edit','Cancel'],
 '/sales-dashboard':['Add Firm Entry','Export Excel','Log Visit','Log Call','Edit Entry','Audit Firm'],
 '/carry-in-service':['Add Service Ticket','Edit','Complete','Deliver'],
 '/dc':['Complete challan'],
 '/settings/categories':['Add Call Category','Add Service Category','Edit'],
 '/settings/brands':['Add Brand','Edit','Products'],
 '/settings/locations':['Add Location','Edit'],
 '/secreturl/manage':['Add New User','Edit'],
}
if '--keyboard-only' in sys.argv:CASES={}

async def main(base):
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
  results=[];semantics=[];keyboard=[]
  for width in [1440,390]:
   context,counts,mutations=await audit.context_for(browser,width)
   page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   for route,names in CASES.items():
    await page.goto(base+route,wait_until='networkidle')
    semantics.append(dict(route=route,width=width,issues=await page.evaluate('''()=>[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e=>e.getClientRects().length&&!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!['checkbox','radio','file'].includes(e.type)).map(e=>({tag:e.tagName,type:e.type,placeholder:e.placeholder}))''')))
    for name in names:
     errors.clear()
     # Reload each workflow so a nested confirmation cannot leak into the next case.
     await page.goto(base+route,wait_until='networkidle')
     button=page.get_by_role('button',name=name,exact=True).first
     if not await button.count():button=page.locator('button[title="'+name+'"]').first
     if not await button.count():
      # Mobile card edit actions may use a shorter accessible name.
      if name=='Edit Entry':button=page.get_by_role('button',name='Edit',exact=True).first
     if not await button.count():
      results.append(dict(route=route,width=width,action=name,status='unavailable',buttons=await page.get_by_role('button').all_text_contents()));continue
     try:
      await button.click(timeout=5000)
      dialog=page.get_by_role('dialog').last;await dialog.wait_for(timeout=5000)
      await page.wait_for_timeout(80)
      label=await dialog.get_attribute('aria-labelledby') or await dialog.get_attribute('aria-label')
      focus=await dialog.evaluate('(e)=>e.contains(document.activeElement)')
      await page.keyboard.press('Shift+Tab')
      assert await dialog.evaluate('(e)=>e.contains(document.activeElement)')
      await page.keyboard.press('Tab')
      assert await dialog.evaluate('(e)=>e.contains(document.activeElement)')
      bounds=await dialog.locator(':scope > div').first.bounding_box()
      overflow=await page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
      await page.screenshot(path=str(OUT/(str(width)+'-dialog-'+route.strip('/').replace('/','-')+'-'+name.replace(' ','-')+'.png')),full_page=True)
      assert label and focus and not overflow,(label,focus,overflow)
      assert bounds is None or (bounds['width']<=width and bounds['y']>=-1 and bounds['y']+bounds['height']<=901),(bounds,width)
      for submit in await dialog.locator('.crm-dialog-form-footer button[type="submit"]').all():
       submit_bounds=await submit.bounding_box()
       assert submit_bounds and submit_bounds['y']>=0 and submit_bounds['y']+submit_bounds['height']<=900,submit_bounds
      assert not errors,errors
      results.append(dict(route=route,width=width,action=name,status='passed',focus=focus,label=label,unnamed=await dialog.evaluate("e=>[...e.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(x=>x.getClientRects().length&&!x.labels?.length&&!x.getAttribute('aria-label')&&!x.getAttribute('aria-labelledby')&&!['checkbox','radio','file'].includes(x.type)).map(x=>({tag:x.tagName,type:x.type,placeholder:x.placeholder}))")))
     except Exception as e:results.append(dict(route=route,width=width,action=name,status='failed',error=str(e)))
     (OUT/'details-progress.json').write_text(json.dumps(results,indent=2))
   for route in ['/sales-dashboard','/share/sales/audit']:
    await page.goto(base+route,wait_until='networkidle')
    if route=='/sales-dashboard':await page.get_by_role('button',name='Add Firm Entry',exact=True).click()
    city=page.get_by_placeholder('Select or search city',exact=True)
    await city.focus()
    await page.get_by_role('button',name='Audit City',exact=True).wait_for()
    await page.keyboard.press('Tab');await page.keyboard.press('Tab')
    assert await page.get_by_role('button',name='Audit City',exact=True).evaluate('(e)=>e===document.activeElement')
    await page.keyboard.press('Enter')
    area=page.get_by_placeholder('Select or search area',exact=True)
    await area.wait_for();await area.focus()
    await page.get_by_role('button',name='Audit Area',exact=True).wait_for()
    await page.keyboard.press('Tab');await page.keyboard.press('Tab')
    assert await page.get_by_role('button',name='Audit Area',exact=True).evaluate('(e)=>e===document.activeElement')
    await page.keyboard.press('Space')
    assert await page.get_by_role('button',name='Clear area',exact=True).is_visible()
    keyboard.append(dict(route=route,width=width,status='passed'))
   assert not mutations,mutations
   await context.close()
  (OUT/('keyboard-browser.json' if '--keyboard-only' in sys.argv else 'details-browser.json')).write_text(json.dumps(dict(dialogs=results,semantics=semantics,keyboard=keyboard),indent=2))
  print(json.dumps(dict(passed=sum(r['status']=='passed' for r in results),failed=[r for r in results if r['status']=='failed'],unavailable=[r for r in results if r['status']=='unavailable'],unnamed_fields=[r for r in semantics if r['issues']]),indent=2))
  await browser.close()
  assert not [r for r in results if r['status']!='passed' or r.get('unnamed')],results
  assert not [r for r in semantics if r['issues']],semantics
if __name__=='__main__':
 server=audit.perf.http.server.ThreadingHTTPServer(('127.0.0.1',0),audit.perf.Handler)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:asyncio.run(main('http://127.0.0.1:'+str(server.server_address[1])))
 finally:server.shutdown();server.server_close()
