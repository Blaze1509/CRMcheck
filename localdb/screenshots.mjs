// Full-page screenshots of the local CallFlow site (http://127.0.0.1:5173) with headless Chrome.
// Usage: node localdb/screenshots.mjs [outDir]
// Needs the local database, backend (:4000) and frontend (:5173) running. Uses the local test login
// (CF_USER / CF_PASS, defaulting to the seeded host account). Nothing on the website is changed.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SITE = 'http://127.0.0.1:5173';
const API = 'http://localhost:4000';
const WIDTH = 1440, HEIGHT = 900;
const OUT = resolve(process.argv[2] || 'screenshots');
const PAGES = [
  ['01-service-calls', '/'],
  ['02-workshop', '/carry-in-service'],
  ['03-challans', '/dc'],
  ['04-customers', '/customers'],
  ['05-sales-activity', '/sales-dashboard'],
  ['06-orders', '/orders'],
  ['07-team-access', '/users'],
  ['08-engineer-performance', '/analytics'],
  ['09-profile', '/profile'],
  ['10-settings', '/settings/configuration'],
];
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!CHROME) throw new Error('Chrome or Edge not found');

const sleep = ms => new Promise(r => setTimeout(r, ms));

const login = await fetch(`${API}/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Device-Id': 'dev_screenshots' },
  body: JSON.stringify({ username: process.env.CF_USER || 'host', password: process.env.CF_PASS || 'host123' }),
});
if (!login.ok) throw new Error(`Login failed: ${login.status}`);
const { token, user } = await login.json();

const profile = mkdtempSync(join(tmpdir(), 'cf-shots-'));
const port = 9333;
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${WIDTH},${HEIGHT}`, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ }
}
if (!target) throw new Error('Chrome did not start');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, m => m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
await send('Page.navigate', { url: `${SITE}/login` });
await sleep(2500);
mkdirSync(OUT, { recursive: true });
const shot = async name => {
  const h = await evaluate('Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: Math.min(h, 12000), deviceScaleFactor: 2, mobile: false });
  await sleep(600);
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, 'base64'));
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
  console.log(`saved ${name}.png (${h}px tall)`);
};
await shot('00-login');

await evaluate(`localStorage.setItem('auth-storage', ${JSON.stringify(JSON.stringify({ state: { token, user }, version: 0 }))}); localStorage.setItem('cf_device_id', 'dev_screenshots'); true`);
for (const [name, path] of PAGES) {
  await send('Page.navigate', { url: SITE + path });
  await sleep(5000);
  await evaluate('window.scrollTo(0, document.body.scrollHeight); new Promise(r => setTimeout(r, 800)).then(() => { window.scrollTo(0, 0); return true; })');
  await sleep(800);
  await shot(name);
}

ws.close();
chrome.kill();
await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold files */ }
console.log(`done: ${OUT}`);
