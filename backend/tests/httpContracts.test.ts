import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createApplication } from '../src/app.js';
import { credentialStamp } from '../src/utils/sessionAuth.js';
import { createEventPublisher } from '../src/sockets/publisher.js';
import { readFileSync } from 'node:fs';

const secret = 'http-contract-only-signing-key-32-characters';
const before: any[] = JSON.parse(readFileSync(new URL('../../docs/mvc-migration/before-route-contracts.json', import.meta.url), 'utf8'));

async function fixture(t: TestContext) {
    const password = await bcrypt.hash('fixture-only-password', 4);
    let account: any = { id: 1, username: 'fixture-user', role: 'ENGINEER', brandName: null, password, email: 'fixture@example.invalid', phone: '0000000000', createdAt: new Date('2026-01-01T00:00:00Z') };
    const queries: any[] = [];
    let unavailable = false;
    const prisma: any = {
        user: { findUnique: async (args: any) => {
            queries.push(['user.findUnique', args]);
            if (unavailable) throw { code: 'P1001' };
            if (!account || (args.where.id !== undefined && args.where.id !== account.id) || (args.where.username !== undefined && args.where.username !== account.username)) return null;
            if (!args.select) return { ...account };
            return Object.fromEntries(Object.keys(args.select).filter(k => args.select[k]).map(k => [k, account[k]]));
        } },
        authAttempt: {
            findUnique: async () => null,
            deleteMany: async () => ({ count: 0 }),
        },
        publicAccessToken: {
            findFirst: async (args: any) => args.where.token === 'fixture-public-token' ? { id: 1, used: false, expiresAt: new Date(Date.now() + 60000) } : null,
        },
        city: { findMany: async () => [{ id: 1, name: 'Fixture City' }] },
        $queryRaw: async () => [],
    };
    const runtime = createApplication({ prisma, jwtSecret: secret, emailTransporter: {} as any });
    await new Promise<void>(resolve => runtime.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (runtime.httpServer.address() as AddressInfo).port;
    t.after(async () => {
        runtime.jobs.stop();
        runtime.httpServer.closeAllConnections();
        await new Promise<void>(resolve => runtime.io.close(() => resolve()));
    });
    const token = (expiresIn = 60) => jwt.sign({ id: account.id, username: account.username, role: account.role, ...(account.brandName ? { brandName: account.brandName } : {}), credentialStamp: credentialStamp(account.password, secret) }, secret, { expiresIn });
    return { runtime, prisma, queries, token, base: `http://127.0.0.1:${port}`, port, setAccount: (value: any) => { account = value; }, getAccount: () => ({ ...account }), failAuth: (value: boolean) => { unavailable = value; } };
}

test('every session-protected API rejects missing and malformed authentication through the HTTP pipeline', async t => {
    const f = await fixture(t);
    for (const route of before.filter(r => r.middleware.includes('authMiddleware'))) {
        const url = f.base + route.path.replace(/:[^/]+/g, '1');
        const response = await fetch(url, { method: route.method.toUpperCase() });
        assert.equal(response.status, 401, route.id);
        assert.deepEqual(await response.json(), { error: 'Missing or invalid Authorization header' }, route.id);
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
    }
    const response = await fetch(f.base + '/auth/me', { headers: { Authorization: 'Bearer invalid' } });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Invalid token' });
    assert.equal(f.queries.length, 0, 'bad headers/JWTs must not read account data');
});

test('every explicit role middleware rejects an authenticated engineer before business handlers run', async t => {
    const f = await fixture(t);
    const token = f.token();
    for (const route of before.filter(r => r.middleware.some((m: string) => m.startsWith('requireRole(')))) {
        const response = await fetch(f.base + route.path.replace(/:[^/]+/g, '1'), {
            method: route.method.toUpperCase(), headers: { Authorization: 'Bearer ' + token },
        });
        assert.equal(response.status, 403, route.id);
        assert.deepEqual(await response.json(), { error: 'Insufficient permissions' }, route.id);
    }
    assert.ok(f.queries.length > 0);
    assert.ok(f.queries.every(([name]) => name === 'user.findUnique'));
});

test('configuration history retains old entries and records the exact winning revision', async t => {
    const f = await fixture(t);
    const path = f.base + '/configuration';
    assert.equal((await fetch(path, { headers: { Authorization: 'Bearer ' + f.token() } })).status, 403);
    f.setAccount({ ...f.getAccount(), role: 'HOST', workspaceId: 1 });
    const headers = { Authorization: 'Bearer ' + f.token(), 'Content-Type': 'application/json' };
    const dispatcher = 'custom:3e0960af-2673-43c3-831e-478bcfa12484';
    const auditor = 'custom:48931542-ac94-4eb2-8110-3eda82590486';
    const legacy = { actor: 'fixture-user', at: '2026-01-01T08:00:00.000Z', revision: 4 };
    let state = {
        revision: 4,
        settings: { name: 'Previous name', logo: 'previous-logo', roles: [{ id: dispatcher, name: 'Dispatcher', permissions: { Orders: ['View', 'Edit'] } }, { id: auditor, name: 'Auditor', permissions: { Orders: ['View'] } }] },
        history: [legacy],
    };
    f.prisma.$queryRaw = async (sql: TemplateStringsArray, userId: number, revision?: number) => {
        assert.equal(userId, 1);
        if (sql.join(' ').includes('SELECT id, settings')) {
            return revision === state.revision ? [{ id: 1, settings: state.settings }] : [];
        }
        return [state];
    };
    f.prisma.$executeRaw = async (_sql: TemplateStringsArray, settings: string, actor: string, actorId: number, changes: string, workspaceId: number, revision: number, memberId: number) => {
        assert.equal(workspaceId, 1);
        assert.equal(memberId, actorId);
        if (state.revision !== revision) return 0;
        const entry = { actor, actorId, at: '2026-01-01T09:00:00.000Z', revision: revision + 1, changes: JSON.parse(changes) };
        state = { revision: entry.revision, settings: JSON.parse(settings), history: [...state.history, entry] };
        return 1;
    };
    const save = (revision: number, settings: object) => fetch(path, { method: 'PUT', headers, body: JSON.stringify({ revision, settings }) });
    const settings = { name: 'New name', logo: '', roles: [{ id: dispatcher, name: 'Coordinator', permissions: { Orders: ['View', 'Export'] } }] };
    const concurrent = await Promise.all([save(4, settings), save(4, settings)]);
    assert.deepEqual(concurrent.map(response => response.status).sort(), [204, 409]);

    const response = await fetch(path, { headers });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const saved = await response.json() as typeof state;
    assert.equal(saved.revision, 5);
    assert.deepEqual(saved.history[0], legacy);
    assert.deepEqual(saved.history[1], {
        actor: 'fixture-user', actorId: 1, at: '2026-01-01T09:00:00.000Z', revision: 5,
        changes: {
            name: { before: 'Previous name', after: 'New name' }, logo: 'removed', roles: [
                { id: dispatcher, beforeName: 'Dispatcher', afterName: 'Coordinator', permissions: [{ page: 'Orders', before: ['Edit', 'View'], after: ['Export', 'View'], granted: ['Export'], revoked: ['Edit'] }] },
                { id: auditor, beforeName: 'Auditor', afterName: null, permissions: [{ page: 'Orders', before: ['View'], after: [], granted: [], revoked: ['View'] }] },
            ],
        },
    });
    assert.equal((await save(5, { ...settings, roles: [{ ...settings.roles[0], permissions: { Orders: ['Export', 'View', 'View'] } }] })).status, 204);
    assert.deepEqual(state.history[2], {
        actor: 'fixture-user', actorId: 1, at: '2026-01-01T09:00:00.000Z', revision: 6,
        changes: { name: null, logo: null, roles: [] },
    });
});

test('login/profile, live account invalidation and transient auth failure retain wire contracts', async t => {
    t.mock.method(console, 'error', () => {});
    const f = await fixture(t);
    const login = await fetch(f.base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'fixture-user', password: 'fixture-only-password' }) });
    assert.equal(login.status, 200);
    const signed: any = await login.json();
    assert.equal(signed.user.username, 'fixture-user');
    assert.equal('password' in signed.user, false);
    const authorization = { Authorization: 'Bearer ' + signed.token };
    const reads = f.queries.length;
    const me = await fetch(f.base + '/auth/me', { headers: authorization });
    assert.equal(me.status, 200);
    assert.equal(f.queries.length - reads, 1, 'profile reuses validated account lookup');
    const profile: any = await me.json();
    assert.equal(profile.email, 'fixture@example.invalid');
    assert.equal('password' in profile, false);
    const account = f.getAccount();
    f.setAccount({ ...account, role: 'ADMIN' });
    assert.equal((await fetch(f.base + '/auth/me', { headers: authorization })).status, 401);
    f.setAccount(account);
    f.failAuth(true);
    const unavailable = await fetch(f.base + '/auth/me', { headers: authorization });
    assert.equal(unavailable.status, 503);
    assert.equal(unavailable.headers.get('retry-after'), '3');
    assert.deepEqual(await unavailable.json(), { error: 'Authentication is temporarily unavailable', code: 'AUTH_SERVICE_UNAVAILABLE', retryable: true });
    f.failAuth(false);
    f.setAccount(null);
    assert.equal((await fetch(f.base + '/auth/me', { headers: authorization })).status, 401);
});

test('liveness, HEAD, CORS/preflight, public token guards, JSON failures and not-found responses remain stable', async t => {
    t.mock.method(console, 'error', () => {});
    const f = await fixture(t);
    const live = await fetch(f.base + '/live');
    assert.equal(live.status, 200); assert.deepEqual(await live.json(), { status: 'ok' });
    const head = await fetch(f.base + '/live', { method: 'HEAD' });
    assert.equal(head.status, 200); assert.equal(await head.text(), '');
    const preflight = await fetch(f.base + '/calls', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' } });
    assert.equal(preflight.status, 200);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    const missing = await fetch(f.base + '/no-such-route');
    assert.equal(missing.status, 404); assert.deepEqual(await missing.json(), { error: 'Route not found' });
    const publicMissing = await fetch(f.base + '/api/public/cities');
    assert.equal(publicMissing.status, 401); assert.deepEqual(await publicMissing.json(), { error: 'Access token required' });
    const publicInvalid = await fetch(f.base + '/api/public/cities?token=invalid');
    assert.equal(publicInvalid.status, 401);
    const publicValid = await fetch(f.base + '/api/public/cities?token=fixture-public-token');
    assert.equal(publicValid.status, 200); assert.deepEqual(await publicValid.json(), [{ id: 1, name: 'Fixture City' }]);
    const cookieValid = await fetch(f.base + '/api/public/cities', { headers: { Cookie: 'publicAccessToken=fixture-public-token' } });
    assert.equal(cookieValid.status, 200);
    const malformed = await fetch(f.base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' });
    assert.equal(malformed.status, 500, 'existing global error handler maps parser failures to 500');
    assert.equal(typeof (await malformed.json() as any).error, 'string');
});

test('HTTP order transitions pass validated actor and fields into services and preserve post-commit responses', async t => {
    const f = await fixture(t);
    f.setAccount({ ...f.getAccount(), role: 'ACCOUNTANT' });
    let row: any = { id: 1, status: 'PENDING', createdById: 1 };
    const operations: string[] = [];
    f.prisma.order = {
        findUnique: async () => row,
        update: async ({ data }: any) => { operations.push('update'); row = { ...row, ...data }; return row; },
    };
    f.prisma.orderHold = { create: async ({ data }: any) => { operations.push('hold'); return data; } };
    f.prisma.$transaction = async (operation: any, options: any) => {
        assert.equal(options.isolationLevel, 'Serializable');
        const result = await operation(f.prisma); operations.push('commit'); return result;
    };
    const headers = { Authorization: 'Bearer ' + f.token(), 'Content-Type': 'application/json' };
    for (const [action, body, expected] of [
        ['hold', { remark: ' hold fixture ' }, 'ON_HOLD'],
        ['bill', { billingRemark: ' invoice fixture ' }, 'BILLED'],
        ['complete', { completionRemark: ' delivered fixture ' }, 'COMPLETED'],
    ] as const) {
        const result = await fetch(f.base + '/orders/1/' + action, { method: 'POST', headers, body: JSON.stringify(body) });
        assert.equal(result.status, 200, action);
        assert.equal((await result.json() as any).status, expected);
    }
    assert.equal(row.billedBy, 'fixture-user'); assert.equal(row.completedBy, 'fixture-user');
    assert.equal(row.billingRemark, 'invoice fixture'); assert.equal(row.completionRemark, 'delivered fixture');
    assert.deepEqual(operations, ['hold', 'update', 'commit', 'update', 'commit', 'update', 'commit']);
    const rejected = await fetch(f.base + '/orders/1/cancel', { method: 'POST', headers });
    assert.equal(rejected.status, 400); assert.deepEqual(await rejected.json(), { error: 'Order is already completed' });
});

async function socketClient(t: TestContext, port: number) {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`);
    const pending: string[] = [];
    let waiter: ((packet: string) => void) | undefined;
    socket.addEventListener('message', message => {
        const packet = String(message.data);
        if (packet === '2') { socket.send('3'); return; }
        if (waiter) { const resolve = waiter; waiter = undefined; resolve(packet); } else pending.push(packet);
    });
    const next = () => pending.length ? Promise.resolve(pending.shift()!) : new Promise<string>(resolve => { waiter = resolve; });
    t.after(() => socket.close());
    await new Promise<void>((resolve, reject) => { socket.addEventListener('open', () => resolve(), { once: true }); socket.addEventListener('error', reject, { once: true }); });
    assert.ok((await next()).startsWith('0'), 'Engine.IO handshake');
    return { socket, next };
}

test('real Socket.IO transport preserves handshake rejection, scoped events, removal hints and revocation', { timeout: 10000 }, async t => {
    const f = await fixture(t);
    const anonymous = await socketClient(t, f.port);
    anonymous.socket.send('40{}');
    const denied = await anonymous.next();
    assert.ok(denied.startsWith('44')); assert.equal(JSON.parse(denied.slice(2)).message, 'Authentication required');
    const client = await socketClient(t, f.port);
    client.socket.send('40' + JSON.stringify({ token: f.token() }));
    assert.ok((await client.next()).startsWith('40'));
    const publisher = createEventPublisher(f.runtime.io);
    publisher.emitToAll('call_updated', { id: 1, assignedTo: 'fixture-user', createdBy: 'another' });
    assert.deepEqual(JSON.parse((await client.next()).slice(2)), ['call_updated', { id: 1, assignedTo: 'fixture-user', createdBy: 'another' }]);
    publisher.emitToAll('call_updated', { id: 2, assignedTo: 'another', createdBy: 'another' });
    assert.deepEqual(JSON.parse((await client.next()).slice(2)), ['call_removed', { id: 2 }]);
    publisher.revokeSockets(1);
    assert.deepEqual(JSON.parse((await client.next()).slice(2)), ['force_logout', { message: 'Your account has changed. Please log in again.' }]);
});
