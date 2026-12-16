import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { lookup, resolve4, Resolver } from 'node:dns/promises';
import { createConnection } from 'node:net';

const url = new URL(process.env.DATABASE_URL);
console.log(JSON.stringify({
    neon: url.hostname.endsWith('.neon.tech'), pooledEndpoint: url.hostname.includes('-pooler.'),
    configuredConnectionLimit: url.searchParams.get('connection_limit') || 'automatic',
    configuredPoolTimeout: url.searchParams.get('pool_timeout') || 'default',
}));
try {
    const addresses = await lookup(url.hostname, { all: true });
    console.log(`System DNS lookup: OK (${addresses.length} addresses)`);
} catch (error) { console.error(`System DNS lookup: FAILED (${error.code || 'unknown'})`); }
try {
    const addresses = await resolve4(url.hostname);
    console.log(`Configured DNS resolver: OK (${addresses.length} IPv4 addresses)`);
} catch (error) { console.error(`Configured DNS resolver: FAILED (${error.code || 'unknown'})`); }
try {
    const resolver = new Resolver({ timeout: 3000, tries: 1 });
    resolver.setServers(['1.1.1.1']);
    const addresses = await resolver.resolve4(url.hostname);
    console.log(`Public DNS comparison: OK (${addresses.length} IPv4 addresses; system settings unchanged)`);
} catch (error) { console.error(`Public DNS comparison: FAILED (${error.code || 'unknown'}; system settings unchanged)`); }
await new Promise(resolve => {
    const socket = createConnection({ host: url.hostname, port: Number(url.port || 5432) });
    let done = false;
    const finish = text => { if (done) return; done = true; console.log(text); socket.destroy(); resolve(); };
    socket.setTimeout(5000);
    socket.once('connect', () => finish('TCP port 5432: REACHABLE'));
    socket.once('timeout', () => finish('TCP port 5432: TIMED OUT'));
    socket.once('error', error => finish(`TCP port 5432: FAILED (${error.code || 'unknown'})`));
});
// One diagnostic connection, no business data, SQL text, credentials or hostnames in output.
url.searchParams.set('connection_limit', '1');
if (!url.searchParams.has('connect_timeout')) url.searchParams.set('connect_timeout', '20');
const prisma = new PrismaClient({ datasources: { db: { url: url.toString() } }, log: [] });
try {
    const activity = await prisma.$queryRaw`SELECT COALESCE(state, 'unknown') AS state, COUNT(*)::int AS connections,
        MAX(EXTRACT(EPOCH FROM (now() - query_start)))::float8 AS "oldestQuerySeconds"
        FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend' GROUP BY state`;
    console.log(JSON.stringify({ activity }));
} catch (error) {
    console.error(`Read-only pool diagnostic failed (${error?.code || error?.name || 'unknown'}).`);
    let reason = String(error?.message || error);
    for (const secret of [process.env.DATABASE_URL, url.hostname, url.username, url.password, decodeURIComponent(url.password)].filter(Boolean).sort((a, b) => b.length - a.length)) {
        reason = reason.split(secret).join('[REDACTED]');
    }
    console.error(reason.slice(0, 1800));
    process.exitCode = 1;
} finally { await prisma.$disconnect(); }
