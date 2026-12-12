import { customerHistory } from '../src/services/customerHistory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { verifyHostCredential, assertHostCredentialUnchanged } from '../src/utils/accountVerification.js';
import { keepAliveInterval } from '../src/utils/keepAlive.js';

test('verification rejects incorrect credentials and account changes before a protected write', async () => {
    const secretPassword = await bcrypt.hash('test-only-secret', 4);
    let row: any = { id: 1, role: 'HOST', secretPassword };
    const prisma = { user: { findUnique: async () => row } } as any;
    const verified = await verifyHostCredential(prisma, 1, 'test-only-secret');
    await assertHostCredentialUnchanged(prisma, verified);
    await assert.rejects(verifyHostCredential(prisma, 1, 'wrong-secret'), (error: any) => error.status === 401);
    row = { ...row, role: 'ADMIN' };
    await assert.rejects(assertHostCredentialUnchanged(prisma, verified), (error: any) => error.status === 409);
    await assert.rejects(verifyHostCredential(prisma, 1, 'test-only-secret'), (error: any) => error.status === 403);
    row = { ...row, role: 'HOST', secretPassword: await bcrypt.hash('another-secret', 4) };
    await assert.rejects(assertHostCredentialUnchanged(prisma, verified), (error: any) => error.status === 409);
    row = null;
    await assert.rejects(assertHostCredentialUnchanged(prisma, verified), (error: any) => error.status === 409);
});
test('keep-alive defaults remain stable and zero really disables the interval', () => {
    assert.equal(keepAliveInterval(undefined), 240000);
    assert.equal(keepAliveInterval('0'), 0);
    assert.equal(keepAliveInterval('60000'), 60000);
    for (const invalid of ['invalid', '-1', '1', '1000', '59999', '1.5']) assert.throws(() => keepAliveInterval(invalid));
});


test('customer history is bounded and retains engineer visibility with independent cursors', async () => {
    let callsQuery: any; let servicesQuery: any;
    const prisma = {
        customer: { findUnique: async () => ({ id: 3, phone: '0000000000' }) },
        call: { findMany: async (args: any) => { callsQuery = args; return [{ id: 8 }, { id: 7 }, { id: 6 }]; } },
        carryInService: { findMany: async (args: any) => { servicesQuery = args; return [{ id: 5 }]; } },
    } as any;
    const result = await customerHistory(prisma, { id: 1, username: 'engineer', role: 'ENGINEER' }, '3', { limit: '2', callCursor: '9', serviceCursor: '6' });
    assert.deepEqual(result, { calls: [{ id: 8 }, { id: 7 }], services: [{ id: 5 }], nextCallCursor: 7, nextServiceCursor: null });
    assert.equal(callsQuery.take, 3);
    assert.deepEqual(callsQuery.where.AND[1], { OR: [{ createdBy: 'engineer' }, { assignedTo: 'engineer' }] });
    assert.deepEqual(callsQuery.where.AND[2], { id: { lt: 9 } });
    assert.deepEqual(servicesQuery.where.AND[1], { id: { lt: 6 } });
    assert.deepEqual(callsQuery.where.AND[0], { OR: [{ customerId: 3 }, { customerId: null, phone: '0000000000' }] });
});
test('history rejects malformed paging and caps a valid oversized page', async () => {
    const user = { id: 1, username: 'host', role: 'HOST' };
    const noQueries = { customer: { findUnique: async () => { throw new Error('Must validate before querying'); } } } as any;
    for (const query of [{ limit: '0' }, { limit: ['50'] }, { callCursor: '-1' }, { serviceCursor: '1.5' }]) {
        await assert.rejects(customerHistory(noQueries, user, '3', query), (error: any) => error.status === 400);
    }
    let take = 0;
    const prisma = { customer: { findUnique: async () => ({ id: 3, phone: '0' }) }, call: { findMany: async (args: any) => { take = args.take; return []; } }, carryInService: { findMany: async () => [] } } as any;
    await customerHistory(prisma, user, '3', { limit: '500' });
    assert.equal(take, 101);
    prisma.customer.findUnique = async () => null;
    await assert.rejects(customerHistory(prisma, user, '3', {}), (error: any) => error.status === 404);
});

test('history can skip an exhausted stream without querying it again', async () => {
    let serviceReads = 0;
    const prisma = {
        customer: { findUnique: async () => ({ id: 3, phone: '0' }) },
        call: { findMany: async () => { throw new Error('Exhausted calls must not be reloaded'); } },
        carryInService: { findMany: async () => { serviceReads++; return []; } },
    } as any;
    const result = await customerHistory(prisma, { id: 1, username: 'host', role: 'HOST' }, '3', { includeCalls: 'false', serviceCursor: '2' });
    assert.deepEqual(result, { calls: [], services: [], nextCallCursor: null, nextServiceCursor: null });
    assert.equal(serviceReads, 1);
});
