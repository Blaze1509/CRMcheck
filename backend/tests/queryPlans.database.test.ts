import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
// @ts-ignore -- shared synthetic seed from the scale benchmark
import { seed } from '../scripts/benchmarkScale.mjs';
import { listCalls, parseCallListQuery } from '../src/services/callList.js';
import { listOrders, parseOrderListQuery } from '../src/services/orderList.js';
import { listServices, parseServiceListQuery } from '../src/services/serviceList.js';
import { listSalesEntries, parseSalesListQuery } from '../src/services/salesList.js';
import { listCustomers, parseCustomerListQuery } from '../src/services/customerList.js';
import { customerHistory } from '../src/services/customerHistory.js';

// A18: EXPLAIN ANALYZE of the SQL Prisma actually generates for the paged endpoints at representative scale.
// Opt-in (QUERY_PLAN_ROWS, default 50000) on the owned disposable cluster only. Records the slowest statement per
// operation and whether it sequentially scans a large table; writes docs/performance-audit/query-plans-*.json.
test('A18 query plans at scale', { skip: process.env.RUN_MVC_DB_TESTS !== '1' || !process.env.QUERY_PLAN_ROWS }, async () => {
    const raw = process.env.MVC_TEST_DATABASE_URL!;
    assert.ok(new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [{ emit: 'event', level: 'query' }] });
    try {
        const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
        assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
        const rows = Number(process.env.QUERY_PLAN_ROWS);
        const users = await seed(prisma, rows);
        await prisma.$executeRawUnsafe('ANALYZE');
        let captured: Array<{ query: string; params: string }> = [];
        prisma.$on('query', e => { if (/^SELECT/i.test(e.query.trim())) captured.push({ query: e.query, params: e.params }); });
        const host = { id: users['scale-host'].id, username: 'scale-host', role: 'HOST' } as any;
        const engineer = { id: users['scale-eng-1'].id, username: 'scale-eng-1', role: 'ENGINEER' } as any;
        const since = new Date(Date.now() - 30 * 86400_000).toISOString();
        const ops: Array<[string, () => Promise<unknown>]> = [
            ['calls page (HOST)', () => listCalls(prisma, host, parseCallListQuery({ limit: '50' }))],
            ['calls page (ENGINEER, PENDING tab)', () => listCalls(prisma, engineer, parseCallListQuery({ limit: '50', tab: 'PENDING' }))],
            ['orders page (HOST)', () => listOrders(prisma, host, parseOrderListQuery({ limit: '50' }))],
            ['carry-in page', () => listServices(prisma, parseServiceListQuery({ limit: '50' }))],
            ['sales page (+options)', () => listSalesEntries(prisma, parseSalesListQuery({ limit: '50', withOptions: '1' }))],
            ['sales page (VISITED_BY exec)', () => listSalesEntries(prisma, parseSalesListQuery({ limit: '50', entryFilter: 'VISITED_BY', exec: 'scale-sales' }))],
            ['customers page', () => listCustomers(prisma, parseCustomerListQuery({ limit: '50', activeSince: since }))],
            ['customer history', () => customerHistory(prisma, host, '17', { limit: '10' })],
            ['notifications (latest 50)', () => prisma.notification.findMany({ where: { userId: 'scale-host' }, orderBy: { createdAt: 'desc' }, take: 50 })],
        ];
        const report: any[] = [];
        for (const [label, run] of ops) {
            captured = [];
            const t = performance.now(); await run(); const wallMs = performance.now() - t;
            const statements = [];
            for (const { query, params } of captured) {
                const plan: any = (await prisma.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`, ...JSON.parse(params)) as any[])[0]['QUERY PLAN'][0];
                const seqScans: string[] = [];
                const walk = (node: any) => { if (node['Node Type'] === 'Seq Scan' && node['Actual Rows'] * (node['Actual Loops'] || 1) + (node['Rows Removed by Filter'] || 0) > 5000) seqScans.push(`${node['Relation Name']}(${node['Actual Rows']} rows, removed ${node['Rows Removed by Filter'] || 0})`); for (const c of node.Plans || []) walk(c); };
                walk(plan.Plan);
                statements.push({ executionMs: +plan['Execution Time'].toFixed(2), seqScans, sql: query.replace(/\s+/g, ' ').slice(0, 160) });
            }
            statements.sort((a, b) => b.executionMs - a.executionMs);
            report.push({ operation: label, wallMs: +wallMs.toFixed(1), statements: statements.length, totalExecMs: +statements.reduce((s, x) => s + x.executionMs, 0).toFixed(2), slowest: statements.slice(0, 3) });
            console.log(`A18 ${label}: wall ${wallMs.toFixed(1)} ms, ${statements.length} statements, slowest ${statements[0]?.executionMs} ms ${statements[0]?.seqScans.join(', ') || ''} :: ${statements[0]?.sql.slice(0, 90)}`);
        }
        const out = path.join(process.cwd(), '..', 'docs', 'performance-audit', `query-plans-${rows}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(out, JSON.stringify({ rows, postgres: (await prisma.$queryRaw<any[]>`SELECT version()`)[0].version, report }, null, 2), { flag: 'wx' });
    } finally { await prisma.$disconnect(); }
});
