import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createCallsController } from '../src/controllers/calls.controller.js';
import { createOrdersController } from '../src/controllers/orders.controller.js';
import { createReferenceController } from '../src/controllers/reference.controller.js';
import { createEventPublisher } from '../src/sockets/publisher.js';
import { createApplication } from '../src/app.js';
import { socketOptions } from '../src/config/cors.js';

const host = { id: 1, username: 'host', role: 'HOST', workspaceId: 1 };
const response = () => {
    const res: any = { statusCode: 200, status(code: number) { res.statusCode = code; return res; }, json(body: any) { res.body = body; return res; } };
    return res;
};

function callFixture(call: any) {
    const updates: any[] = [], events: string[] = [];
    const prisma: any = {
        call: { findUnique: async () => call, update: async ({ data }: any) => { updates.push(data); return { ...call, ...data }; } },
        user: { findFirst: async () => null, findMany: async () => [] }, notification: { create: async () => ({}), createMany: async () => ({}) },
    };
    return { updates, events, controller: createCallsController({ prisma, emitToAll: (event: string) => events.push(event) } as any) };
}

test('a completed call can be neither completed again nor marked visited', async () => {
    const f = callFixture({ id: 5, status: 'COMPLETED', assignedTo: 'eng', completedBy: 'eng', dcRequired: true, dcStatus: 'COMPLETED' });
    for (const [name, body] of [['postCallsIdComplete', {}], ['postCallsIdVisited', { visitedRemark: 'again' }]] as const) {
        const res = response();
        await f.controller[name]({ params: { id: '5' }, body, user: host } as any, res);
        assert.equal(res.statusCode, 400, name);
        assert.deepEqual(res.body, { error: 'Call is already completed' });
    }
    assert.deepEqual(f.updates, []); assert.deepEqual(f.events, []);
});

test('editing a call keeps VISITED, records a changed assignee and cannot complete it', async () => {
    const f = callFixture({ id: 5, status: 'VISITED', assignedTo: 'eng', assignedBy: 'admin' });
    const body = { customerName: 'c', phone: '1', problem: 'p', category: 'k' };
    const edit = async (extra: object) => { const res = response(); await f.controller.putCallsId({ params: { id: '5' }, body: { ...body, ...extra }, user: host } as any, res); return res; };
    assert.equal((await edit({ status: 'COMPLETED' })).statusCode, 400);
    assert.equal(f.updates.length, 0);
    await edit({ assignedTo: 'eng' });
    assert.equal(f.updates[0].status, 'VISITED');
    assert.equal('assignedAt' in f.updates[0], false, 'same assignee keeps its assignment record');
    await edit({ assignedTo: 'other' });
    assert.equal(f.updates[1].assignedBy, 'host'); assert.ok(f.updates[1].assignedAt instanceof Date);
});

test('dispatch locations longer than the column are refused before any query', async () => {
    const controller = createOrdersController({ prisma: new Proxy({}, { get() { throw new Error('queried'); } }) as any, emitToAll: () => {} } as any);
    const long = 'x'.repeat(51);
    for (const [name, body] of [['postOrders', { salesEntryId: 1, orderRemark: 'r', brandName: 'b', dispatchFrom: long }], ['putOrdersId', { dispatchFrom: long }]] as const) {
        const res = response();
        await controller[name]({ params: { id: '1' }, body, user: host } as any, res);
        assert.equal(res.statusCode, 400, name); assert.match(res.body.error, /50 characters/);
    }
});

test('adding a deleted service category brings it back', async () => {
    const events: any[] = [];
    const prisma: any = { serviceCategory: { findUnique: async () => ({ id: 3, name: 'Printer', isActive: false }), update: async ({ where, data }: any) => ({ id: where.id, name: 'Printer', ...data }) } };
    const res = response();
    await createReferenceController({ prisma, emitToAll: (...args: any[]) => events.push(args), capitalize: (s: string) => s } as any).postServiceCategories({ body: { name: ' Printer ' } } as any, res);
    assert.equal(res.statusCode, 201);
    assert.deepEqual(events, [['service_category_created', { id: 3, name: 'Printer', isActive: true }]]);
});

test('custom-role sockets receive their own notifications and nothing else', () => {
    const received: string[] = [];
    const socket = { data: { user: { id: 9, username: 'clerk', role: 'custom:x', workspaceId: 1 } }, emit: (event: string) => received.push(event) };
    const { emitToAll } = createEventPublisher({ sockets: { sockets: new Map([['a', socket]]) } } as any);
    emitToAll('notification_created', { userId: 'clerk' });
    emitToAll('notification_created', { userId: 'someone-else' });
    emitToAll('order_updated', { id: 1 }); emitToAll('call_updated', { id: 1 }); emitToAll('category_created', { id: 1 });
    assert.deepEqual(received, ['notification_created']);
});

test('Socket.IO accepts the configured frontend origin', t => {
    const previous = process.env.FRONTEND_ORIGIN;
    process.env.FRONTEND_ORIGIN = 'https://crm.fixture.invalid';
    t.after(() => { if (previous === undefined) delete process.env.FRONTEND_ORIGIN; else process.env.FRONTEND_ORIGIN = previous; });
    assert.ok(((socketOptions().cors as any).origin as string[]).includes('https://crm.fixture.invalid'));
});

test('a database failure outside a try block answers 500 instead of an unhandled rejection', async t => {
    t.mock.method(console, 'error', () => {});
    const unhandled: unknown[] = []; const listener = (reason: unknown) => { unhandled.push(reason); };
    process.on('unhandledRejection', listener); t.after(() => process.off('unhandledRejection', listener));
    const runtime = createApplication({ prisma: {} as any, jwtSecret: 'fixture-secret', emailTransporter: {} as any });
    t.after(() => new Promise<void>(resolve => { runtime.jobs.stop(); runtime.io.close(() => resolve()); }));
    // Reuse the registered handler for POST /orders with an authenticated request and a failing brand lookup.
    const layer = (runtime.app as any)._router.stack.find((l: any) => l.route?.path === '/orders' && l.route.methods.post);
    const failing = express(); failing.use(express.json());
    failing.use((req: any, _res, next) => { req.user = host; next(); });
    failing.post('/orders', layer.route.stack.at(-1).handle);
    failing.use((_error: any, _req: any, res: any, _next: any) => { res.status(500).json({ error: 'failed' }); });
    const server = failing.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    t.after(() => { server.close(); });
    const result = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ salesEntryId: 1, orderRemark: 'r', brandName: 'b', dispatchFrom: 'd' }), signal: AbortSignal.timeout(5000) });
    assert.equal(result.status, 500); assert.deepEqual(unhandled, []);
});
