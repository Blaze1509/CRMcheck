"""Alternating, local production-build comparison using isolated paginated fixtures."""
import asyncio,importlib.util,json,pathlib,threading
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('audit',pathlib.Path(__file__).with_name('ui-transformation.browser.py'));a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
async def main(base):
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
  results=[]
  for i in range(3):
   for name,root in [('before',a.OUT.parent/'baseline-dist'),('after',a.OUT.parent/'after-dist')]:
    a.perf.ROOT=root
    results.append(await a.measure(browser,base,name+'-balanced-'+str(i+1),auth=True,records=1000))
  (a.OUT.parent/'performance-balanced.json').write_text(json.dumps(results,indent=2));print(json.dumps(results));await browser.close()
if __name__=='__main__':
 server=a.perf.http.server.ThreadingHTTPServer(('127.0.0.1',0),a.perf.Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:asyncio.run(main('http://127.0.0.1:'+str(server.server_address[1])))
 finally:server.shutdown();server.server_close()
