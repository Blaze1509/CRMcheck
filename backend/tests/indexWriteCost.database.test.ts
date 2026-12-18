import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createCallWithCustomer } from '../src/services/interactions.js';

// A18 write cost: call creation (customer upsert + call insert + counter/lastActivityDate update) with and without
// the three A18 indexes, on the owned disposable cluster. Indexes are dropped only inside this throwaway database.
test('A18 index write cost on call creation', { skip: process.env.RUN_MVC_DB_TESTS !== '1' || !process.env.QUERY_PLAN_ROWS }, async () => {
    const raw = process.env.MVC_TEST_DATABASE_URL!;
    assert.ok(new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    try {
        const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
        assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
        const run = async (label: string, offset: number) => {
            const times: number[] = [];
            for (let i = 0; i < 300; i++) {
                const t = performance.now();
                await createCallWithCustomer(prisma, { customerName: 'W', phone: `77${String((offset + i) % 200).padStart(8, '0')}`, problem: 'p', category: 'c', status: 'PENDING', createdBy: 'w', email: null, address: 'a' });
                times.push(performance.now() - t);
            }
            times.sort((a, b) => a - b);
            const r = { label, p50: +times[149]!.toFixed(2), p95: +times[284]!.toFixed(2) };
            console.log(`A18 write ${label}: p50 ${r.p50} ms, p95 ${r.p95} ms`);
            return r;
        };
        await run('warm-up', 0);
        const withIndexes = await run('with A18 indexes', 1000);
        await prisma.$executeRawUnsafe('DROP INDEX IF EXISTS "Call_customerId_idx", "CarryInService_customerId_idx", "Customer_lastActivityDate_id_idx"');
        const without = await run('without A18 indexes', 2000);
        console.log(`A18 write overhead p50: ${(withIndexes.p50 - without.p50).toFixed(2)} ms`);
    } finally { await prisma.$disconnect(); }
});
