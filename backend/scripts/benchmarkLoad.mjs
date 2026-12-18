// A29: concurrent load on the paged endpoints (13–15 statements per request) and same-customer creation contention.
// Runs only inside the owned disposable cluster (runIsolatedMvcTests.mjs --load). Two pool settings: Prisma default
// and connection_limit=5 (a small pooled limit). Loopback only: measures the application + database, not network.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import os from 'node:os';
import crypto from 'node:crypto';
import { fork } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// The child entry lives in .tmp/, outside backend/, so it imports Prisma by absolute URL.
const prismaClientUrl = pathToFileURL(require.resolve('@prisma/client')).href;
import { seed } from './benchmarkScale.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pct = (v, p) => { const s = [...v].sort((a, b) => a - b); return s.length ? +s[Math.max(0, Math.ceil(s.length * p) - 1)].toFixed(1) : null; };
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const SECRET = crypto.randomBytes(32).toString('base64url');

export async function benchmarkLoad({ backend, root, databaseUrl, env, runId, distDirectory, rows = 5000, seconds = 8 }) {
    const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
    const runDir = path.join(root, '.tmp', `load-${runId}`);
    fs.mkdirSync(runDir, { recursive: true });
    const report = { date: new Date().toISOString(), rows, secondsPerLevel: seconds, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, scope: 'loopback; local PostgreSQL; synthetic data; not staging/production', pools: {}, contention: {} };
    let child;
    try {
        const marker = await prisma.$queryRaw`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
        if (marker[0]?.fixture !== runId) throw new Error('Load benchmark refused a database outside the owned cluster');
        const users = await seed(prisma, rows);
        const token = name => jwt.sign({ id: users[name].id, username: name, role: users[name].role, credentialStamp: crypto.createHmac('sha256', SECRET).update(users[name].password).digest('hex') }, SECRET, { expiresIn: '30m' });
        const tokens = { host: token('scale-host'), engineer: token('scale-eng-1'), sales: token('scale-sales') };
        const since = new Date(Date.now() - 30 * 86400_000).toISOString();
        const mix = [
            ['/calls?limit=50', 'host'], ['/calls?limit=50&tab=PENDING', 'engineer'], ['/orders?limit=50', 'host'], ['/orders?limit=50', 'sales'],
            ['/carry-in-services?limit=50', 'host'], ['/sales-entries?limit=50', 'host'], [`/customers/directory?limit=50&activeSince=${since}`, 'host'], ['/calls/dc?limit=50', 'host'],
        ];
        const entry = path.join(runDir, 'app.mjs');
        fs.writeFileSync(entry, `import { createApplication } from ${JSON.stringify(pathToFileURL(path.join(distDirectory, 'app.js')).href)};\nimport { PrismaClient } from ${JSON.stringify(prismaClientUrl)};\nconst prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } }, log: ['error'] });\nconst runtime = createApplication({ prisma, jwtSecret: process.env.JWT_SECRET, emailTransporter: { sendMail: async () => ({}) } });\nawait prisma.$connect();\nruntime.httpServer.listen(Number(process.env.PORT), '127.0.0.1');\nprocess.on('message', m => { if (m === 'stop') { runtime.io.close(); prisma.$disconnect().then(() => process.exit(0)); } });\n`);
        for (const [poolLabel, url] of [['default pool', databaseUrl], ['connection_limit=5', databaseUrl + '&connection_limit=5&pool_timeout=10']]) {
            const port = await freePort();
            let output = '';
            child = fork(entry, [], { cwd: backend, env: { ...env, DATABASE_URL: url, PORT: String(port), JWT_SECRET: SECRET, KEEP_ALIVE_INTERVAL: '0', NODE_ENV: 'test', FRONTEND_ORIGIN: 'http://localhost:5173' }, execArgv: [], windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
            child.stdout.on('data', v => { output += v; }); child.stderr.on('data', v => { output += v; });
            const base = `http://127.0.0.1:${port}`;
            let ready = false;
            for (let i = 0; i < 100 && !ready; i++) { if (child.exitCode !== null) break; try { ready = (await fetch(base + '/live')).ok; } catch {} if (!ready) await sleep(100); }
            if (!ready) throw new Error('Load app did not start: ' + output.slice(-800));
            const request = async (p, as) => { const t = performance.now(); const r = await fetch(base + p, { headers: { Authorization: 'Bearer ' + tokens[as] } }); await r.arrayBuffer(); return { ms: performance.now() - t, status: r.status }; };
            for (const [p, as] of mix) { await request(p, as); await request(p, as); }
            const levels = [];
            for (const concurrency of [1, 8, 16, 32]) {
                const samples = []; let errors = 0; let next = 0; const end = performance.now() + seconds * 1000;
                await Promise.all(Array.from({ length: concurrency }, async () => {
                    while (performance.now() < end) { const [p, as] = mix[next++ % mix.length]; const r = await request(p, as); samples.push(r.ms); if (r.status >= 400) errors++; }
                }));
                const level = { concurrency, requests: samples.length, throughputPerSec: +(samples.length / seconds).toFixed(1), p50: pct(samples, .5), p95: pct(samples, .95), p99: pct(samples, .99), errors, poolTimeoutsLogged: (output.match(/P2024|Timed out fetching a new connection/g) || []).length };
                levels.push(level);
                console.log(`A29 load ${poolLabel} c=${concurrency}: ${level.requests} req (${level.throughputPerSec}/s) p50 ${level.p50} p95 ${level.p95} p99 ${level.p99} ms, errors ${errors}, pool timeouts ${level.poolTimeoutsLogged}`);
            }
            report.pools[poolLabel] = levels;
            // Same-customer creation contention over HTTP (default pool only is enough to show the business effect).
            if (poolLabel === 'default pool') {
                for (const parallel of [2, 4, 8]) {
                    let created = 0, failed = 0;
                    for (let round = 0; round < 10; round++) {
                        const phone = `61${parallel}${String(round).padStart(7, '0')}`;
                        const results = await Promise.all(Array.from({ length: parallel }, () => fetch(base + '/calls', { method: 'POST', headers: { Authorization: 'Bearer ' + tokens.host, 'Content-Type': 'application/json' }, body: JSON.stringify({ customerName: 'Load', phone, address: 'a', problem: 'p', category: 'Laptop', createdBy: 'scale-host', status: 'PENDING' }) }).then(r => r.status)));
                        created += results.filter(s => s === 201 || s === 200).length; failed += results.filter(s => s >= 400).length;
                    }
                    report.contention[`${parallel} simultaneous`] = { attempts: parallel * 10, created, failed };
                    console.log(`A29 same-new-customer: ${parallel} simultaneous POST /calls × 10 rounds → created ${created}, failed ${failed}`);
                }
            }
            child.send('stop'); await Promise.race([new Promise(r => child.once('exit', r)), sleep(5000)]); if (child.exitCode === null) child.kill(); child = undefined;
        }
        const out = path.join(root, 'docs', 'performance-audit', `load-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
        console.log('Load benchmark saved', path.relative(root, out));
    } finally {
        if (child && child.exitCode === null) child.kill();
        await prisma.$disconnect();
        fs.rmSync(runDir, { recursive: true, force: true });
    }
}
