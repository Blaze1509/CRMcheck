import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createLocationsService } from '../src/services/locations.service.js';

// Phase 1: DELETE /locations/:id use case. Deactivation and dispatchFrom clean-up are atomic; matching is the legacy
// rule (substring candidates, exact trimmed comma segments removed, empty -> null). Owned disposable cluster only.
const enabled = process.env.RUN_MVC_DB_TESTS === '1';
const legacy = (value: string | null, name: string) => (value || '').split(',').filter(l => l.trim() !== name).join(',') || null;

test('location deactivation', { skip: !enabled }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL!;
    assert.equal(new URL(raw).hostname, '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const entry = await prisma.salesEntry.create({ data: { firmName: 'Loc Firm', gstNo: 'LOCTEST00000001', contactPerson1Name: 'A', contactPerson1Number: '9000000001', address: 'a', pincode: '395001', createdBy: 'loc-test', city: 'Surat' } });
    const seed = async (prefix: string, values: Array<string | null>) => {
        const location = await prisma.location.create({ data: { name: prefix } });
        const other = 'Vapi';
        const orders = [];
        for (const v of values) orders.push(await prisma.order.create({ data: { salesEntryId: entry.id, orderRemark: 'r', createdBy: 'loc-test', dispatchFrom: v === null ? null : v.split('$').join(prefix).split('%').join(other) } }));
        return { location, orders };
    };
    const cases = ['$', '$,%', ' $ ,%', '%,$', '$2', '%', '$,$', null];

    await t.test('removes the location from every matching order and deactivates it', async () => {
        const { location, orders } = await seed('LocA', cases);
        const before = new Map((await prisma.order.findMany({ where: { id: { in: orders.map(o => o.id) } } })).map(o => [o.id, o]));
        const result = await createLocationsService(prisma).deactivate(location.id);
        assert.ok(result);
        assert.equal(result.location.isActive, false);
        const after = await prisma.order.findMany({ where: { id: { in: orders.map(o => o.id) } } });
        for (const o of after) {
            const old = before.get(o.id)!;
            const candidate = (old.dispatchFrom ?? '').includes('LocA');
            assert.equal(o.dispatchFrom, candidate ? legacy(old.dispatchFrom, 'LocA') : old.dispatchFrom, `order ${o.id} from ${old.dispatchFrom}`);
            if (!candidate) assert.deepEqual(o, old, 'non-candidates untouched');
        }
        const candidates = [...before.values()].filter(o => (o.dispatchFrom ?? '').includes('LocA')).map(o => o.id).sort();
        assert.deepEqual(result.orders.map(o => o.id).sort(), candidates);
        for (const o of result.orders) { assert.ok(o.salesEntry); assert.ok(Array.isArray(o.holds)); }
    });

    await t.test('a failure part-way rolls back the location and every order', async () => {
        const { location, orders } = await seed('LocB', cases);
        const snapshot = await prisma.order.findMany({ where: { id: { in: orders.map(o => o.id) } }, orderBy: { id: 'asc' } });
        let updates = 0;
        const failing = {
            $transaction: (fn: any, options: any) => prisma.$transaction((tx: any) => fn(new Proxy(tx, { get: (target, key) => key !== 'order' ? target[key] : {
                ...target.order, findMany: target.order.findMany.bind(target.order),
                update: async (args: any) => { if (++updates === 3) throw new Error('injected failure'); return target.order.update(args); }
            } })), options)
        } as unknown as PrismaClient;
        await assert.rejects(createLocationsService(failing).deactivate(location.id), /injected failure/);
        assert.equal(updates, 3, 'two orders were updated inside the transaction before the failure');
        assert.equal((await prisma.location.findUnique({ where: { id: location.id } }))!.isActive, true);
        assert.deepEqual(await prisma.order.findMany({ where: { id: { in: orders.map(o => o.id) } }, orderBy: { id: 'asc' } }), snapshot);
    });

    await t.test('an unknown location changes nothing', async () => {
        const count = await prisma.location.count({ where: { isActive: true } });
        assert.equal(await createLocationsService(prisma).deactivate(999999), null);
        assert.equal(await prisma.location.count({ where: { isActive: true } }), count);
    });
});
