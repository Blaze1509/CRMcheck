import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fork, execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import os from 'node:os';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const digest = value => crypto.createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(values.length * p) - 1)];
const availablePort = () => new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', reject); server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); }); });

export async function benchmarkMvc({ backend, root, runDirectory, databaseUrl, env, runId, reverse = false, distDirectory = path.join(backend, 'dist') }) {
    const startedAt = new Date().toISOString();
    const reportDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Calcutta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
    const childProcesses = new Set();
    const secret = 'disposable-benchmark-only-signing-key-32-chars';
    try {
        const marker = await prisma.$queryRaw`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
        if (marker[0]?.fixture !== runId) throw new Error('Benchmark refused a database outside the owned cluster');
        const version = await prisma.$queryRaw`SELECT version() AS version`;
        const host = await prisma.user.findUniqueOrThrow({ where: { username: 'fixture-host' } });
        await prisma.customer.createMany({ data: Array.from({ length: 50 }, (_, i) => ({ name: `Benchmark Customer ${i}`, phone: `0100000${String(i).padStart(3, '0')}` })) });
        const customers = await prisma.customer.findMany({ orderBy: { id: 'asc' } });
        await prisma.call.createMany({ data: Array.from({ length: 100 }, (_, i) => ({ customerName: `Benchmark Customer ${i % 50}`, phone: customers[i % customers.length].phone, customerId: customers[i % customers.length].id, problem: `Fixture problem ${i}`, category: 'Fixture', status: 'PENDING', createdBy: host.username })) });
        await prisma.salesEntry.createMany({ data: Array.from({ length: 20 }, (_, i) => ({ firmName: `Benchmark Firm ${i}`, gstNo: `FIXTURE${String(i).padStart(8, '0')}`, contactPerson1Name: 'Fixture', contactPerson1Number: '0000000000', address: 'Fixture Address', city: 'Fixture City', pincode: '000000', createdBy: host.username, createdById: host.id })) });
        const entries = await prisma.salesEntry.findMany({ orderBy: { id: 'asc' } });
        await prisma.salesLog.createMany({ data: Array.from({ length: 60 }, (_, i) => ({ salesEntryId: entries[i % entries.length].id, logType: i % 2 ? 'CALL' : 'VISIT', callType: i % 2 ? 'OUTGOING' : null, loggedBy: host.username, loggedById: host.id })) });
        await prisma.order.createMany({ data: Array.from({ length: 40 }, (_, i) => ({ salesEntryId: entries[i % entries.length].id, orderRemark: `Benchmark order ${i}`, brandName: 'Fixture Brand', status: 'PENDING', createdBy: host.username, createdById: host.id })) });
        await prisma.notification.createMany({ data: Array.from({ length: 20 }, (_, i) => ({ userId: host.username, message: `Fixture message ${i}`, type: 'FIXTURE' })) });
        const tableNames = ['user', 'customer', 'call', 'carryInService', 'salesEntry', 'salesLog', 'order', 'notification', 'brand', 'brandProduct', 'deletionHistory', 'serviceDeletionHistory', 'orderHold', 'publicAccessToken', 'authAttempt'];
        const snapshot = async () => Object.fromEntries(await Promise.all(tableNames.map(async name => [name, (await prisma[name].findMany({ orderBy: { id: 'asc' } })).map(({ password, secretPassword, ...safe }) => safe)])));
        const initialData = await snapshot();
        const initialHash = digest(initialData);
        const baseline = JSON.parse(fs.readFileSync(path.join(root, 'docs/mvc-migration/baseline.json'), 'utf8'));
        const originalRevision = baseline.migration?.originalRevision || 'HEAD';
        let original = execFileSync('git', ['show', `${originalRevision}:backend/src/index.ts`], { cwd: root, encoding: 'utf8', windowsHide: true });
        const originalHash = digest(original);
        if (originalHash !== baseline.files.find(f => f.path === 'backend/src/index.ts').sha256) throw new Error('Original benchmark source does not match the audited source');
        const clientModule = pathToFileURL(path.join(runDirectory, 'query-client.mjs')).href;
        const mailModule = pathToFileURL(path.join(runDirectory, 'mail-sink.mjs')).href;
        fs.writeFileSync(path.join(runDirectory, 'query-client.mjs'), `import { PrismaClient as Base, Prisma } from ${JSON.stringify(pathToFileURL(require.resolve('@prisma/client')).href)};\nexport { Prisma };\nexport const metrics = { queries: 0 };\nexport class PrismaClient extends Base { constructor(options = {}) { super({ ...options, log: [...(options.log || []), { emit: 'event', level: 'query' }] }); this.$on('query', () => { metrics.queries++; }); } }\n`);
        fs.writeFileSync(path.join(runDirectory, 'mail-sink.mjs'), `import nodemailer from ${JSON.stringify(pathToFileURL(require.resolve('nodemailer')).href)};\nexport default { ...nodemailer, createTransport: () => ({ sendMail: async () => ({}) }) };\n`);
        const sf = ts.createSourceFile('index.ts', original, ts.ScriptTarget.Latest, true);
        const edits = [];
        for (const statement of sf.statements.filter(ts.isImportDeclaration)) {
            const specifier = statement.moduleSpecifier.text;
            let resolved;
            if (specifier === '@prisma/client') resolved = clientModule;
            else if (specifier === 'nodemailer') resolved = mailModule;
            else if (specifier.startsWith('.')) resolved = pathToFileURL(path.resolve(distDirectory, specifier)).href;
            else if (!['crypto', 'http'].includes(specifier)) resolved = pathToFileURL(require.resolve(specifier)).href;
            if (resolved) edits.push({ start: statement.moduleSpecifier.getStart(sf), end: statement.moduleSpecifier.end, replacement: JSON.stringify(resolved) });
        }
        for (const edit of edits.sort((a, b) => b.start - a.start)) original = original.slice(0, edit.start) + edit.replacement + original.slice(edit.end);
        const monitoring = `\nimport { metrics as benchmarkMetrics } from ${JSON.stringify(clientModule)};\nprocess.on('message', message => { if (message === 'sample') process.send({ kind: 'sample', queries: benchmarkMetrics.queries, cpu: process.cpuUsage(), memory: process.memoryUsage() }); if (message === 'stop') process.emit('SIGTERM'); });\n`;
        const oldEntry = path.join(runDirectory, 'before.mjs');
        fs.writeFileSync(oldEntry, ts.transpileModule(original, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext } }).outputText + monitoring);
        const newEntry = path.join(runDirectory, 'after.mjs');
        fs.writeFileSync(newEntry, `import { createApplication } from ${JSON.stringify(pathToFileURL(path.join(distDirectory, 'app.js')).href)};\nimport { PrismaClient } from ${JSON.stringify(clientModule)};\nconst prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } }, log: ['error','warn'], errorFormat: 'pretty' });\nconst runtime = createApplication({ prisma, jwtSecret: process.env.JWT_SECRET, emailTransporter: { sendMail: async () => ({}) } });\nruntime.jobs.start(); await prisma.$connect(); await prisma.user.count(); await runtime.jobs.cleanupOldNotifications(); await runtime.jobs.startKeepAlive();\nruntime.httpServer.listen(Number(process.env.PORT));\nprocess.on('SIGTERM', async () => { runtime.jobs.stop(); await prisma.$disconnect(); process.exit(0); });\n` + monitoring);
        const token = jwt.sign({ id: host.id, username: host.username, role: host.role, credentialStamp: crypto.createHmac('sha256', secret).update(host.password).digest('hex') }, secret, { expiresIn: '30m' });
        const endpoints = ['/auth/me', '/calls', `/customers/${customers[0].id}/history?limit=10`, '/notifications', '/sales-entries', '/analytics/engineers', '/orders', '/brands/Fixture%20Brand/products'];
        const variants = {};
        const order = reverse ? [['after', newEntry], ['before', oldEntry]] : [['before', oldEntry], ['after', newEntry]];
        const stop = async child => {
            if (child.exitCode !== null) { childProcesses.delete(child); return; }
            const exited = new Promise(resolve => child.once('exit', resolve));
            child.send('stop');
            await Promise.race([exited, sleep(5000)]);
            if (child.exitCode === null) { child.kill(); await exited; }
            childProcesses.delete(child);
        };
        for (const [name, file] of order) {
            console.log(`Benchmark ${name}: warming and measuring identical read workload.`);
            const port = await availablePort();
            const child = fork(file, [], { cwd: backend, env: { ...env, PORT: String(port), JWT_SECRET: secret, KEEP_ALIVE_INTERVAL: '0', NODE_ENV: 'test', FRONTEND_ORIGIN: 'http://localhost:5173', EMAIL_USER: 'fixture@example.invalid', EMAIL_PASS: 'fixture-only', SPECIAL_ADMIN_USERNAME: 'fixture-admin', SPECIAL_ADMIN_PASSWORD: 'fixture-only', SPECIAL_ADMIN_SECRET: 'fixture-only', SPECIAL_ADMIN_EMAIL: 'fixture@example.invalid' }, execArgv: [], windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
            childProcesses.add(child);
            let output = ''; child.stdout.on('data', value => { output += value; }); child.stderr.on('data', value => { output += value; });
            const base = `http://127.0.0.1:${port}`;
            const sample = () => new Promise((resolve, reject) => {
                const timer = setTimeout(() => { child.off('message', receive); reject(new Error('Benchmark metrics timed out')); }, 5000);
                function receive(message) { if (message.kind === 'sample') { clearTimeout(timer); child.off('message', receive); resolve(message); } }
                child.on('message', receive); child.send('sample');
            });
            try {
                let ready = false;
                for (let attempt = 0; attempt < 100; attempt++) {
                    if (child.exitCode !== null) throw new Error(`Benchmark ${name} exited: ${output}`);
                    try { ready = (await fetch(base + '/live')).status === 200; } catch {}
                    if (ready) break;
                    await sleep(100);
                }
                if (!ready) throw new Error(`Benchmark ${name} startup timed out: ${output}`);
                const request = async endpoint => {
                    const start = performance.now();
                    const result = await fetch(base + endpoint, { headers: { Authorization: 'Bearer ' + token } });
                    await result.arrayBuffer();
                    if (result.status !== 200) throw new Error(`${name} ${endpoint}: HTTP ${result.status}`);
                    return performance.now() - start;
                };
                for (let warm = 0; warm < 16; warm++) for (const endpoint of endpoints) await request(endpoint);
                const measurements = [];
                for (const concurrency of [1, 8]) for (let repeat = 0; repeat < 3; repeat++) for (const endpoint of endpoints) {
                    const before = await sample();
                    const durations = [];
                    let next = 0;
                    await Promise.all(Array.from({ length: concurrency }, async () => { while (next++ < 60) durations.push(await request(endpoint)); }));
                    const after = await sample();
                    measurements.push({ endpoint, concurrency, repeat, samples: durations.length, durationsMs: durations, p50ms: percentile(durations, .5), p95ms: percentile(durations, .95), p99ms: percentile(durations, .99), queriesPerRequest: (after.queries - before.queries) / durations.length, cpuUserMicros: after.cpu.user - before.cpu.user, cpuSystemMicros: after.cpu.system - before.cpu.system, rssBytes: after.memory.rss, heapUsedBytes: after.memory.heapUsed });
                }
                variants[name] = measurements;
            } finally { await stop(child); }
            if (digest(await snapshot()) !== initialHash) throw new Error(`Benchmark ${name} changed the fixture dataset`);
        }
        const comparisons = variants.before.map((before, i) => ({ endpoint: before.endpoint, concurrency: before.concurrency, repeat: before.repeat, p95Ratio: variants.after[i].p95ms / before.p95ms, queriesDifference: variants.after[i].queriesPerRequest - before.queriesPerRequest }));
        const report = { date: reportDate, startedAt, completedAt: new Date().toISOString(), originalRevision, scope: 'Exploratory loopback read-only workloads; actual audited entry vs migrated app, identical libraries/query-event instrumentation and fixture data. No production workload/SLO acceptance claim.', node: process.version, postgres: version[0].version, hardware: { platform: os.platform(), release: os.release(), architecture: os.arch(), logicalCpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, totalMemoryBytes: os.totalmem() }, originalEntrySha256: originalHash, schemaSha256: digest(fs.readFileSync(path.join(backend, 'prisma/schema.prisma'), 'utf8')), packageLockSha256: digest(fs.readFileSync(path.join(backend, 'package-lock.json'), 'utf8')), fixtureSha256: initialHash, fixtureRows: Object.fromEntries(Object.entries(initialData).map(([name, rows]) => [name, rows.length])), syntheticFixtureSnapshot: initialData, protocol: { endpoints, concurrency: [1, 8], repeats: 3, samplesPerEndpointPerRepeat: 60, warmupRequestsPerEndpoint: 16, keepAliveDatabaseInterval: 0, order: order.map(([name]) => name), timingsIncludeResponseBody: true, cpuScope: 'backend Node process, excluding PostgreSQL and load generator', memoryScope: 'Node RSS/heap sampled after each batch, not OS peak', caveats: ['Small synthetic dataset and low sample count; P99 is exploratory', 'Sequential variant order and OS/cache/scheduler noise may bias results', 'Read-only workload only; write/SMTP/socket load and representative production cardinalities remain open', 'Before fixture rebases dependency imports to the same compiled preserved helpers and substitutes an SMTP sink/query-event client; bootstrap original source hash is verified'] }, variants, comparisons, unchangedQueryCounts: comparisons.every(c => c.queriesDifference === 0), datasetUnchanged: true };
        fs.writeFileSync(path.join(root, 'docs/mvc-migration/local-performance-results.json'), JSON.stringify(report, null, 2) + '\n');
        console.log(`Local benchmark: ${comparisons.length} paired batches; query counts ${report.unchangedQueryCounts ? 'unchanged' : 'DIFFER'}; identical fixture state retained.`);
    } finally {
        for (const child of childProcesses) { child.kill(); }
        await prisma.$disconnect();
    }
}
