import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrdersService } from '../src/services/orders.service.js';
import { createUsersService } from '../src/services/users.service.js';
import { createBrandsService } from '../src/services/brands.service.js';
import { createBackgroundJobs } from '../src/jobs/index.js';
import { HttpError } from '../src/utils/httpError.js';
import { createCallsService } from '../src/services/calls.service.js';
import { createCarryInService } from '../src/services/carryIn.service.js';

const actor = { id: 7, username: 'fixture-accountant', role: 'ACCOUNTANT' };

function orderStore(status: string) {
    let order: any = { id: 1, status, createdById: 7 };
    let holds: any[] = [];
    let updates = 0;
    const tx: any = {
        order: {
            findUnique: async () => ({ ...order }),
            update: async (args: any) => { updates++; order = { ...order, ...args.data }; return { ...order }; },
        },
        orderHold: { create: async (args: any) => { holds.push(args.data); return args.data; } },
        brand: { findFirst: async () => null },
    };
    const prisma: any = { $transaction: async (operation: any, options: any) => {
        assert.equal(options.isolationLevel, 'Serializable');
        const before = { ...order }, beforeHolds = [...holds];
        try { return await operation(tx); }
        catch (error) { order = before; holds = beforeHolds; throw error; }
    } };
    return { service: createOrdersService(prisma), state: () => ({ order, holds, updates }) };
}

test('order transitions preserve every existing source-state guard and actor attribution', async () => {
    const states = ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'];
    for (const status of states) {
        for (const action of ['hold', 'bill', 'complete', 'cancel']) {
            const f = orderStore(status);
            const expected = action === 'hold' ? !['COMPLETED', 'CANCELLED'].includes(status)
                : action === 'bill' ? !['BILLED', 'COMPLETED', 'CANCELLED'].includes(status)
                : action === 'complete' ? status === 'BILLED' : !['COMPLETED', 'CANCELLED'].includes(status);
            const operation = () => action === 'hold' ? f.service.holdOrder(1, ' remark ', actor)
                : action === 'bill' ? f.service.billOrder(1, ' remark ', actor)
                : action === 'complete' ? f.service.completeOrder(1, ' remark ', actor)
                : f.service.cancelOrder(1, actor);
            if (!expected) {
                await assert.rejects(operation(), (error: any) => error instanceof HttpError && error.status === 400, status + ' ' + action);
                assert.equal(f.state().order.status, status); assert.equal(f.state().updates, 0);
            } else {
                const result = await operation();
                assert.equal(result.status, ({ hold: 'ON_HOLD', bill: 'BILLED', complete: 'COMPLETED', cancel: 'CANCELLED' } as any)[action]);
                if (action === 'hold') assert.deepEqual(f.state().holds[0], { orderId: 1, remark: 'remark', heldBy: actor.username, heldById: actor.id });
                if (action === 'bill') assert.equal(result.billedBy, actor.username);
                if (action === 'complete') assert.equal(result.completedBy, actor.username);
                if (action === 'cancel') assert.equal(result.cancelledBy, actor.username);
            }
        }
    }
});

test('personal/company cancellation restrictions and invalid-brand edits do not mutate orders', async () => {
    const f = orderStore('PENDING');
    await assert.rejects(f.service.cancelOrder(1, { id: 8, username: 'other', role: 'SALES_EXECUTIVE' }), (e: any) => e.status === 403);
    await assert.rejects(f.service.cancelOrder(1, { id: 7, username: 'company', role: 'COMPANY_BASED_ACCESS', brandName: 'Fixture' }), (e: any) => e.status === 403);
    await assert.rejects(f.service.updateOrder(1, { brandName: 'missing' }), (e: any) => e.status === 400);
    assert.equal(f.state().updates, 0);
});

test('user deletion preserves audit protection and transaction ordering', async () => {
    const calls: string[] = [];
    const tx: any = {
        user: { findUnique: async () => ({ id: 1, username: 'fixture' }), delete: async () => { calls.push('delete'); } },
        call: { findMany: async () => [], updateMany: async () => { calls.push('unassign'); } },
        deletionHistory: { count: async () => 1 }, serviceDeletionHistory: { count: async () => 0 },
    };
    const service = createUsersService({ $transaction: async (operation: any) => operation(tx) } as any);
    await assert.rejects(service.deleteUser(1), (e: any) => e.status === 409);
    assert.deepEqual(calls, ['unassign'], 'user deletion must not be attempted after audit denial; real DB rollback remains an integration gate');
});

test('product replacement and merge preserve atomic callback ordering, skip semantics and missing-brand outcome', async () => {
    const operations: any[] = [];
    let exists = true;
    const tx = {
        brand: { findFirst: async () => exists ? { id: 1 } : null },
        brandProduct: {
            deleteMany: async () => { operations.push('delete'); },
            createMany: async (args: any) => { operations.push(args); return { count: 1 }; },
        },
    };
    const service = createBrandsService({ $transaction: async (operation: any) => operation(tx) } as any);
    const data = [{ brandName: 'Fixture', code: 'A', configuration: 'Fixture configuration' }];
    assert.equal(await service.importProducts('Fixture', 'replace', data), 1);
    assert.deepEqual(operations, ['delete', { data, skipDuplicates: false }]);
    operations.length = 0;
    assert.equal(await service.importProducts('Fixture', 'merge', data), 1);
    assert.deepEqual(operations, [{ data, skipDuplicates: true }]);
    operations.length = 0; exists = false;
    assert.equal(await service.importProducts('Fixture', 'replace', data), null);
    assert.deepEqual(operations, []);
});

test('background timers start explicitly, preserve expiry/cache rules and stop without scheduling duplicates', async t => {
    const intervals: Array<{ callback: () => void; delay: number }> = [];
    const cleared: any[] = [];
    t.mock.method(globalThis, 'setInterval', ((callback: () => void, delay: number) => { const handle = { callback, delay }; intervals.push(handle); return handle; }) as any);
    t.mock.method(globalThis, 'clearInterval', ((handle: any) => { cleared.push(handle); }) as any);
    const now = Date.now();
    const otp = new Map([
        ['expired', { email: 'fixture@example.invalid', otp: '000000', used: false, expiresAt: now - 1 }],
        ['valid', { email: 'fixture@example.invalid', otp: '000000', used: false, expiresAt: now + 60000 }],
    ]);
    const used = new Set(Array.from({ length: 1001 }, (_, i) => String(i)));
    const jobs = createBackgroundJobs({} as any, otp, used);
    assert.equal(intervals.length, 0);
    jobs.start(); jobs.start(); assert.equal(intervals.length, 4);
    assert.deepEqual(intervals.map(i => i.delay), [60000, 3600000, 3600000, 600000]);
    jobs.cleanExpiredOTPs(); jobs.cleanExpiredUsedTokens();
    assert.equal(otp.has('expired'), false); assert.equal(otp.has('valid'), true); assert.equal(used.size, 0);
    jobs.stop(); jobs.stop(); assert.equal(cleared.length, 4);
});

test('bulk-deletion services retain selected IDs, audit actor/count and array-transaction ordering', async () => {
    for (const kind of ['calls', 'services']) {
        const operations: any[] = [];
        const prisma: any = {
            call: { deleteMany: async (args: any) => { operations.push(['calls', args]); return { count: 2 }; } },
            carryInService: { deleteMany: async (args: any) => { operations.push(['services', args]); return { count: 2 }; } },
            deletionHistory: { create: async (args: any) => { operations.push(['audit', args]); return args; } },
            serviceDeletionHistory: { create: async (args: any) => { operations.push(['audit', args]); return args; } },
            $transaction: async (items: any[]) => { operations.push(['transaction', items.length]); return Promise.all(items); },
        };
        const rows = [{ id: 2 }, { id: 4 }];
        if (kind === 'calls') await createCallsService(prisma).deleteCompletedCalls(rows, actor);
        else await createCarryInService(prisma).deleteDeliveredServices(rows, actor);
        assert.deepEqual(operations[0], [kind, { where: { id: { in: [2, 4] } } }]);
        assert.deepEqual(operations[1], ['audit', { data: { deletedBy: actor.id, deletedByName: actor.username, [kind === 'calls' ? 'callCount' : 'serviceCount']: 2 } }]);
        assert.deepEqual(operations[2], ['transaction', 2]);
    }
});
