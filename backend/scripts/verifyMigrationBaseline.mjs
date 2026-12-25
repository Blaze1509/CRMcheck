// A20: verifies the migration baseline on an owned, disposable, loopback-only PostgreSQL cluster (MVC_PG_BIN).
// Never reads the application's DATABASE_URL; every URL below is constructed for the throwaway cluster, which is
// stopped and deleted at the end. SQL checks go through the project's Prisma client on that URL only.
// Scenarios:
//   S0 old layout (pre-baseline history) on an empty database        → documents the original failure
//   S1 new layout on an empty database: migrate deploy               → schema equals schema.prisma, constraints present
//   S2 existing schema created by `db push` (no history) + data + a non-Prisma table
//      → read-only drift gate, resolve --applied baseline, deploy: nothing applied, data/extra table preserved
//   S3 existing database whose _prisma_migrations already lists the 10 pre-baseline migrations → same procedure
// Output: docs/performance-audit/migration-baseline-<timestamp>.txt (new file each run).
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const backend = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(backend, '..');
const pgBin = process.env.MVC_PG_BIN;
if (!pgBin) throw new Error('Set MVC_PG_BIN to the PostgreSQL bin directory');
const runId = crypto.randomUUID().slice(0, 8);
const runDir = path.join(root, '.tmp', `migration-${runId}`);
const exe = name => path.join(pgBin, name + (process.platform === 'win32' ? '.exe' : ''));
const prismaCli = path.join(backend, 'node_modules/prisma/build/index.js');
const password = crypto.randomBytes(24).toString('base64url');
const log = [];
const say = line => { log.push(line); console.log(line); };
const results = [];
const clients = new Map();

function run(command, args, env = {}, allowFail = false) {
    const r = spawnSync(command, args, { cwd: backend, env: { ...process.env, PGPASSWORD: password, ...env }, encoding: 'utf8', windowsHide: true, timeout: 180000 });
    const output = `${r.stdout || ''}${r.stderr || ''}`.replaceAll(password, '[FIXTURE_PASSWORD]');
    if (r.status !== 0 && !allowFail) throw new Error(`${path.basename(command)} ${args.slice(0, 3).join(' ')} failed (${r.status}):\n${output}`);
    return { status: r.status, output };
}
// `migrate diff` and `--version` do not accept --schema.
const prisma = (url, schemaDir, ...args) => run(process.execPath, [prismaCli, ...args, ...(['diff', '--version', 'execute'].some(a => args.includes(a)) ? [] : ['--schema', path.join(schemaDir, 'schema.prisma')])], { DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: '1' }, true);
const check = (name, ok, detail = '') => { results.push({ name, ok }); say(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

function layout(name, migrationsSource) {
    const dir = path.join(runDir, name);
    fs.mkdirSync(path.join(dir, 'migrations'), { recursive: true });
    fs.copyFileSync(path.join(backend, 'prisma/schema.prisma'), path.join(dir, 'schema.prisma'));
    fs.cpSync(migrationsSource, path.join(dir, 'migrations'), { recursive: true });
    fs.copyFileSync(path.join(backend, 'prisma/migrations/migration_lock.toml'), path.join(dir, 'migrations/migration_lock.toml'));
    return dir;
}

const port = await new Promise((resolve, reject) => { const s = net.createServer(); s.once('error', reject); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
const url = db => `postgresql://fixture:${password}@127.0.0.1:${port}/${db}?schema=public`;
const client = db => { if (!clients.has(db)) clients.set(db, new PrismaClient({ datasources: { db: { url: url(db) } }, log: [] })); return clients.get(db); };
const exec = async (db, ...statements) => { for (const statement of statements) await client(db).$executeRawUnsafe(statement); };
const value = async (db, query) => { const rows = await client(db).$queryRawUnsafe(query); const first = rows[0] ? Object.values(rows[0])[0] : null; return first === null || first === undefined ? '' : String(first); };
const dataHash = db => value(db, `SELECT md5(string_agg(t, ',' ORDER BY t)) FROM (SELECT row_to_json(x)::text AS t FROM "User" x UNION ALL SELECT row_to_json(y)::text FROM "Call" y UNION ALL SELECT row_to_json(z)::text FROM "Customer" z) q`);
let started = false;
try {
    fs.mkdirSync(runDir, { recursive: true });
    fs.writeFileSync(path.join(runDir, 'owner.json'), JSON.stringify({ runId }));
    fs.writeFileSync(path.join(runDir, 'pwfile'), password, { mode: 0o600 });
    run(exe('initdb'), ['-D', path.join(runDir, 'data'), '-U', 'fixture', `--pwfile=${path.join(runDir, 'pwfile')}`, '--auth=scram-sha-256', '-E', 'UTF8', '--no-locale']);
    run(exe('pg_ctl'), ['-D', path.join(runDir, 'data'), '-l', path.join(runDir, 'pg.log'), '-o', `-h 127.0.0.1 -p ${port} -F`, '-w', 'start']);
    started = true;
    const newLayout = layout('new', path.join(backend, 'prisma/migrations'));
    const oldLayout = layout('old', path.join(backend, 'prisma/migrations-archive/pre-baseline'));
    const createDb = db => run(exe('createdb'), ['-h', '127.0.0.1', '-p', String(port), '-U', 'fixture', db]);
    const drift = db => prisma(url(db), newLayout, 'migrate', 'diff', '--from-url', url(db), '--to-schema-datamodel', path.join(newLayout, 'schema.prisma'), '--exit-code');

    say(`PostgreSQL: ${run(exe('postgres'), ['--version']).output.trim()} · Prisma CLI: ${prisma(url('postgres'), newLayout, '--version').output.match(/prisma\s+:\s+(\S+)/)?.[1]}`);

    // S0
    createDb('s0');
    const s0 = prisma(url('s0'), oldLayout, 'migrate', 'deploy');
    check('S0 pre-baseline history fails on an empty database (documents the original problem)', s0.status !== 0, (s0.output.match(/P3\d{3}[^\n]*|ERROR:[^\n]*/) || [''])[0].slice(0, 160));

    // S1
    createDb('s1');
    const s1 = prisma(url('s1'), newLayout, 'migrate', 'deploy');
    check('S1 baseline deploys on an empty database', s1.status === 0, s1.status ? s1.output.slice(-300) : '');
    const s1drift = drift('s1');
    check('S1 deployed schema equals schema.prisma (migrate diff --exit-code = 0)', s1drift.status === 0, s1drift.status ? s1drift.output.slice(0, 300) : '');
    const s1status = prisma(url('s1'), newLayout, 'migrate', 'status');
    check('S1 migrate status: up to date', s1status.status === 0 && /up to date/i.test(s1status.output));
    // Every Prisma model is one table (21 at the baseline, 22 with the A12 EmailOutbox).
    const expectedTables = (fs.readFileSync(path.join(backend, 'prisma/schema.prisma'), 'utf8').match(/^model\s+\w+/gm) || []).length;
    const tables = Number(await value('s1', "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name <> '_prisma_migrations'"));
    const uniques = Number(await value('s1', "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexdef LIKE 'CREATE UNIQUE%'"));
    const fks = Number(await value('s1', "SELECT count(*) FROM information_schema.table_constraints WHERE constraint_schema='public' AND constraint_type='FOREIGN KEY'"));
    check('S1 tables / unique indexes / foreign keys created', tables === expectedTables && uniques > 0 && fks > 0, `${tables} tables, ${uniques} unique indexes, ${fks} foreign keys`);
    let duplicateRejected = false;
    try { await exec('s1', `INSERT INTO "User"(username,password,email,phone,role) VALUES ('a','x','a@x','1','HOST'),('a','x','b@x','2','HOST')`); } catch { duplicateRejected = true; }
    check('S1 unique constraint enforced (duplicate username rejected)', duplicateRejected);

    for (const [name, withOldHistory] of [['s2', false], ['s3', true]]) {
        const label = name.toUpperCase();
        createDb(name);
        // A deployed database is at the baseline schema (created by db push before the baseline existed); build it
        // from the baseline SQL so later migrations (e.g. A12 email outbox) are exercised as an upgrade.
        const pushed = prisma(url(name), newLayout, 'db', 'execute', '--url', url(name), '--file', path.join(newLayout, 'migrations', '20261213000000_baseline', 'migration.sql'));
        if (pushed.status !== 0) throw new Error(`${label} db push failed: ${pushed.output}`);
        await exec(name,
            `INSERT INTO "OtpToken"(email,otp,token,"expiresAt") VALUES ('fixture@example.invalid','000000','fixture-token', now())`,
            `CREATE TABLE "OutsidePrismaNote" (id SERIAL PRIMARY KEY, note TEXT NOT NULL)`,
            `INSERT INTO "OutsidePrismaNote"(note) VALUES ('kept')`,
            `INSERT INTO "User"(username,password,email,phone,role) VALUES ('host','x','h@example.invalid','0','HOST')`,
            `INSERT INTO "Customer"(name,phone,"outsideCalls","totalInteractions") VALUES ('C','9',3,3)`,
            `INSERT INTO "Call"(problem,category,status,"createdBy","customerName",phone,"customerId") VALUES ('p','c','PENDING','host','C','9',1)`);
        if (withOldHistory) {
            const oldNames = fs.readdirSync(path.join(oldLayout, 'migrations'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
            for (const migration of oldNames) {
                const r = prisma(url(name), oldLayout, 'migrate', 'resolve', '--applied', migration);
                if (r.status !== 0) throw new Error(`${label} could not record ${migration}: ${r.output}`);
            }
            say(`${label} setup: recorded ${oldNames.length} pre-baseline migrations as applied (simulating a deployed database)`);
            const before = prisma(url(name), newLayout, 'migrate', 'status');
            say(`${label} status before baselining (exit ${before.status}): ${before.output.split('\n').filter(l => /migration|applied|database|not found|history/i.test(l)).slice(0, 6).join(' | ')}`);
        }
        const preHash = await dataHash(name);
        // The extra non-Prisma table is expected drift; compare without it by checking only Prisma-managed objects.
        const preDrift = drift(name);
        check(`${label} read-only gate: migrate diff reports only the non-Prisma table as extra`, preDrift.status !== 1 && !/Changed|Added the required|Altered|Removed the column/i.test(preDrift.output.replace(/OutsidePrismaNote[\s\S]*/i, '')), preDrift.output.split('\n').filter(Boolean).slice(0, 3).join(' | ').slice(0, 220));
        const resolved = prisma(url(name), newLayout, 'migrate', 'resolve', '--applied', '20261213000000_baseline');
        check(`${label} resolve --applied baseline succeeds`, resolved.status === 0, resolved.status ? resolved.output.slice(-300) : '');
        const deployed = prisma(url(name), newLayout, 'migrate', 'deploy');
        // After the baseline is recorded, deploy applies exactly the post-baseline migrations (e.g. A12 email outbox).
        const postBaseline = fs.readdirSync(path.join(newLayout, 'migrations'), { withFileTypes: true }).filter(d => d.isDirectory() && d.name > '20261213000000_baseline').map(d => d.name).sort();
        const applied = (deployed.output.match(/Applying migration `[^`]+`/g) || []).map(m => m.slice('Applying migration `'.length, -1));
        check(`${label} migrate deploy afterwards applies exactly the post-baseline migrations (${postBaseline.join(', ') || 'none'})`, deployed.status === 0 && JSON.stringify(applied) === JSON.stringify(postBaseline), deployed.output.split('\n').filter(l => /migration|warn|applied/i.test(l)).slice(0, 4).join(' | '));
        const status = prisma(url(name), newLayout, 'migrate', 'status');
        say(`${label} status after (exit ${status.status}): ${status.output.split('\n').filter(l => /migration|up to date|not found|history|applied/i.test(l)).slice(0, 5).join(' | ')}`);
        check(`${label} business data unchanged`, preHash.length === 32 && preHash === await dataHash(name));
        check(`${label} unused OtpToken removed; non-Prisma table preserved`, await value(name, `SELECT to_regclass('"OtpToken"')::text`) === '' && await value(name, 'SELECT note FROM "OutsidePrismaNote"') === 'kept');
        const history = await value(name, `SELECT string_agg(migration_name, ',' ORDER BY started_at) FROM _prisma_migrations WHERE rolled_back_at IS NULL`);
        check(`${label} applied history preserved; baseline and post-baseline migrations appended`, history.endsWith(['20261213000000_baseline', ...postBaseline].join(',')) && (!withOldHistory || history.split(',').length === 11 + postBaseline.length), `${history.split(',').length} recorded migrations`);
        check(`${label} schema equals schema.prisma after migrating (only the non-Prisma table differs)`, !/Added|Changed|Altered|Removed the column/i.test(drift(name).output.replace(/Removed tables[\s\S]*OutsidePrismaNote/i, '')));
    }
} catch (error) {
    say('ERROR ' + error.message);
    results.push({ name: 'run', ok: false });
} finally {
    for (const c of clients.values()) await c.$disconnect().catch(() => {});
    if (started) run(exe('pg_ctl'), ['-D', path.join(runDir, 'data'), '-m', 'fast', '-w', 'stop'], {}, true);
    const owner = path.join(runDir, 'owner.json');
    if (fs.existsSync(owner) && JSON.parse(fs.readFileSync(owner, 'utf8')).runId === runId && path.dirname(runDir) === path.join(root, '.tmp')) fs.rmSync(runDir, { recursive: true, force: true });
    const out = path.join(root, 'docs/performance-audit', `migration-baseline-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);
    fs.writeFileSync(out, log.join('\n') + '\n', { flag: 'wx' });
    const failed = results.filter(r => !r.ok).length;
    console.log(`${results.length - failed}/${results.length} checks passed · cluster stopped and removed · ${path.relative(root, out)}`);
    process.exitCode = failed ? 1 : 0;
}
