import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentQueryError, runAgentQuery, visiblePages } from '../src/services/metaAgent.js';

function fakePrisma(rows: Record<string, any[]> = {}) {
    const calls: Array<[string, string, any]> = [];
    const model = (name: string) => new Proxy({}, { get: (_target, method: string) => async (args: any) => {
        calls.push([name, method, args]);
        if (method === 'count') return (rows[name] ?? []).length;
        if (method === 'groupBy') return [{ status: 'PENDING', _count: { _all: 2 } }, { status: 'COMPLETED', _count: { _all: 3 } }];
        if (method === 'findMany') return rows[name] ?? [];
        return (rows[name] ?? [])[0] ?? null;
    } });
    const prisma: any = new Proxy({}, { get: (_target, name: string) => model(name) });
    return { prisma, calls };
}

const engineer = { id: 3, username: 'eng', role: 'ENGINEER', workspaceId: 1 };
const host = { id: 1, username: 'boss', role: 'HOST', workspaceId: 1 };

const rejects = async (promise: Promise<unknown>, status: number) => {
    await assert.rejects(promise, (error: unknown) => error instanceof AgentQueryError && error.status === status);
};

test('page access follows the website: built-in roles by page, custom roles by View permission', () => {
    assert.deepEqual(visiblePages('ENGINEER'), ['Dashboard', 'Carry-in service', 'Profile']);
    assert.ok(visiblePages('HOST').includes('Configuration'));
    assert.deepEqual(visiblePages('SALES_EXECUTIVE'), ['Orders', 'Sales dashboard', 'Profile']);
    assert.deepEqual(visiblePages('custom:x', { Orders: ['View'], Customers: ['Edit'], Configuration: ['View'] }), ['Profile', 'Orders']);
});

test('engineers only see their own calls, cannot read DC data, and can open the workshop but not orders or sales', async () => {
    const { prisma, calls } = fakePrisma({ call: [{ id: 9, problem: 'x'.repeat(300) }] });
    const result: any = await runAgentQuery(prisma, engineer, {}, 'searchCalls', { status: 'open', limit: 3 });
    const [, , args] = calls.find(([name, method]) => name === 'call' && method === 'findMany')!;
    assert.deepEqual(args.where.AND[0], { OR: [{ createdBy: 'eng' }, { assignedTo: 'eng' }] });
    assert.deepEqual(args.where.AND[1], { status: { not: 'COMPLETED' } });
    assert.equal(args.take, 3);
    assert.ok(result.calls[0].problem.length <= 120);
    await rejects(runAgentQuery(prisma, engineer, {}, 'searchCalls', { dcStatus: 'PENDING' }), 403);
    await rejects(runAgentQuery(prisma, engineer, {}, 'searchOrders', {}), 403);
    await rejects(runAgentQuery(prisma, engineer, {}, 'searchFirms', {}), 403);
    await runAgentQuery(prisma, engineer, {}, 'summarizeServices', {});
    const detail: any = await runAgentQuery(prisma, engineer, {}, 'callDetails', { callId: 9 });
    assert.equal(detail.dcRemark, undefined);
    const [, , detailArgs] = calls.find(([name, method]) => name === 'call' && method === 'findFirst')!;
    assert.deepEqual(detailArgs.where.AND, [{ OR: [{ createdBy: 'eng' }, { assignedTo: 'eng' }] }, { id: 9 }]);
    assert.equal(detailArgs.select.dcRemark, undefined);
});

test('missing records are 404, and every argument is validated before any query', async () => {
    const { prisma, calls } = fakePrisma();
    await rejects(runAgentQuery(prisma, host, {}, 'callDetails', { callId: 404 }), 404);
    calls.length = 0;
    for (const [operation, args] of [
        ['searchCalls', { limit: 50 }], ['searchCalls', { status: 'DROP TABLE' }], ['callDetails', { callId: '1' }],
        ['searchCalls', { createdFrom: '23/12/2026' }], ['searchCalls', { search: 'x'.repeat(101) }], ['searchOrders', []],
    ] as const) {
        await rejects(runAgentQuery(prisma, host, {}, operation as any, args), 400);
    }
    assert.deepEqual(calls, []);
});

test('orders keep the website scope: personal roles see their own orders, brand access its brand', async () => {
    const { prisma, calls } = fakePrisma();
    await runAgentQuery(prisma, { id: 7, username: 'rep', role: 'SALES_EXECUTIVE', workspaceId: 1 }, {}, 'searchOrders', {});
    assert.deepEqual(calls[0]![2].where.AND[0], { createdById: 7, createdBy: 'rep' });
    calls.length = 0;
    await runAgentQuery(prisma, { id: 8, username: 'brand', role: 'COMPANY_BASED_ACCESS', brandName: 'Acme', workspaceId: 1 }, {}, 'summarizeOrders', {});
    assert.deepEqual(calls[0]![2].where.AND[0], { brandName: 'Acme' });
});

test('dates are India calendar days; sales log remarks across firms need the full-log role; coordinates never leave', async () => {
    const log = { id: 1, logType: 'VISIT', callType: null, remark: 'met owner', loggedBy: 'rep', loggedAt: new Date(), latitude: 22.3, salesEntry: { id: 4, firmName: 'Firm' } };
    const { prisma, calls } = fakePrisma({ salesLog: [log] });
    const rep = { id: 7, username: 'rep', role: 'SALES_EXECUTIVE', workspaceId: 1 };
    const result: any = await runAgentQuery(prisma, rep, {}, 'salesLogs', { loggedBy: 'me', from: '2026-12-23', to: '2026-12-23' });
    assert.deepEqual(calls[0]![2].where.AND[0], { loggedBy: 'rep' });
    assert.equal(calls[0]![2].where.AND[1].loggedAt.gte.toISOString(), '2026-12-22T18:30:00.000Z');
    assert.equal(result.logs[0].remark, undefined);
    assert.equal(result.logs[0].latitude, undefined);
    assert.equal(result.logs[0].withLocation, true);
    const forFirm: any = await runAgentQuery(prisma, rep, {}, 'salesLogs', { firmId: 4 });
    assert.equal(forFirm.logs[0].remark, 'met owner');
    const admin: any = await runAgentQuery(prisma, { ...rep, role: 'SALES_ADMIN' }, {}, 'salesLogs', {});
    assert.equal(admin.logs[0].remark, 'met owner');
});

test('summaries count by status within the same scope', async () => {
    const { prisma, calls } = fakePrisma();
    const summary: any = await runAgentQuery(prisma, host, {}, 'summarizeCalls', { assignedTo: 'me' });
    assert.deepEqual(summary.byStatus, { PENDING: 2, COMPLETED: 3 });
    assert.equal(summary.open, 2);
    assert.equal(summary.dcPending, 0);
    assert.deepEqual(calls[0]![2].where.AND, [{}, { assignedTo: 'boss' }]);
});
