import test from 'node:test';
import assert from 'node:assert/strict';
import { serializable } from '../src/utils/transaction.js';
import { createCallWithCustomer, createServiceWithCustomer } from '../src/services/interactions.js';
import { getLockoutDurationSeconds, recordFailedAttempt } from '../src/utils/progressiveLimiter.js';
test('serialization conflicts retry the entire operation with a strict limit', async () => {
    let attempts = 0;
    const prisma = { $transaction: async (operation: any, options: any) => {
        assert.equal(options.isolationLevel, 'Serializable');
        if (++attempts < 3) throw { code: 'P2034' };
        return operation({ value: 42 });
    } } as any;
    assert.equal(await serializable(prisma, async (tx: any) => tx.value), 42);
    assert.equal(attempts, 3);
    attempts = 0;
    prisma.$transaction = async () => { attempts++; throw { code: 'P2034' }; };
    await assert.rejects(serializable(prisma, async () => 0));
    assert.equal(attempts, 3);
});
test('other errors propagate without replaying writes', async () => {
    let attempts = 0;
    const error = new Error('constraint failed');
    const prisma = { $transaction: async () => { attempts++; throw error; } } as any;
    await assert.rejects(serializable(prisma, async () => 0), e => e === error);
    assert.equal(attempts, 1);
});
test('customer, interaction and counters share one transaction client', async () => {
    const operations: string[] = [];
    const tx = {
        customer: {
            upsert: async (args: any) => { assert.deepEqual(args.update, { phone: '123' }); operations.push('customer'); return { id: 9 }; },
            update: async (args: any) => { assert.equal(args.where.id, 9); assert.equal(args.data.totalInteractions.increment, 1); operations.push('counter'); }
        },
        call: { create: async (args: any) => { assert.equal(args.data.customerId, 9); operations.push('call'); return { id: 11 }; } },
        carryInService: { create: async (args: any) => { assert.equal(args.data.customerId, 9); operations.push('service'); return { id: 12 }; } }
    };
    const prisma = { $transaction: async (operation: any) => operation(tx) } as any;
    assert.deepEqual(await createCallWithCustomer(prisma, { customerName: 'Test', phone: '123', problem: 'Test', category: 'Test', status: 'PENDING', createdBy: 'Test' }), { id: 11 });
    assert.deepEqual(await createServiceWithCustomer(prisma, { customerName: 'Test', phone: '123', category: 'Test', createdBy: 'Test' }), { id: 12 });
    assert.deepEqual(operations, ['customer', 'call', 'counter', 'customer', 'service', 'counter']);
});
test('an active lock is returned without extending it or adding another failure', async () => {
    const lockedUntil = new Date(Date.now() + 120000);
    const prisma = { $transaction: async (operation: any) => operation({ authAttempt: {
        findUnique: async () => ({ failedAttempts: 6, lockedUntil }),
        upsert: async () => { throw new Error('Must not change an active lock'); }
    } }) } as any;
    const result = await recordFailedAttempt(prisma, 'login', 'Test', { headers: { 'x-device-id': 'test-device' } } as any);
    assert.equal(result.isLocked, true);
    assert.equal(result.lockedUntil, lockedUntil);
    assert.equal(result.retryAfterSeconds! <= 120, true);
    assert.equal(getLockoutDurationSeconds(4), 0);
    assert.equal(getLockoutDurationSeconds(5), 60);
    assert.equal(getLockoutDurationSeconds(14), 10800);
});
test('customer writes retry only safely replayable failures, a bounded number of times', async () => {
    const { customerWriteTransaction, isRetryableTransactionError } = await import('../src/repositories/transaction.js');
    assert.equal(isRetryableTransactionError({ code: 'P2034' }), true);
    assert.equal(isRetryableTransactionError({ code: 'P2002', meta: { target: ['phone'] } }), true);
    assert.equal(isRetryableTransactionError({ code: 'P2002', meta: { target: 'Customer_phone_key' } }), true);
    assert.equal(isRetryableTransactionError({ code: 'P2002', meta: { target: ['gstNo'] } }), false);
    assert.equal(isRetryableTransactionError({ message: 'deadlock detected' }), true);
    assert.equal(isRetryableTransactionError(new Error('constraint failed')), false);
    let attempts = 0;
    const prisma = { $transaction: async (operation: any, options: any) => {
        assert.equal(options.isolationLevel, 'ReadCommitted');
        if (++attempts < 4) throw { code: attempts % 2 ? 'P2034' : 'P2002', meta: { target: ['phone'] } };
        return operation({ value: 7 });
    } } as any;
    assert.equal(await customerWriteTransaction(prisma, async (tx: any) => tx.value), 7);
    assert.equal(attempts, 4);
    attempts = 0;
    prisma.$transaction = async () => { attempts++; throw { code: 'P2034' }; };
    await assert.rejects(customerWriteTransaction(prisma, async () => 0), (e: any) => e.code === 'P2034');
    assert.equal(attempts, 5);
    attempts = 0;
    const other = new Error('validation');
    prisma.$transaction = async () => { attempts++; throw other; };
    await assert.rejects(customerWriteTransaction(prisma, async () => 0), e => e === other);
    assert.equal(attempts, 1);
});
