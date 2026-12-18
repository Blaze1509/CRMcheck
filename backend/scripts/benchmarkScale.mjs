// A29: representative database-side list benchmark at several cardinalities. Runs only inside the owned,
// disposable cluster created by runIsolatedMvcTests.mjs (`--scale 100,1000,5000`); refuses any other database.
// Measures, per endpoint and role: p50/p95/p99 latency, response bytes, SQL statements per request, backend CPU
// and RSS. Writes a new file under docs/performance-audit/ (never overwrites). Synthetic data only; no SQL values,
// tokens or passwords are recorded.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import os from 'node:os';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fork } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const require = createRequire(import.meta.url);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * p) - 1)];
const availablePort = () => new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', reject); s.listen(0, '127.0.0.1', () => { const port = s.address().port; s.close(() => resolve(port)); }); });
// Generated per run, used only by the disposable backend process started below.
const SECRET = crypto.randomBytes(32).toString('base64url');
const SAMPLES = Number(process.env.MVC_SCALE_SAMPLES || 20);
const WARMUP = 3;

// Endpoints measured for every size. Extra endpoints (e.g. paginated variants) can be added with
// MVC_SCALE_ENDPOINTS='[{"path":"/calls?limit=50","as":"host"}]'.
const DEFAULT_ENDPOINTS = [
    { path: '/calls', as: 'host' }, { path: '/calls', as: 'engineer' }, { path: '/calls/dc', as: 'host' },
    { path: '/carry-in-services', as: 'host' }, { path: '/sales-entries', as: 'host' }, { path: '/sales-logs', as: 'host' },
    { path: '/orders', as: 'host' }, { path: '/orders', as: 'sales' }, { path: '/customers/directory', as: 'host' },
    { path: '/notifications', as: 'host' }, { path: '/auth/me', as: 'host' },
];

export async function seed(prisma, n) {
    await prisma.$executeRawUnsafe('TRUNCATE "OrderHold","Order","SalesLog","SalesEntry","Notification","CarryInService","Call","Customer","User" RESTART IDENTITY CASCADE');
    const password = await import('bcryptjs').then(m => m.default.hash('fixture-only', 4));
    const users = [
        { username: 'scale-host', role: 'HOST' }, { username: 'scale-admin', role: 'ADMIN' },
        { username: 'scale-eng-1', role: 'ENGINEER' }, { username: 'scale-eng-2', role: 'ENGINEER' },
        { username: 'scale-sales', role: 'SALES_EXECUTIVE' }, { username: 'scale-company', role: 'COMPANY_BASED_ACCESS', brandName: 'Brand A' },
    ].map((u, i) => ({ ...u, password, email: `${u.username}@example.invalid`, phone: `00000000${String(i).padStart(2, '0')}` }));
    await prisma.user.createMany({ data: users });
    const byName = Object.fromEntries((await prisma.user.findMany()).map(u => [u.username, u]));
    const chunk = async (model, rows) => { for (let i = 0; i < rows.length; i += 2000) await prisma[model].createMany({ data: rows.slice(i, i + 2000) }); };
    const day = i => new Date(Date.UTC(2026, 0, 1) + (i % 340) * 86400000 + (i % 1440) * 60000);
    const customers = Math.max(10, Math.floor(n / 2));
    await chunk('customer', Array.from({ length: customers }, (_, i) => ({ name: `Customer ${i}`, phone: `9${String(i).padStart(9, '0')}`, outsideCalls: 2, carryInServices: 2, totalInteractions: 4, lastActivityDate: day(i) })));
    const statuses = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED'];
    await chunk('call', Array.from({ length: n }, (_, i) => ({ customerName: `Customer ${i % customers}`, phone: `9${String(i % customers).padStart(9, '0')}`, customerId: (i % customers) + 1, problem: `Problem ${i}`, category: ['Laptop', 'Printer', 'Desktop'][i % 3], status: statuses[i % 4], assignedTo: i % 4 ? `scale-eng-${(i % 2) + 1}` : null, createdBy: 'scale-host', createdAt: day(i), dcRequired: i % 10 === 0, dcStatus: i % 10 === 0 ? (i % 20 ? 'PENDING' : 'COMPLETED') : null })));
    await chunk('carryInService', Array.from({ length: n }, (_, i) => ({ customerName: `Customer ${i % customers}`, phone: `9${String(i % customers).padStart(9, '0')}`, customerId: (i % customers) + 1, category: 'Laptop', serviceDescription: `Service ${i}`, status: ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'][i % 3], createdBy: 'scale-host', createdAt: day(i) })));
    await chunk('salesEntry', Array.from({ length: n }, (_, i) => ({ firmName: `Firm ${i}`, gstNo: `GST${String(i).padStart(12, '0')}`, contactPerson1Name: 'Contact', contactPerson1Number: '0000000000', address: 'Address', pincode: '000000', city: ['Ahmedabad', 'Surat', 'Vadodara'][i % 3], area: `Area ${i % 20}`, createdBy: i % 2 ? 'scale-sales' : 'scale-host', createdById: i % 2 ? byName['scale-sales'].id : byName['scale-host'].id, createdAt: day(i) })));
    await chunk('salesLog', Array.from({ length: n * 3 }, (_, i) => ({ salesEntryId: (i % n) + 1, logType: i % 2 ? 'CALL' : 'VISIT', callType: i % 2 ? (i % 4 === 1 ? 'RECEIVED' : 'OUTGOING') : null, loggedBy: 'scale-sales', loggedById: byName['scale-sales'].id, loggedAt: day(i) })));
    await chunk('order', Array.from({ length: n }, (_, i) => ({ salesEntryId: (i % n) + 1, orderRemark: `Order ${i}`, brandName: i % 2 ? 'Brand A' : 'Brand B', status: ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'][i % 5], createdBy: i % 2 ? 'scale-sales' : 'scale-host', createdById: i % 2 ? byName['scale-sales'].id : byName['scale-host'].id, createdAt: day(i) })));
    await chunk('orderHold', Array.from({ length: n * 2 }, (_, i) => ({ orderId: (i % n) + 1, remark: `Hold ${i}`, heldBy: 'scale-host', heldAt: day(i) })));
    await chunk('notification', Array.from({ length: Math.min(n, 500) }, (_, i) => ({ userId: 'scale-host', message: `Message ${i}`, type: 'FIXTURE', createdAt: new Date() })));
    return byName;
}

export async function benchmarkScale({ backend, root, databaseUrl, env, runId, distDirectory, sizes, label = 'scale' }) {
    const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
    const runDirectory = path.join(root, '.tmp', `scale-${runId}`);
    fs.mkdirSync(runDirectory, { recursive: true });
    const report = { label, date: new Date().toISOString(), runId, node: process.version, hardware: { platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, memoryBytes: os.totalmem() }, protocol: { samplesPerEndpoint: SAMPLES, warmup: WARMUP, concurrency: 1, timingsIncludeBody: true, keepAliveDatabaseInterval: 0, scope: 'loopback HTTP to a local backend process and local PostgreSQL; not staging/production latency' }, sizes: {} };
    let child;
    try {
        const marker = await prisma.$queryRaw`SELECT current_setting('mvc.fixture_id', true) AS fixture, version() AS version`;
        if (marker[0]?.fixture !== runId) throw new Error('Scale benchmark refused a database outside the owned cluster');
        report.postgres = marker[0].version;
        const clientModule = pathToFileURL(path.join(runDirectory, 'query-client.mjs')).href;
        fs.writeFileSync(path.join(runDirectory, 'query-client.mjs'), `import { PrismaClient as Base, Prisma } from ${JSON.stringify(pathToFileURL(require.resolve('@prisma/client')).href)};\nexport { Prisma };\nexport const metrics = { queries: 0 };\nexport class PrismaClient extends Base { constructor(options = {}) { super({ ...options, log: [...(options.log || []), { emit: 'event', level: 'query' }] }); this.$on('query', () => { metrics.queries++; }); } }\n`);
        const entry = path.join(runDirectory, 'app.mjs');
        fs.writeFileSync(entry, `import { createApplication } from ${JSON.stringify(pathToFileURL(path.join(distDirectory, 'app.js')).href)};\nimport { PrismaClient, metrics } from ${JSON.stringify(clientModule)};\nconst prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } }, log: ['error'] });\nconst runtime = createApplication({ prisma, jwtSecret: process.env.JWT_SECRET, emailTransporter: { sendMail: async () => ({}) } });\nawait prisma.$connect();\nruntime.httpServer.listen(Number(process.env.PORT), '127.0.0.1');\nprocess.on('message', m => { if (m === 'sample') process.send({ queries: metrics.queries, cpu: process.cpuUsage(), memory: process.memoryUsage() }); if (m === 'stop') { runtime.io.close(); prisma.$disconnect().then(() => process.exit(0)); } });\n`);
        const extra = process.env.MVC_SCALE_ENDPOINTS ? JSON.parse(process.env.MVC_SCALE_ENDPOINTS) : [];
        const endpoints = [...DEFAULT_ENDPOINTS, ...extra];
        for (const size of sizes) {
            console.log(`Scale benchmark: seeding ${size} rows per business table.`);
            const users = await seed(prisma, size);
            const token = name => jwt.sign({ id: users[name].id, username: name, role: users[name].role, credentialStamp: crypto.createHmac('sha256', SECRET).update(users[name].password).digest('hex') }, SECRET, { expiresIn: '30m' });
            const tokens = { host: token('scale-host'), engineer: token('scale-eng-1'), sales: token('scale-sales'), company: token('scale-company') };
            const port = await availablePort();
            child = fork(entry, [], { cwd: backend, env: { ...env, PORT: String(port), JWT_SECRET: SECRET, KEEP_ALIVE_INTERVAL: '0', NODE_ENV: 'test', FRONTEND_ORIGIN: 'http://localhost:5173' }, execArgv: [], windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
            let output = ''; child.stdout.on('data', v => { output += v; }); child.stderr.on('data', v => { output += v; });
            const sample = () => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('metrics timeout')), 5000); child.once('message', m => { clearTimeout(t); resolve(m); }); child.send('sample'); });
            const base = `http://127.0.0.1:${port}`;
            for (let i = 0; i < 100; i++) { if (child.exitCode !== null) throw new Error('backend exited: ' + output); try { if ((await fetch(base + '/live')).ok) break; } catch {} await sleep(100); }
            const results = [];
            for (const endpoint of endpoints) {
                const call = async () => { const start = performance.now(); const r = await fetch(base + endpoint.path, { headers: { Authorization: 'Bearer ' + tokens[endpoint.as] } }); const body = Buffer.from(await r.arrayBuffer()); return { ms: performance.now() - start, status: r.status, bytes: body.length, rows: (() => { try { const j = JSON.parse(body); return Array.isArray(j) ? j.length : Array.isArray(j.items) ? j.items.length : null; } catch { return null; } })() }; };
                for (let i = 0; i < WARMUP; i++) await call();
                const before = await sample();
                const runs = []; for (let i = 0; i < SAMPLES; i++) runs.push(await call());
                const after = await sample();
                const ms = runs.map(r => r.ms);
                results.push({ path: endpoint.path, as: endpoint.as, status: runs[0].status, rows: runs[0].rows, responseBytes: runs[0].bytes, samples: runs.length, p50ms: +percentile(ms, .5).toFixed(2), p95ms: +percentile(ms, .95).toFixed(2), p99ms: +percentile(ms, .99).toFixed(2), queriesPerRequest: (after.queries - before.queries) / runs.length, cpuMsPerRequest: +(((after.cpu.user - before.cpu.user) + (after.cpu.system - before.cpu.system)) / 1000 / runs.length).toFixed(2), rssBytes: after.memory.rss, errors: runs.filter(r => r.status >= 400).length });
                console.log(`  n=${size} ${endpoint.as.padEnd(8)} ${endpoint.path.padEnd(28)} ${runs[0].status} rows=${runs[0].rows} bytes=${runs[0].bytes} p50=${percentile(ms, .5).toFixed(1)}ms p95=${percentile(ms, .95).toFixed(1)}ms q/req=${(after.queries - before.queries) / runs.length}`);
            }
            report.sizes[size] = results;
            child.send('stop'); await Promise.race([new Promise(r => child.once('exit', r)), sleep(5000)]); if (child.exitCode === null) child.kill(); child = undefined;
        }
        const out = path.join(root, 'docs', 'performance-audit', `${label}-${report.date.replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
        console.log('Scale benchmark saved', path.relative(root, out));
    } finally {
        if (child && child.exitCode === null) child.kill();
        await prisma.$disconnect();
        fs.rmSync(runDirectory, { recursive: true, force: true });
    }
}
