import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createCallWithCustomer, createServiceWithCustomer, createCallInTransaction } from '../src/services/interactions.js';
import { serializable } from '../src/repositories/transaction.js';

// Phase 1: concurrent creation for the same (new or existing) customer phone on the owned disposable cluster.
// Before: Serializable + 3 attempts aborted under 4+ simultaneous requests. After: Read Committed atomic upsert +
// atomic increments + bounded jittered retries. Asserts no duplicate customers, no lost calls and exact counters.
const enabled = process.env.RUN_MVC_DB_TESTS === '1';
const call = (phone: string, i: number) => ({ customerName: `Concurrent ${i}`, phone, email: null, address: 'a', problem: 'p', category: 'Laptop', status: 'PENDING', createdBy: 'concurrency' });
const service = (phone: string, i: number) => ({ customerName: `Concurrent ${i}`, phone, email: null, address: 'a', category: 'Laptop', createdBy: 'concurrency' });

test('same-customer concurrent creation', { skip: !enabled }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL!;
    assert.equal(new URL(raw).hostname, '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [{ emit: 'event', level: 'query' }] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const assertCustomer = async (phone: string, calls: number, services: number) => {
        const customers = await prisma.customer.findMany({ where: { phone } });
        assert.equal(customers.length, 1, `exactly one customer for ${phone}`);
        const c = customers[0]!;
        assert.equal(await prisma.call.count({ where: { phone } }), calls);
        assert.equal(await prisma.carryInService.count({ where: { phone } }), services);
        assert.equal(await prisma.call.count({ where: { phone, customerId: { not: c.id } } }), 0);
        assert.equal(await prisma.carryInService.count({ where: { phone, customerId: { not: c.id } } }), 0);
        assert.equal(c.outsideCalls, calls);
        assert.equal(c.carryInServices, services);
        assert.equal(c.totalInteractions, calls + services);
    };

    await t.test('upsert is a single atomic INSERT … ON CONFLICT', async () => {
        const sql: string[] = [];
        const listener = (e: any) => sql.push(e.query);
        (prisma as any).$on('query', listener);
        await createCallWithCustomer(prisma, call('8800000001', 0));
        assert.ok(sql.some(q => /INSERT INTO .*"Customer".*ON CONFLICT/is.test(q)), 'native upsert expected');
        await assertCustomer('8800000001', 1, 0);
    });

    for (const parallel of [2, 4, 8, 16]) {
        await t.test(`${parallel} simultaneous calls+services for one new phone`, async () => {
            const before = { created: 0, failed: 0 };
            // Previous behaviour (Serializable, 3 attempts) on a separate phone, for a same-run comparison.
            const oldPhone = `87${String(parallel).padStart(8, '0')}`;
            const old = await Promise.allSettled(Array.from({ length: parallel }, (_, i) => serializable(prisma, tx => createCallInTransaction(tx, call(oldPhone, i)))));
            before.created = old.filter(r => r.status === 'fulfilled').length; before.failed = parallel - before.created;
            const phone = `88${String(parallel).padStart(8, '0')}`;
            const results = await Promise.allSettled(Array.from({ length: parallel }, (_, i) => i % 2 ? createServiceWithCustomer(prisma, service(phone, i)) : createCallWithCustomer(prisma, call(phone, i))));
            const rejected = results.filter(r => r.status === 'rejected') as PromiseRejectedResult[];
            console.log(`Phase1 ${parallel} simultaneous: before (Serializable) ${before.created}/${parallel} created; after ${parallel - rejected.length}/${parallel}`);
            assert.deepEqual(rejected.map(r => String(r.reason)), []);
            await assertCustomer(phone, Math.ceil(parallel / 2), Math.floor(parallel / 2));
        });
    }

    await t.test('16 simultaneous calls for an existing customer keep exact counters', async () => {
        const phone = '8900000016';
        await createCallWithCustomer(prisma, call(phone, 0));
        const results = await Promise.allSettled(Array.from({ length: 16 }, (_, i) => createCallWithCustomer(prisma, call(phone, i + 1))));
        assert.equal(results.filter(r => r.status === 'rejected').length, 0);
        await assertCustomer(phone, 17, 0);
    });

    await t.test('a failure after the upsert rolls back the customer and counters', async () => {
        const phone = '8900000099';
        await assert.rejects(createCallWithCustomer(prisma, { ...call(phone, 0), problem: undefined as any }));
        assert.equal(await prisma.customer.count({ where: { phone } }), 0);
        assert.equal(await prisma.call.count({ where: { phone } }), 0);
        await createCallWithCustomer(prisma, call(phone, 1));
        await assert.rejects(createServiceWithCustomer(prisma, { ...service(phone, 2), category: undefined as any }));
        await assertCustomer(phone, 1, 0);
    });
});
