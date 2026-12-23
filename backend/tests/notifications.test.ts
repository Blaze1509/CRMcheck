import test from 'node:test';
import assert from 'node:assert/strict';
import { actorWorkspace, notifyCallAssigned } from '../src/services/notifications.service.js';

const call = { id: 7, assignedTo: 'engineer', customerName: 'Customer', phone: '9876543210', category: 'Printer' };

function fakes(recipient: { username: string } | null = { username: 'engineer' }) {
    const lookups: any[] = [], created: any[] = [], events: any[] = [];
    const prisma: any = {
        user: { findFirst: async (args: any) => { lookups.push(args); return recipient; } },
        notification: { create: async (args: any) => { created.push(args.data); return { id: 1, isRead: false, ...args.data }; } },
    };
    return { prisma, lookups, created, events, emit: (...args: any[]) => events.push(args) };
}

test('workspace filter: database users are limited to their workspace; the env-based SPECIAL_ADMIN is not', () => {
    assert.deepEqual(actorWorkspace({ workspaceId: 2 }), { workspaceId: 2 });
    assert.deepEqual(actorWorkspace({}), {});
    assert.deepEqual(actorWorkspace(undefined), {});
});

test('a new assignee gets one bell notification, looked up in the actor\'s workspace, and the saved record is emitted', async () => {
    const f = fakes();
    await notifyCallAssigned(f.prisma, f.emit, call, { id: 1, username: 'host', role: 'HOST', workspaceId: 2 }, 'old-engineer');
    assert.deepEqual(f.lookups[0].where, { username: 'engineer', workspaceId: 2 });
    assert.equal(f.created.length, 1);
    assert.equal(f.created[0].userId, 'engineer');
    assert.equal(f.created[0].type, 'CALL_ASSIGNED');
    assert.equal(f.created[0].callId, 7);
    assert.deepEqual(f.events, [['notification_created', { id: 1, isRead: false, ...f.created[0] }]]);
});

test('no notification for an unchanged, self or missing assignee, or one outside the workspace', async () => {
    const host = { id: 1, username: 'host', role: 'HOST', workspaceId: 1 };
    for (const [assignedTo, previous, recipient] of [
        [null, null, { username: 'engineer' }],
        ['engineer', 'engineer', { username: 'engineer' }],
        ['host', null, { username: 'host' }],
        ['engineer', null, null],
    ] as const) {
        const f = fakes(recipient);
        await notifyCallAssigned(f.prisma, f.emit, { ...call, assignedTo }, host, previous);
        assert.equal(f.created.length, 0, `${assignedTo}/${previous}`);
        assert.equal(f.events.length, 0);
    }
});

test('a database failure is logged and does not throw', async t => {
    const logged = t.mock.method(console, 'error', () => {});
    const f = fakes();
    f.prisma.notification.create = async () => { throw new Error('down'); };
    await notifyCallAssigned(f.prisma, f.emit, call, undefined, null);
    assert.equal(logged.mock.callCount(), 1);
    assert.equal(f.events.length, 0);
});

async function bulkDelete(kind: 'calls' | 'services', hosts: Array<{ username: string; email: string }>) {
    const { default: bcrypt } = await import('bcryptjs');
    const { createCallsController } = await import('../src/controllers/calls.controller.js');
    const { createCarryInController } = await import('../src/controllers/carryIn.controller.js');
    const hostLookups: any[] = [], notifications: any[] = [], events: any[] = [], mails: any[] = [];
    const rows = [{ id: 4 }, { id: 5 }];
    const found = async () => rows;
    const prisma: any = {
        user: {
            findUnique: async () => ({ secretPassword: bcrypt.hashSync('secret', 4), username: 'host-a', email: 'a@example.invalid' }),
            findMany: async (args: any) => { hostLookups.push(args.where); return hosts; },
        },
        call: { findMany: found, deleteMany: async () => ({ count: 2 }) },
        carryInService: { findMany: found, deleteMany: async () => ({ count: 2 }) },
        deletionHistory: { create: async () => ({}) },
        serviceDeletionHistory: { create: async () => ({}) },
        notification: { createMany: async (args: any) => { notifications.push(...args.data); return { count: args.data.length }; } },
        $transaction: async (operations: Promise<unknown>[]) => Promise.all(operations),
    };
    const dependencies: any = {
        prisma, emitToAll: (...args: any[]) => events.push(args),
        sendDeletionNotificationEmail: async (...args: any[]) => { mails.push(args); },
        sendServiceDeletionNotificationEmail: async (...args: any[]) => { mails.push(args); },
    };
    const req: any = { user: { id: 1, username: 'host-a', role: 'HOST', workspaceId: 2 },
        body: kind === 'calls' ? { callIds: [4, 5], secretPassword: 'secret' } : { serviceIds: [4, 5], secretPassword: 'secret' } };
    const state: any = {};
    const res: any = { status(code: number) { state.status = code; return res; }, json(body: any) { state.body = body; return res; } };
    const controller = kind === 'calls' ? createCallsController(dependencies) : createCarryInController(dependencies);
    await (kind === 'calls' ? (controller as any).postCallsBulkDelete : (controller as any).postCarryInServicesBulkDelete)(req, res);
    return { hostLookups, notifications, events, mails, state };
}

test('bulk deletes notify every HOST of the workspace, the deleting HOST included, by bell and email', async () => {
    const hosts = [{ username: 'host-a', email: 'a@example.invalid' }, { username: 'host-b', email: 'b@example.invalid' }];
    for (const kind of ['calls', 'services'] as const) {
        const result = await bulkDelete(kind, hosts);
        assert.equal(result.state.body?.success, true, kind);
        assert.deepEqual(result.hostLookups, [{ role: 'HOST', workspaceId: 2 }]);
        assert.deepEqual(result.notifications.map(n => n.userId), ['host-a', 'host-b']);
        assert.deepEqual(result.mails[0][0], ['a@example.invalid', 'b@example.invalid']);
        assert.equal(result.events[0][0], kind === 'calls' ? 'calls_bulk_deleted' : 'services_bulk_deleted');
    }
});

test('bulk deletes still update open screens when no HOST is found to notify', async () => {
    for (const kind of ['calls', 'services'] as const) {
        const result = await bulkDelete(kind, []);
        assert.equal(result.state.body?.success, true, kind);
        assert.equal(result.notifications.length, 0);
        assert.equal(result.mails.length, 0);
        assert.equal(result.events.length, 1, `${kind} event`);
    }
});
