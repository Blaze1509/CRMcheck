// Comparable local browser laboratory (A29). No real API, database or production traffic:
//  - the app is built with VITE_API_URL set to a reserved `.invalid` host (RFC 2606, never resolves);
//  - the bundle is checked to target that host before anything runs;
//  - every request is routed: the local static server and the mocked fixture API are served, Google font CSS is
//    stubbed, anything else is aborted and counted in `blockedExternal` (a non-zero value fails the run).
// Usage (from frontend/):
//   node tests/perf-lab.mjs --label after [--dist <prebuilt dir>] [--runs 3] [--sizes 100,1000,5000] [--scenarios login,dashboard,directory]
// Results: ../docs/performance-audit/lab-<label>-<timestamp>.json (existing artifacts are never overwritten).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import os from 'node:os';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const FIXTURE_ORIGIN = 'http://api.fixture.invalid';
const frontend = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const root = path.resolve(frontend, '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const label = arg('label', 'run');
const runs = Number(arg('runs', '3'));
const sizes = arg('sizes', '100,1000,5000').split(',').map(Number).filter(Boolean);
const scenarios = new Set(arg('scenarios', 'login,dashboard,directory').split(','));

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = ['playwright-core', path.join(process.env.APPDATA || '', 'npm/node_modules/@playwright/cli/node_modules/playwright-core')];
  for (const candidate of candidates) { try { return require(candidate); } catch { /* try next */ } }
  throw new Error('playwright-core not found (no dependency is installed by this script).');
}

function buildFixtureBundle() {
  const dist = arg('dist') ? path.resolve(arg('dist')) : path.join(root, '.tmp', 'perf-lab-dist');
  if (!arg('dist')) {
    execFileSync(process.execPath, [path.join(frontend, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { cwd: frontend, env: { ...process.env, VITE_API_URL: FIXTURE_ORIGIN }, stdio: 'inherit', windowsHide: true });
  }
  const assets = fs.readdirSync(path.join(dist, 'assets')).filter(f => f.endsWith('.js'));
  if (!assets.some(f => fs.readFileSync(path.join(dist, 'assets', f), 'utf8').includes(FIXTURE_ORIGIN))) throw new Error(`Refusing to run: ${dist} does not target ${FIXTURE_ORIGIN}`);
  return dist;
}

function serve(dist) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let file = path.resolve(dist, '.' + decodeURIComponent(url.pathname));
    if (!file.startsWith(path.resolve(dist)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    let body = fs.readFileSync(file);
    const ext = path.extname(file);
    const headers = { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (['.html', '.js', '.css'].includes(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body); headers['Content-Encoding'] = 'gzip'; }
    res.writeHead(200, { ...headers, 'Content-Length': body.length }); res.end(body);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const USER = { id: 991, username: 'lab-host', role: 'HOST', email: 'lab@example.invalid', phone: '0000000000', createdAt: '2026-12-01T00:00:00Z' };
const iso = i => new Date(Date.UTC(2026, 11, 1, 10, 0, i % 60)).toISOString();
const fixtures = n => ({
  calls: Array.from({ length: n }, (_, i) => ({ id: i + 1, customerName: `Lab Customer ${i + 1}`, phone: String(9000000000 + i), address: 'Lab', problem: 'Lab', category: 'Laptop', status: 'PENDING', createdBy: 'lab-host', createdAt: iso(i), assignedTo: null, callCount: 1, dcRequired: false, lastCalledAt: iso(i) })),
  orders: Array.from({ length: n }, (_, i) => ({ id: n - i, salesEntryId: (i % 50) + 1, orderRemark: `Lab order ${i}`, calledBy: null, status: ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'][i % 5], createdBy: 'lab-host', createdById: 991, createdAt: iso(i), brandName: 'Lab Brand', dispatchFrom: 'Lab', salesEntry: { id: (i % 50) + 1, firmName: `Lab Firm ${i + 1}`, city: 'Lab City', area: 'Lab Area', contactPerson1Name: 'Lab', contactPerson1Number: '0000000000', gstNo: 'LABGST' }, holds: [{ id: i * 2 + 1, orderId: n - i, remark: 'lab hold', heldBy: 'lab-host', heldAt: iso(i) }, { id: i * 2 + 2, orderId: n - i, remark: 'lab hold 2', heldBy: 'lab-host', heldAt: iso(i) }] })),
  services: Array.from({ length: n }, (_, i) => ({ id: n - i, customerName: `Lab Service Customer ${i + 1}`, phone: String(8000000000 + i), email: null, address: null, category: 'Laptop', serviceDescription: `Lab issue ${i}`, status: ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'][i % 3], createdBy: 'lab-host', createdAt: iso(i), completedBy: i % 3 ? 'lab-host' : null, completedAt: i % 3 ? iso(i) : null, deliveredBy: i % 3 === 2 ? 'lab-host' : null, deliveredAt: i % 3 === 2 ? iso(i) : null })),
  sales: Array.from({ length: n }, (_, i) => ({ id: n - i, firmName: `Lab Firm Sales ${i + 1}`, gstNo: `LABGST${i}`, contactPerson1Name: 'Lab', contactPerson1Number: '9000000000', address: 'Lab', pincode: '000000', city: 'Lab City', area: 'Lab Area', createdBy: 'lab-host', createdAt: iso(i), visitCount: 2, callCount: 1, lastVisitDate: iso(i), lastCallDate: iso(i), lastLoggedAt: iso(i), lastLogType: 'VISIT', activity: { visitCount: 2, callCount: 1 } })),
  logs: Array.from({ length: n * 3 }, (_, i) => ({ id: i + 1, salesEntryId: (i % n) + 1, logType: i % 3 === 2 ? 'CALL' : 'VISIT', loggedBy: 'lab-host', loggedAt: iso(i) })),
  directory: Array.from({ length: Math.max(n, 50) }, (_, i) => ({ id: i + 1, name: `Lab Customer ${i + 1}`, phone: String(9000000000 + i), email: null, address: null, outsideCalls: 1, carryInServices: 0, totalInteractions: 1, lastActivityDate: iso(i), createdAt: iso(i) })),
});

async function scenario(browser, base, name, { size = 0, slow = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1365, height: 900 } });
  await context.addInitScript(`window.__lab={lcp:0,cls:0,tasks:[],events:[]};try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lab.events.push({name:e.name,duration:e.duration})}).observe({type:'event',buffered:true,durationThreshold:16})}catch{};for(const type of ['largest-contentful-paint','layout-shift','longtask']){try{new PerformanceObserver(l=>{for(const e of l.getEntries()){if(type==='largest-contentful-paint')window.__lab.lcp=e.startTime;else if(type==='layout-shift'){if(!e.hadRecentInput)window.__lab.cls+=e.value}else window.__lab.tasks.push(e.duration)}}).observe({type,buffered:true})}catch{}}`);
  if (name !== 'login') await context.addInitScript(`localStorage.setItem('auth-storage',${JSON.stringify(JSON.stringify({ state: { user: USER, token: 'lab-fixture-token' }, version: 0 }))});`);
  const data = fixtures(size);
  const api = {}; const apiBytes = {}; const blockedExternal = []; const errors = [];
  const port = new URL(base).port;
  await context.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1' && u.port === port) return route.continue();
    if (u.origin === FIXTURE_ORIGIN) {
      const key = `${route.request().method()} ${u.pathname}`;
      api[key] = (api[key] || 0) + 1;
      if (u.pathname.startsWith('/socket.io')) return route.fulfill({ status: 400, body: 'lab' });
      let body = [];
      if (u.pathname === '/auth/me') body = USER;
      else if (u.pathname === '/auth/rate-limit-status') body = { isLocked: false, remainingAttempts: 5 };
      else if (u.pathname === '/calls') {
        await new Promise(r => setTimeout(r, 200));
        const limit = u.searchParams.get('limit');
        if (limit) { const offset = Number(u.searchParams.get('offset') || 0); body = { items: data.calls.slice(offset, offset + Number(limit)), total: data.calls.length, scopeTotal: data.calls.length, offset, limit: Number(limit), counters: { total: data.calls.length, today: 0, pending: data.calls.length, completed: 0 }, users: ['lab-host'], completedIds: [], mine: { created: data.calls.length, assigned: 0, completed: 0, pending: 0 } }; }
        else body = data.calls;
      }
      else if (u.pathname === '/users') body = [USER];
      else if (u.pathname.startsWith('/categories')) body = [{ id: 1, name: 'Laptop', isActive: true }];
      else if (u.pathname === '/notifications/unread-count') body = { count: 0 };
      else if (u.pathname === '/customers/directory') {
        const limit = u.searchParams.get('limit');
        if (limit) { const offset = Number(u.searchParams.get('offset') || 0); body = { items: data.directory.slice(offset, offset + Number(limit)), total: data.directory.length, offset, limit: Number(limit), summary: { customers: data.directory.length, outsideCalls: data.directory.length, carryInServices: 0, totalInteractions: data.directory.length } }; }
        else body = data.directory;
      }
      else if (u.pathname === '/sales-entries') {
        const limit = u.searchParams.get('limit');
        if (limit) { const offset = Number(u.searchParams.get('offset') || 0); body = { items: data.sales.slice(offset, offset + Number(limit)), total: data.sales.length, scopeTotal: data.sales.length, offset, limit: Number(limit), stats: { totalEntries: data.sales.length, totalVisits: data.sales.length * 2, totalCalls: data.sales.length, filteredVisits: data.sales.length * 2, filteredCalls: data.sales.length }, cities: ['Lab City'], areas: ['Lab Area'], creators: ['lab-host'], options: data.sales.map(e => e.firmName) }; }
        else body = data.sales;
      }
      else if (u.pathname === '/sales-logs') body = data.logs;
      else if (u.pathname === '/carry-in-services') {
        const limit = u.searchParams.get('limit');
        if (limit) { const offset = Number(u.searchParams.get('offset') || 0); const c = st => data.services.filter(x => x.status === st).length; body = { items: data.services.slice(offset, offset + Number(limit)), total: data.services.length, offset, limit: Number(limit), counts: { ALL: data.services.length, PENDING: c('PENDING'), COMPLETED_NOT_COLLECTED: c('COMPLETED_NOT_COLLECTED'), COMPLETED_AND_COLLECTED: c('COMPLETED_AND_COLLECTED') }, users: ['lab-host'], deliveredIds: data.services.filter(x => x.status === 'COMPLETED_AND_COLLECTED').map(x => x.id) }; }
        else body = data.services;
      }
      else if (u.pathname.startsWith('/service-categories')) body = [{ id: 1, name: 'Laptop', isActive: true }];
      else if (u.pathname === '/orders') {
        // Paged form (A01) when limit is present, legacy full array otherwise; same synthetic rows either way.
        const limit = u.searchParams.get('limit');
        // A08 check hooks: q=slow delays the response, q=fail answers 500 (once per failMode window).
        if (u.searchParams.get('q') === 'slow') await new Promise(r => setTimeout(r, 1500));
        if (u.searchParams.get('q') === 'fail' && !globalThis.__labRetry) { globalThis.__labRetry = true; return route.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"lab"}' }); }
        if (limit) { const offset = Number(u.searchParams.get('offset') || 0); const count = s => data.orders.filter(o => o.status === s).length; body = { items: data.orders.slice(offset, offset + Number(limit)), total: data.orders.length, scopeTotal: data.orders.length, offset, limit: Number(limit), stats: { total: data.orders.length, pending: count('PENDING'), onHold: count('ON_HOLD'), billed: count('BILLED'), completed: count('COMPLETED'), cancelled: count('CANCELLED') }, creators: ['lab-host'] }; }
        else body = data.orders;
      }
      const text = JSON.stringify(body);
      apiBytes[key] = (apiBytes[key] || 0) + Buffer.byteLength(text);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: text });
    }
    if (u.hostname === 'fonts.googleapis.com') return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    blockedExternal.push(u.origin);
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  if (slow) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const started = performance.now();
  const extra = {};
  if (name === 'login') {
    await page.goto(base + '/login', { waitUntil: 'load', timeout: 90000 });
    await page.getByRole('button', { name: 'Sign In', exact: true }).waitFor({ timeout: 30000 });
  } else if (name === 'dashboard') {
    await page.goto(base + '/', { waitUntil: 'load', timeout: 90000 });
    await page.getByText('Lab Customer 1', { exact: true }).first().waitFor({ state: 'attached', timeout: 60000 });
  } else if (name === 'sales') {
    await page.goto(base + '/sales-dashboard', { waitUntil: 'load', timeout: 90000 });
    await page.getByText('Lab Firm Sales 1', { exact: true }).first().waitFor({ state: 'attached', timeout: 60000 });
  } else if (name === 'carryin') {
    await page.goto(base + '/carry-in-service', { waitUntil: 'load', timeout: 90000 });
    await page.getByText('Lab Service Customer 1', { exact: true }).first().waitFor({ state: 'attached', timeout: 60000 });
  } else if (name === 'orders') {
    await page.goto(base + '/orders', { waitUntil: 'load', timeout: 90000 });
    await page.getByText(`Lab Firm 1`, { exact: true }).first().waitFor({ state: 'attached', timeout: 60000 });
  } else if (name === 'directory') {
    await page.goto(base + '/customers', { waitUntil: 'load', timeout: 90000 });
    await page.getByText('Lab Customer 1', { exact: true }).first().waitFor({ state: 'attached', timeout: 60000 });
  }
  const readyMs = performance.now() - started;
  if (name === 'dashboard' && process.argv.includes('--interact')) {
    // A03 profile: load two more pages (150 rows), then type a search one key at a time and switch status.
    for (let k = 0; k < 2; k++) { const more = page.getByRole('button', { name: 'Load more' }).first(); if (await more.count()) { await more.click(); await page.waitForTimeout(700); } }
    extra.rowsBeforeInteraction = await page.evaluate(() => document.querySelectorAll('tbody tr').length);
    await page.evaluate(() => { window.__lab.tasks = []; window.__lab.events = []; });
    const search = page.getByPlaceholder('Search customer, phone, category, or notes...').first();
    await search.click();
    for (const ch of 'Lab Cus') { await page.keyboard.type(ch); await page.waitForTimeout(60); }
    await page.waitForTimeout(1200);
    const r2 = await page.evaluate(() => window.__lab);
    extra.interaction = { keyEvents: r2.events.filter(e => /key|input/.test(e.name)).length, maxEventMs: Math.max(0, ...r2.events.map(e => e.duration)), longTasks: r2.tasks.length, longestTaskMs: Math.max(0, ...r2.tasks), totalLongTaskMs: r2.tasks.reduce((a, b) => a + b, 0) };
  }
  if (name === 'orders' && process.argv.includes('--refresh-check')) {
    const search = page.getByPlaceholder('Search orders...').first();
    await search.fill('slow');
    await page.waitForTimeout(600);
    extra.duringSlow = { banner: await page.getByText('Updating results…').count(), rowsVisible: await page.locator('tbody tr').count() };
    await page.waitForTimeout(1800);
    extra.afterSlow = { banner: await page.getByText('Updating results…').count() };
    globalThis.__labRetry = false;
    await search.fill('fail');
    await page.waitForTimeout(900);
    extra.afterFail = { failedBanner: await page.getByText("Couldn't update the list.", { exact: false }).count(), rowsVisible: await page.locator('tbody tr').count() };
    await page.getByRole('button', { name: 'Retry' }).first().click();
    await page.waitForTimeout(800);
    extra.afterRetry = { failedBanner: await page.getByText("Couldn't update the list.", { exact: false }).count() };
  }
  if (name === 'orders' && size > 50) {
    const loadMore = page.getByRole('button', { name: 'Load more' }).first();
    if (await loadMore.count()) {
      await loadMore.click();
      await page.getByText(`Lab Firm 100`, { exact: true }).first().waitFor({ state: 'attached', timeout: 30000 });
      extra.rowsAfterLoadMore = await page.evaluate(() => new Set([...document.querySelectorAll('tbody tr')].map(r => r.textContent)).size);
    } else extra.rowsAfterLoadMore = 'no load-more (legacy full list)';
  }
  if (name === 'carryin') {
    const label = page.getByText(/Select All Delivered \(\d+\)/).first();
    extra.selectAllLabel = (await label.count()) ? (await label.textContent()).trim() : 'not shown';
  }
  if (name === 'directory') {
    const before = api['GET /customers/directory'] || 0;
    await page.getByRole('button', { name: 'Edit' }).first().click();
    await page.getByRole('button', { name: /cancel/i }).first().click();
    await page.waitForTimeout(800);
    extra.directoryRequestsAfterEditCancel = (api['GET /customers/directory'] || 0) - before;
  }
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ ...window.__lab, dom: document.getElementsByTagName('*').length, heap: performance.memory?.usedJSHeapSize, resources: performance.getEntriesByType('resource').map(e => ({ name: new URL(e.name).pathname, transfer: e.transferSize, decoded: e.decodedBodySize })), rows: document.querySelectorAll('tbody tr').length }));
  await context.close();
  return { scenario: name, size, slow, readyMs: +readyMs.toFixed(1), lcpMs: +r.lcp.toFixed(1), cls: +r.cls.toFixed(4), domElements: r.dom, jsHeapBytes: r.heap, longestTaskMs: Math.max(0, ...r.tasks), totalLongTaskMs: +r.tasks.reduce((a, b) => a + b, 0).toFixed(1), resourceCount: r.resources.length, resourceTransferBytes: r.resources.reduce((a, b) => a + b.transfer, 0), resources: r.resources, tableRows: r.rows, apiRequests: api, mockedApiResponseBytes: apiBytes, pageErrors: errors, blockedExternal, ...extra };
}

const dist = buildFixtureBundle();
const server = await serve(dist);
const base = `http://127.0.0.1:${server.address().port}`;
const { chromium } = loadPlaywright();
// Installed Google Chrome (as the existing harnesses use); the global playwright-core has no bundled browser.
const browser = await chromium.launch({ channel: arg('channel', 'chrome'), headless: true, args: ['--disable-background-networking', '--disable-component-update', '--enable-precise-memory-info'] });
const results = [];
try {
  for (let i = 0; i < runs; i++) {
    if (scenarios.has('login')) { results.push(await scenario(browser, base, 'login')); results.push(await scenario(browser, base, 'login', { slow: true })); }
    if (scenarios.has('dashboard')) for (const size of sizes) results.push(await scenario(browser, base, 'dashboard', { size }));
    if (scenarios.has('directory')) for (const size of (process.argv.includes('--directory-sizes') ? sizes : [100])) results.push(await scenario(browser, base, 'directory', { size }));
    if (scenarios.has('orders')) for (const size of sizes) results.push(await scenario(browser, base, 'orders', { size }));
    if (scenarios.has('carryin')) for (const size of sizes) results.push(await scenario(browser, base, 'carryin', { size }));
    if (scenarios.has('sales')) for (const size of sizes) results.push(await scenario(browser, base, 'sales', { size }));
  }
} finally { await browser.close(); server.close(); }
const blocked = results.flatMap(r => r.blockedExternal);
const meta = { label, date: new Date().toISOString(), node: process.version, platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, browser: browser.version?.() ?? 'chromium', runs, sizes, fixtureOrigin: FIXTURE_ORIGIN, dist: path.relative(root, dist), environment: 'local mocked-browser laboratory (not staging, not production, not a real device)', caveats: ['Mocked API bodies; real payloads/latency differ', '/calls mock adds 200 ms', 'Desktop Chromium only', 'Slow profile = 150 ms latency, 1.6 Mbps, 4x CPU', 'Long tasks are not INP'] };
const outDir = path.join(root, 'docs', 'performance-audit');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `lab-${label}-${meta.date.replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(out, JSON.stringify({ meta, results }, null, 2) + '\n', { flag: 'wx' });
const med = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const groups = {};
for (const r of results) (groups[`${r.scenario}${r.slow ? '-slow' : ''}${r.size ? '-' + r.size : ''}`] ||= []).push(r);
for (const [k, g] of Object.entries(groups)) console.log(k.padEnd(18), 'n=' + g.length, 'ready', med(g.map(r => r.readyMs)), 'ms | transfer', med(g.map(r => r.resourceTransferBytes)), 'B | api body', med(g.map(r => Object.values(r.mockedApiResponseBytes).reduce((a, b) => a + b, 0))), 'B | dom', med(g.map(r => r.domElements)), '| longest task', med(g.map(r => r.longestTaskMs)), 'ms', g[0].directoryRequestsAfterEditCancel !== undefined ? '| refetch after cancel ' + g.map(r => r.directoryRequestsAfterEditCancel).join(',') : '', '| errors', g.reduce((a, r) => a + r.pageErrors.length, 0));
console.log('Saved', path.relative(root, out), '| blocked external requests:', blocked.length);
if (blocked.length) { console.error('External requests were attempted:', [...new Set(blocked)]); process.exitCode = 1; }
