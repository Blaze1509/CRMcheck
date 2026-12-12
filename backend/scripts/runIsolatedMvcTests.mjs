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
    const port = await new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => { const selected = server.address().port; server.close(() => resolve(selected)); });
    });
    const databaseUrl = `postgresql://mvc_fixture@127.0.0.1:${port}/${database}?schema=public`;
    const env = {
        ...process.env,
        DATABASE_URL: databaseUrl,
        MVC_TEST_DATABASE_URL: databaseUrl,
        MVC_TEST_RUN_ID: runId,
        RUN_MVC_DB_TESTS: '1',
        RUN_READ_ONLY_DB_TESTS: '1',
        PGSSLMODE: 'disable', PGCONNECT_TIMEOUT: '3', PGOPTIONS: '',
        CHECKPOINT_DISABLE: '1', PRISMA_HIDE_UPDATE_MESSAGE: '1',
    };
    delete env.PGPASSWORD;
    await execute(binary('initdb'), ['--pgdata', dataDirectory, '--username=mvc_fixture', '--auth=trust', '--encoding=UTF8', '--no-locale', '--no-instructions'], env);
    startAttempted = true;
    await execute(binary('pg_ctl'), ['--pgdata', dataDirectory, '--log', path.join(runDirectory, 'postgres.log'), '--options', `-h 127.0.0.1 -p ${port} -F -c mvc.fixture_id=${runId}`, '--wait', '--timeout=20', 'start'], env);
    await execute(binary('createdb'), ['--host=127.0.0.1', '--port', String(port), '--username=mvc_fixture', database], env);
    // This URL is constructed above, never read from the application's .env.
    await execute(process.execPath, [path.join(backend, 'node_modules/prisma/build/index.js'), 'db', 'push', '--skip-generate', '--schema', path.join(backend, 'prisma/schema.prisma')], env);
    await execute(process.execPath, [path.join(backend, 'node_modules/typescript/bin/tsc')], env);
    await execute(process.execPath, ['--import', 'tsx', '--test', 'tests/isolatedDatabase.test.ts'], env);
    await execute(process.execPath, ['--import', 'tsx', '--test', 'tests/reports.database.test.ts'], env);
    if (process.argv.includes('--benchmark')) {
        await benchmarkMvc({ backend, root, runDirectory, databaseUrl, env, runId, reverse: process.argv.includes('--reverse') });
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
    try { fs.writeFileSync(path.join(root, 'docs/mvc-migration/isolated-db-results.txt'), output.join('\n').replace(/owned by user "[^"]+"/g, 'owned by user "[LOCAL_USER]"')); }
    catch (error) { process.exitCode = 1; console.error('Could not save isolated test evidence:', error.message); }
    // Delete only this invocation's generated cluster, after verifying its ownership and workspace bounds.
    const resolved = path.resolve(runDirectory);
    const expectedParent = path.resolve(root, '.tmp');
    if (stopped && path.dirname(resolved) === expectedParent && path.basename(resolved) === `mvc-pg-${runId}` && fs.existsSync(path.join(resolved, 'owner.json'))) {
        const owner = JSON.parse(fs.readFileSync(path.join(resolved, 'owner.json'), 'utf8'));
        if (owner.runId === runId) fs.rmSync(resolved, { recursive: true, force: true });
    }
}
