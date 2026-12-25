import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createApplication } from '../src/app.js';
import { loadEnvironment } from '../src/config/environment.js';
import { clientAddress } from '../src/services/auth/clientAddress.js';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from '../src/services/auth/rateLimit.js';
import { callScope } from '../src/services/callList.js';
import { credentialStamp } from '../src/services/auth/sessions.js';

const secret = 'hardening-test-only-signing-key-32-characters';

function attemptStore() {
    const rows = new Map<string, any>();
    const authAttempt = {
        findUnique: async ({ where }: any) => rows.get(where.key) ?? null,
        upsert: async ({ where, create }: any) => { rows.set(where.key, create); return create; },
        deleteMany: async ({ where }: any) => { for (const key of where.key.in) rows.delete(key); return { count: 1 }; },
    };
    return { rows, authAttempt, $transaction: async (operation: any) => operation({ authAttempt }) } as any;
}
const from = (device: string, address = '10.0.0.1') => ({ headers: { 'x-device-id': device, 'x-forwarded-for': device }, socket: { remoteAddress: address } }) as any;
const quiet = (t: TestContext) => { for (const method of ['log', 'warn', 'error'] as const) t.mock.method(console, method, () => {}); };

test('changing the device id or forwarded address does not give unlimited guesses at one account', async t => {
    quiet(t);
    const prisma = attemptStore();
    let attempts = 0;
    while (attempts < 100 && !(await checkRateLimit(prisma, 'login', 'Owner', from(`device-${attempts}`, `10.0.1.${attempts}`))).isLocked) {
        await recordFailedAttempt(prisma, 'login', 'owner ', from(`device-${attempts}`, `10.0.1.${attempts}`));
        attempts++;
    }
    assert.equal(attempts, 20);
    assert.equal((await checkRateLimit(prisma, 'login', 'someone-else', from('fresh', '10.9.9.9'))).isLocked, false);
});

test('one network trying many accounts is locked, and a correct sign-in does not clear that', async t => {
    quiet(t);
    const prisma = attemptStore();
    for (let i = 0; i < 49; i++) await recordFailedAttempt(prisma, 'login', `user-${i}`, from(`d${i}`));
    await resetRateLimit(prisma, 'login', 'attacker', from('d-own'));
    assert.equal((await checkRateLimit(prisma, 'login', 'next', from('d-next'))).isLocked, false);
    await recordFailedAttempt(prisma, 'login', 'user-49', from('d49'));
    assert.equal((await checkRateLimit(prisma, 'login', 'next', from('d-next'))).isLocked, true);
});

test('people still get five tries per device, and an account lock never exceeds 15 minutes', async t => {
    quiet(t);
    const prisma = attemptStore();
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) seen.push((await recordFailedAttempt(prisma, 'login', 'person', from('laptop'))).remainingAttempts);
    assert.deepEqual(seen, [4, 3, 2, 1, 0]);
    assert.equal((await checkRateLimit(prisma, 'login', 'person', from('laptop'))).isLocked, true);
    const accountKey = [...prisma.rows.keys()].find((key: string) => key.includes(':account:'))!;
    prisma.rows.set(accountKey, { failedAttempts: 60, firstFailedAt: new Date(), lockedUntil: null });
    const locked = await recordFailedAttempt(prisma, 'login', 'person', from('phone', '10.0.0.2'));
    assert.equal(locked.retryAfterSeconds, 900);
});

test('a database outage does not switch off the special administrator limit', async t => {
    quiet(t);
    const prisma = { authAttempt: { findUnique: async () => { throw new Error('down'); } } } as any;
    assert.equal((await checkRateLimit(prisma, 'special-admin-login', 'x', from('d'))).isLocked, true);
});

test('caller-written address headers are ignored; Cloudflare\'s is used only on Render', () => {
    const req = { headers: { 'x-forwarded-for': '1.1.1.1', 'cf-connecting-ip': '2.2.2.2' }, socket: { remoteAddress: '3.3.3.3' } } as any;
    assert.equal(clientAddress(req, {}), '3.3.3.3');
    assert.equal(clientAddress(req, { RENDER: 'true' }), '2.2.2.2');
});

test('the server refuses to start with a missing or, when deployed, short signing key', t => {
    const previous = { ...process.env };
    t.after(() => { process.env = previous; });
    process.env = { ...previous, DATABASE_URL: 'postgresql://fixture', JWT_SECRET: '', NODE_ENV: 'development', RENDER: '' };
    assert.throws(loadEnvironment, /JWT_SECRET/);
    process.env.JWT_SECRET = 'short';
    assert.equal(loadEnvironment().jwtSecret, 'short');
    process.env.RENDER = 'true';
    assert.throws(loadEnvironment, /32 characters/);
});

async function application(t: TestContext, extra: any = {}) {
    const account: any = { id: 1, username: 'person', role: 'HOST', brandName: null, workspaceId: 1, password: 'hash', secretPassword: await bcrypt.hash('right-secret', 4), email: 'a@example.invalid', phone: '1', createdAt: new Date() };
    const prisma = Object.assign(attemptStore(), { $queryRaw: async () => [], user: { findUnique: async () => account } }, extra);
    const runtime = createApplication({ prisma, jwtSecret: secret, emailTransporter: {} as any });
    await new Promise<void>(resolve => runtime.httpServer.listen(0, '127.0.0.1', resolve));
    t.after(async () => { runtime.jobs.stop(); runtime.httpServer.closeAllConnections(); await new Promise<void>(resolve => runtime.io.close(() => resolve())); });
    const base = `http://127.0.0.1:${(runtime.httpServer.address() as AddressInfo).port}`;
    const call = async (method: string, path: string, body?: object) => {
        const token = jwt.sign({ id: 1, username: 'person', role: account.role, ...(account.brandName ? { brandName: account.brandName } : {}), credentialStamp: credentialStamp('hash', secret) }, secret, { expiresIn: 60 });
        const response = await fetch(base + path, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, headers: response.headers, body: await response.json() as any };
    };
    return { account, prisma, call, base };
}

test('roles without a calls, workshop or customer page cannot reach that data through the API', async t => {
    quiet(t);
    const f = await application(t);
    const closed: Array<[string, string]> = [['POST', '/calls'], ['POST', '/calls/1/complete'], ['POST', '/calls/1/visited'], ['PUT', '/calls/1/increment'], ['POST', '/calls/check-duplicate'],
        ['GET', '/customers'], ['GET', '/customers/directory'], ['GET', '/customers/1/history'], ['GET', '/customers/phone/1'], ['GET', '/carry-in-customers/phone/1'],
        ['GET', '/carry-in-services'], ['POST', '/carry-in-services'], ['POST', '/carry-in-services/1/deliver'], ['POST', '/carry-in-services/1/warranty'], ['POST', '/share/create-link'], ['POST', '/share/create-service-link']];
    for (const role of ['SALES_EXECUTIVE', 'SALES_ADMIN', 'TALLY_CALLER', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS']) {
        f.account.role = role;
        for (const [method, path] of closed) assert.equal((await f.call(method, path, method === 'GET' ? undefined : {})).status, 403, `${role} ${method} ${path}`);
    }
    f.account.role = 'ENGINEER';
    for (const path of ['/customers', '/customers/directory', '/customers/1/history']) assert.equal((await f.call('GET', path)).status, 403, path);
    assert.equal((await f.call('POST', '/share/create-sales-link')).status, 403);
    assert.equal((await f.call('POST', '/share/create-link')).status, 200);
});

test('only HOST, ADMIN and custom roles read other people\'s calls', () => {
    const own = { OR: [{ createdBy: 'me' }, { assignedTo: 'me' }] };
    for (const role of ['ENGINEER', 'SALES_EXECUTIVE', 'SALES_ADMIN', 'TALLY_CALLER', 'ACCOUNTANT', 'COMPANY_PAYROLL', 'COMPANY_BASED_ACCESS', 'UNKNOWN']) assert.deepEqual(callScope({ id: 1, username: 'me', role }), own, role);
    for (const role of ['HOST', 'ADMIN', 'custom:3e0960af-2673-43c3-831e-478bcfa12484']) assert.deepEqual(callScope({ id: 1, username: 'me', role }), {}, role);
});

test('wrong secret passwords on destructive routes are counted and then locked, also for the right one', async t => {
    quiet(t);
    const f = await application(t);
    const remove = (secretPassword: string) => f.call('POST', '/calls/bulk-delete', { callIds: [1], secretPassword });
    for (let i = 0; i < 5; i++) assert.equal((await remove('wrong')).status, 401);
    for (const [method, path] of [['POST', '/calls/bulk-delete'], ['DELETE', '/brands/1'], ['POST', '/orders/1/revert'], ['DELETE', '/locations/1'], ['POST', '/carry-in-services/bulk-delete'], ['POST', '/auth/verify-secret']] as const) {
        assert.equal((await f.call(method, path, { secretPassword: 'right-secret', callIds: [1], serviceIds: [1], targetStatus: 'PENDING' })).status, 429, path);
    }
});

test('neither the stored hash nor the old shared default works as a secret password', async t => {
    quiet(t);
    const f = await application(t);
    assert.equal((await f.call('POST', '/auth/verify-secret', { secretPassword: f.account.secretPassword })).status, 401);
    f.account.secretPassword = await bcrypt.hash('DEFAULTSECRET', 4);
    assert.equal((await f.call('POST', '/auth/verify-secret', { secretPassword: 'DEFAULTSECRET' })).status, 401);
    assert.equal((await f.call('DELETE', '/brands/1', { secretPassword: 'DEFAULTSECRET' })).status, 401);
    f.account.secretPassword = await bcrypt.hash('right-secret', 4);
    assert.equal((await f.call('POST', '/auth/verify-secret', { secretPassword: 'right-secret' })).status, 200);
});

test('server errors never describe the database, and every answer carries the security headers', async t => {
    quiet(t);
    const f = await application(t, { brand: { findMany: async () => { throw new Error('PrismaClientKnownRequestError: column "secretPassword" at C:\\\\app'); } } });
    const failed = await f.call('GET', '/brands');
    assert.equal(failed.status, 500);
    assert.deepEqual(failed.body, { error: 'Something went wrong on the server. Please try again.' });
    const invalid = await fetch(f.base + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
    assert.deepEqual(await invalid.json(), { error: 'Internal server error' });
    assert.equal(failed.headers.get('x-powered-by'), null);
    assert.equal(failed.headers.get('x-content-type-options'), 'nosniff');
    assert.match(failed.headers.get('content-security-policy')!, /default-src 'none'/);
});

test('new accounts need a real password, a HOST needs a secret one, and nobody gets the shared default', async t => {
    quiet(t);
    let created: any;
    const f = await application(t);
    f.prisma.user.create = async ({ data }: any) => { created = data; return { id: 2, ...data }; };
    const user = { username: 'new', email: 'n@example.invalid', phone: '2', role: 'ENGINEER' };
    assert.equal((await f.call('POST', '/users', { ...user, password: 'short' })).status, 400);
    assert.equal((await f.call('POST', '/users', { ...user, role: 'HOST', password: 'long-enough' })).status, 400);
    assert.equal((await f.call('POST', '/users', { ...user, password: 'long-enough' })).status, 201);
    assert.equal(await bcrypt.compare('DEFAULTSECRET', created.secretPassword), false);
});

test('the unused public token endpoint is closed to anonymous callers', async t => {
    quiet(t);
    const f = await application(t);
    assert.equal((await fetch(f.base + '/api/public/create-access-token', { method: 'POST' })).status, 401);
});
