import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { benchmarkMvc } from './benchmarkMvc.mjs';

const backend = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(backend, '..');
const runId = crypto.randomUUID();
const runDirectory = path.join(root, '.tmp', `mvc-pg-${runId}`);
const dataDirectory = path.join(runDirectory, 'data');
const executableSuffix = process.platform === 'win32' ? '.exe' : '';
const pgBin = process.env.MVC_PG_BIN || path.dirname(execFileSync(process.platform === 'win32' ? 'where.exe' : 'which', [`initdb${executableSuffix}`], { encoding: 'utf8', windowsHide: true }).trim().split(/\r?\n/)[0]);
const binary = name => path.join(pgBin, `${name}${executableSuffix}`);
const database = `mvc_migration_${runId.replaceAll('-', '').slice(0, 12)}`;
// Per-run credentials (SCRAM, never reused) and an ignored per-run build directory: tracked backend/dist is never rewritten.
const fixturePassword = crypto.randomBytes(24).toString('base64url');
const distDirectory = path.join(backend, 'build', `isolated-${runId}`);
// Historical evidence is preserved: each run writes a new file unless --update-mvc-evidence is given.
const evidenceFile = process.argv.includes('--update-mvc-evidence')
    ? path.join(root, 'docs/mvc-migration/isolated-db-results.txt')
    : path.join(root, 'docs/performance-audit', `isolated-db-results-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);
const output = [];
let startAttempted = false;

function execute(command, args, env = process.env) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, { cwd: backend, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let result = '';
        for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { result += chunk; });
        child.on('error', reject);
        // pg_ctl's server may inherit a pipe handle on Windows; do not await those descendant pipes.
        const startingServer = path.basename(command).toLowerCase() === `pg_ctl${executableSuffix}` && args.includes('start');
        child.on(startingServer ? 'exit' : 'close', code => {
            if (startingServer) { child.stdout.destroy(); child.stderr.destroy(); }
            output.push(result);
            process.stdout.write(result);
            if (code === 0) resolve(result); else reject(new Error(`${path.basename(command)} failed with exit ${code}`));
        });
    });
}

try {
    fs.mkdirSync(runDirectory, { recursive: true });
    fs.writeFileSync(path.join(runDirectory, 'owner.json'), JSON.stringify({ runId, database }));
    const port = process.env.MVC_PG_PORT ? Number(process.env.MVC_PG_PORT) : await new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => { const selected = server.address().port; server.close(() => resolve(selected)); });
    });
    const databaseUrl = `postgresql://mvc_fixture:${fixturePassword}@127.0.0.1:${port}/${database}?schema=public`;
    const passwordFile = path.join(runDirectory, 'pwfile');
    fs.writeFileSync(passwordFile, fixturePassword, { mode: 0o600 });
    const env = {
        ...process.env,
        DATABASE_URL: databaseUrl,
        MVC_TEST_DATABASE_URL: databaseUrl,
        MVC_TEST_RUN_ID: runId,
        MVC_DIST_DIR: distDirectory,
        PGPASSWORD: fixturePassword,
        RUN_MVC_DB_TESTS: '1',
        RUN_READ_ONLY_DB_TESTS: '1',
        PGSSLMODE: 'disable', PGCONNECT_TIMEOUT: '3', PGOPTIONS: '',
        CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1',
        WHATSAPP_ENABLED: 'false',
    };
    await execute(binary('initdb'), ['--pgdata', dataDirectory, '--username=mvc_fixture', `--pwfile=${passwordFile}`, `--auth=${process.env.MVC_PG_AUTH === 'trust' ? 'trust' : 'scram-sha-256'}`, '--encoding=UTF8', '--no-locale', '--no-instructions'], env);
    startAttempted = true;
    await execute(binary('pg_ctl'), ['--pgdata', dataDirectory, '--log', path.join(runDirectory, 'postgres.log'), '--options', `-h 127.0.0.1 -p ${port} -F -c mvc.fixture_id=${runId}`, '--wait', '--timeout=20', 'start'], env);
    await execute(binary('createdb'), ['--host=127.0.0.1', '--port', String(port), '--username=mvc_fixture', database], env);
    // This URL is constructed above, never read from the application's .env.
    await execute(process.execPath, [path.join(backend, 'node_modules/prisma/build/index.js'), 'db', 'push', '--skip-generate', '--schema', path.join(backend, 'prisma/schema.prisma')], env);
    // db push creates tables only; add the row migration 20261219000000_configuration seeds (User.workspaceId defaults to 1).
    const seedFile = path.join(runDirectory, 'seed-workspace.sql');
    fs.writeFileSync(seedFile, 'INSERT INTO "WorkspaceConfiguration" DEFAULT VALUES ON CONFLICT DO NOTHING;\n');
    await execute(process.execPath, [path.join(backend, 'node_modules/prisma/build/index.js'), 'db', 'execute', '--file', seedFile, '--schema', path.join(backend, 'prisma/schema.prisma')], env);
    if (process.argv.includes('--call-list')) {
        await execute(process.execPath, ['--import', 'tsx', '--test', 'tests/callList.database.test.ts'], env);
    } else {
        await execute(process.execPath, [path.join(backend, 'node_modules/typescript/bin/tsc'), '--outDir', distDirectory], env);
        await execute(process.execPath, ['--import', 'tsx', '--test', 'tests/isolatedDatabase.test.ts'], env);
        await execute(process.execPath, ['--import', 'tsx', '--test', 'tests/reports.database.test.ts'], env);
    }
    if (process.argv.includes('--benchmark')) {
        await benchmarkMvc({ backend, root, runDirectory, databaseUrl, env, runId, reverse: process.argv.includes('--reverse'), distDirectory });
    }
    if (process.argv.includes('--scale')) {
        const { benchmarkScale } = await import('./benchmarkScale.mjs');
        const sizes = (process.argv[process.argv.indexOf('--scale') + 1] || '100,1000,5000').split(',').map(Number).filter(Boolean);
        await benchmarkScale({ backend, root, databaseUrl, env, runId, distDirectory, sizes, label: process.env.MVC_SCALE_LABEL || 'scale' });
    }
    if (process.argv.includes('--load')) {
        const { benchmarkLoad } = await import('./benchmarkLoad.mjs');
        await benchmarkLoad({ backend, root, databaseUrl, env, runId, distDirectory, rows: Number(process.env.MVC_LOAD_ROWS || 5000), seconds: Number(process.env.MVC_LOAD_SECONDS || 8) });
    }
    // Additional opt-in DB suites (comma-separated test files) run against the same owned cluster.
    for (const extra of (process.env.MVC_EXTRA_DB_TESTS || '').split(',').filter(Boolean)) {
        await execute(process.execPath, ['--import', 'tsx', '--test', extra], env);
    }
    output.push('Disposable cluster tests completed. No application/production database was used.\n');
} catch (error) {
    process.exitCode = 1;
    output.push(String(error) + '\n');
    console.error(error.message);
} finally {
    let stopped = !startAttempted || !fs.existsSync(path.join(dataDirectory, 'postmaster.pid'));
    if (!stopped) {
        try { await execute(binary('pg_ctl'), ['--pgdata', dataDirectory, '--mode=fast', '--wait', '--timeout=20', 'stop']); stopped = true; }
        catch (error) { process.exitCode = 1; output.push('Cluster cleanup failed: ' + error.message + '\n'); }
    }
    try { fs.writeFileSync(evidenceFile, output.join('\n').replaceAll(fixturePassword, '[FIXTURE_PASSWORD]').replace(/owned by user "[^"]+"/g, 'owned by user "[LOCAL_USER]"')); }
    catch (error) { process.exitCode = 1; console.error('Could not save isolated test evidence:', error.message); }
    // Delete only this invocation's generated cluster, after verifying its ownership and workspace bounds.
    const resolved = path.resolve(runDirectory);
    const expectedParent = path.resolve(root, '.tmp');
    if (stopped && path.dirname(resolved) === expectedParent && path.basename(resolved) === `mvc-pg-${runId}` && fs.existsSync(path.join(resolved, 'owner.json'))) {
        const owner = JSON.parse(fs.readFileSync(path.join(resolved, 'owner.json'), 'utf8'));
        if (owner.runId === runId) fs.rmSync(resolved, { recursive: true, force: true });
    }
    if (path.dirname(distDirectory) === path.join(backend, 'build') && path.basename(distDirectory) === `isolated-${runId}`) fs.rmSync(distDirectory, { recursive: true, force: true });
}
