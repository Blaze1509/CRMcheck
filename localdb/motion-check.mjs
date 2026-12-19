// Motion check for the local CallFlow site in headless Chrome (full frame rate, unlike a hidden pane).
// For each page: anything still invisible after the entrance, after scrolling through, frame drops,
// and the same with prefers-reduced-motion. Takes no screenshots and reads no record content.
// Usage: CF_USER=... CF_PASS=... node localdb/motion-check.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'http://127.0.0.1:5173';
const API = 'http://localhost:4000';
const PAGES = ['/', '/carry-in-service', '/dc', '/customers'];
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!CHROME) throw new Error('Chrome or Edge not found');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const login = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Id': 'dev_motion_check' }, body: JSON.stringify({ username: process.env.CF_USER, password: process.env.CF_PASS }) });
if (!login.ok) throw new Error(`Login failed: ${login.status}`);
const { token, user } = await login.json();

const profile = mkdtempSync(join(tmpdir(), 'cf-motion-'));
const port = 9334;
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--window-size=1440,900', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* starting */ } }
if (!target) throw new Error('Chrome did not start');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0]);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(String(m.params.args?.[0]?.value || m.params.args?.[0]?.description || '').slice(0, 160));
});
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, m => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${SITE}/login` }); await sleep(2000);
await evaluate(`localStorage.setItem('auth-storage', ${JSON.stringify(JSON.stringify({ state: { token, user }, version: 0 }))}); localStorage.setItem('cf_device_id', 'dev_motion_check'); true`);

const HIDDEN = `[...document.querySelectorAll('.crm-main *')].filter(e => { if (!e.offsetParent) return false; const s = getComputedStyle(e); return s.visibility === 'hidden' || Number(s.opacity) < 0.99; }).map(e => (e.className || e.tagName).toString().slice(0, 40))`;
// Long frames (> 50 ms) while the entrance plays, from a rAF loop started right after navigation.
const FRAMES = `new Promise(r => { const t = []; let last = performance.now(); const start = last; const f = now => { t.push(now - last); last = now; if (now - start < 2500) requestAnimationFrame(f); else r({ frames: t.length, long: t.filter(x => x > 50).length, worst: Math.round(Math.max(...t)) }); }; requestAnimationFrame(f); })`;

if (process.env.EFFECTS) {
  // View morph + sliding indicator timing: toggle each view twice, sample the stage height and the pill position.
  for (const [path, stage, other] of [['/carry-in-service', '.cf-queue', 'Pipeline'], ['/customers', '.cu-directory', 'Cards']]) {
    await send('Page.navigate', { url: SITE + path });
    await sleep(6000);
    const out = await evaluate(`new Promise(async r => { const res = []; const stage = document.querySelector('${stage}');
      for (const label of ['${other}', 'List']) {
        const btn = [...document.querySelectorAll('.cf-view-toggle button')].find(b => b.textContent.includes(label));
        const t0 = performance.now(); btn.click(); const samples = []; let long = 0, last = t0;
        await new Promise(done => { const f = now => { if (now - last > 50) long++; last = now; samples.push(stage.style.height || '-'); if (now - t0 < 900) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
        const vt = document.querySelector('.cf-view-toggle');
        res.push(label + ': heights ' + [...new Set(samples)].length + ' distinct, cleared=' + (stage.style.height === '') + ', long frames ' + long + ', pill x=' + vt.style.getPropertyValue('--ind-x') + ' pressedX=' + vt.querySelector('[aria-pressed=true]').offsetLeft + 'px');
        await new Promise(s => setTimeout(s, 600));
      }
      const tabs = document.querySelectorAll('.cf-status-tabs button');
      if (tabs[1]) { tabs[1].click(); await new Promise(s => setTimeout(s, 500)); const g = document.querySelector('.cf-status-tabs'); res.push('status tab pill x=' + g.style.getPropertyValue('--ind-x') + ' pressedX=' + tabs[1].offsetLeft + 'px'); tabs[0].click(); }
      r(res); })`);
    console.log('EFFECTS ' + path + '\n  ' + out.join('\n  '));
  }
  ws.close(); chrome.kill(); process.exit(0);
}
if (process.env.PROBE) {
  for (const path of process.env.PROBE.split(',')) {
    await send('Page.navigate', { url: SITE + path });
    const log = await evaluate(`new Promise(async r => { const out = []; const t0 = performance.now();
      for (let i = 0; i < 30; i++) {
        if (i === 12) window.scrollTo(0, document.body.scrollHeight);
        const hid = [...document.querySelectorAll('.crm-main *')].filter(e => e.offsetParent && (getComputedStyle(e).visibility === 'hidden' || Number(getComputedStyle(e).opacity) < 0.99)).length;
        out.push([Math.round(performance.now() - t0), 'hidden', hid, 'loading', document.querySelectorAll('.is-loading').length, 'rows', document.querySelectorAll('tbody tr').length, 'h1op', document.querySelector('h1') ? getComputedStyle(document.querySelector('h1')).opacity : '-'].join(' '));
        await new Promise(s => setTimeout(s, 300));
      } r(out); })`);
    console.log('PROBE ' + path + '\n  ' + log.join('\n  '));
  }
  ws.close(); chrome.kill(); process.exit(0);
}
for (const reduced of [false, true]) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  console.log(`\n== prefers-reduced-motion: ${reduced ? 'reduce' : 'no-preference'} ==`);
  for (const path of PAGES) {
    await send('Page.navigate', { url: SITE + path });
    await sleep(300);
    const frames = await evaluate(FRAMES);
    await sleep(2500);
    const afterLoad = await evaluate(HIDDEN);
    await evaluate(`new Promise(async r => { for (let y = 0; y <= document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(s => setTimeout(s, 250)); } r(true); })`);
    await sleep(1500);
    const afterScroll = await evaluate(HIDDEN);
    console.log(`${path.padEnd(18)} frames ${frames.frames} (long ${frames.long}, worst ${frames.worst}ms) | hidden after load: ${afterLoad.length} | after scroll: ${afterScroll.length}${afterScroll.length ? ' → ' + [...new Set(afterScroll)].slice(0, 6).join(' | ') : ''}`);
  }
}
console.log(`\nconsole errors: ${errors.length}${errors.length ? '\n  ' + [...new Set(errors)].slice(0, 8).join('\n  ') : ''}`);
ws.close(); chrome.kill(); await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold files */ }
