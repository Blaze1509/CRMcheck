import { databaseConnectionUrl, retryDatabaseRead } from '../src/utils/databaseConnection.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { credentialStamp, sessionMatches, authenticateSession } from '../src/utils/sessionAuth.js';
import { canCancelOrder, canReceiveEvent, orderScope } from '../src/utils/authorization.js';
const secret = 'test-only-signing-secret-32-characters';
const user = { id: 7, username: 'engineer', role: 'ENGINEER' };
const hash = '$2b$10$test-password-hash';
const payload = { ...user, credentialStamp: credentialStamp(hash, secret) };
test('sessions reject changed credentials, roles, usernames, brands and unstamped tokens', () => {
    assert.equal(sessionMatches(payload, user, hash, secret), true);
    assert.equal(sessionMatches(payload, user, 'changed-hash', secret), false);
    for (const modified of [{ ...user, role: 'HOST' }, { ...user, username: 'renamed' }, { ...user, brandName: 'Another' }]) {
        assert.equal(sessionMatches(payload, modified, hash, secret), false);
    }
    assert.equal(sessionMatches(user, user, hash, secret), false);
    assert.equal(sessionMatches({ ...payload, credentialStamp: String.fromCharCode(233).repeat(64) }, user, hash, secret), false);
});
test('expired, wrong-key and missing-expiry tokens fail before any database lookup', async () => {
    const prisma = { user: { findUnique: async () => { throw new Error('Unexpected lookup'); } } } as any;
    for (const token of [jwt.sign(payload, secret, { expiresIn: -1 }), jwt.sign(payload, 'wrong', { expiresIn: 60 }), jwt.sign(payload, secret), 'invalid']) {
        assert.equal(await authenticateSession(prisma, token, secret), null);
    }
});
test('authentication checks the current account and rejects deleted users', async () => {
    const token = jwt.sign(payload, secret, { expiresIn: 60 });
    let row: any = { ...user, password: hash, brandName: null };
    const prisma = { user: { findUnique: async () => row } } as any;
    assert.deepEqual(await authenticateSession(prisma, token, secret), user);
    row = null;
    assert.equal(await authenticateSession(prisma, token, secret), null);
});
test('company and personal order boundaries apply to events and cancellation', () => {
    const company = { id: 1, username: 'company', role: 'COMPANY_BASED_ACCESS', brandName: 'A' };
    const sales = { id: 2, username: 'sales', role: 'SALES_EXECUTIVE' };
    const order = { brandName: 'A', createdById: 2 };
    assert.equal(canReceiveEvent(company, 'order_created', order), true);
    assert.equal(canReceiveEvent(company, 'order_updated', { ...order, brandName: 'B' }), false);
    assert.equal(canReceiveEvent(sales, 'order_created', order), true);
    assert.equal(canReceiveEvent(sales, 'order_created', { ...order, createdById: 3 }), false);
    assert.equal(canCancelOrder(company, order), false);
    assert.equal(canCancelOrder(sales, order), true);
    assert.equal(canCancelOrder(sales, { createdById: 3 }), false);
    assert.deepEqual(orderScope(company), { brandName: 'A' });
    assert.deepEqual(orderScope({ ...company, brandName: undefined } as any), { id: -1 });
    assert.deepEqual(orderScope(sales), { createdById: 2 });
});
test('engineers receive only authorized call and notification events', () => {
    assert.equal(canReceiveEvent(user, 'call_updated', { assignedTo: user.username }), true);
    assert.equal(canReceiveEvent(user, 'call_created', { createdBy: user.username }), true);
    assert.equal(canReceiveEvent(user, 'call_updated', { assignedTo: 'another', createdBy: 'another' }), false);
    assert.equal(canReceiveEvent(user, 'notification_created', { userId: user.username }), true);
    assert.equal(canReceiveEvent(user, 'notification_created', { userId: 'another' }), false);
    assert.equal(canReceiveEvent(user, 'user_created', {}), false);
    assert.equal(canReceiveEvent(user, 'unknown_event', {}), false);
});


test('validated public profile is reused without another account lookup or exposing password hashes', async () => {
    const token = jwt.sign(payload, secret, { expiresIn: 60 });
    let reads = 0;
    const row = { ...user, password: hash, brandName: null, email: 'test@example.invalid', phone: '0000000000', createdAt: new Date('2026-01-01T00:00:00Z') };
    const prisma = { user: { findUnique: async () => { reads++; return row; } } } as any;
    let profile: any;
    assert.deepEqual(await authenticateSession(prisma, token, secret, value => { profile = value; }), user);
    assert.equal(reads, 1);
    assert.equal(profile.email, row.email);
    assert.equal(Object.prototype.hasOwnProperty.call(profile, 'password'), false);
    let called = false;
    row.password = 'changed-password-hash';
    assert.equal(await authenticateSession(prisma, token, secret, () => { called = true; }), null);
    assert.equal(called, false);
});


test('connection defaults preserve TLS and explicit settings without changing non-Neon URLs', () => {
    const url = new URL(databaseConnectionUrl('postgresql://test:fixture@sample.neon.tech/db?sslmode=require&channel_binding=require'));
    assert.equal(url.searchParams.get('connect_timeout'), '20');
    assert.equal(url.searchParams.get('sslmode'), 'require');
    assert.equal(url.searchParams.get('channel_binding'), 'require');
    assert.equal(new URL(databaseConnectionUrl('postgresql://test:fixture@sample.neon.tech/db?connect_timeout=30')).searchParams.get('connect_timeout'), '30');
    assert.equal(new URL(databaseConnectionUrl('postgresql://test:fixture@localhost/db')).searchParams.has('connect_timeout'), false);
});
test('read retries are bounded and exclude database credentials or schema errors', async () => {
    let attempts = 0; const delays: number[] = [];
    assert.equal(await retryDatabaseRead(async () => {
        if (++attempts < 3) throw { code: 'P1001' };
        return 'connected';
    }, { pause: async ms => { delays.push(ms); } }), 'connected');
    assert.equal(attempts, 3); assert.deepEqual(delays, [250, 500]);
    attempts = 0;
    await assert.rejects(retryDatabaseRead(async () => { attempts++; throw { code: 'P1001' }; }, { pause: async () => {} }));
    assert.equal(attempts, 3);
    for (const code of ['P1000', 'P2021', 'P2002']) {
        attempts = 0;
        await assert.rejects(retryDatabaseRead(async () => { attempts++; throw { code }; }, { pause: async () => {} }));
        assert.equal(attempts, 1);
    }
});
test('session validation recovers a transient connection failure but still rejects a deleted account', async () => {
    const token = jwt.sign(payload, secret, { expiresIn: 60 });
    let reads = 0;
    const prisma = { user: { findUnique: async () => {
        if (++reads === 1) throw { code: 'P1001' };
        return { ...user, password: hash, brandName: null };
    } } } as any;
    assert.deepEqual(await authenticateSession(prisma, token, secret), user);
    assert.equal(reads, 2);
    prisma.user.findUnique = async () => null;
    assert.equal(await authenticateSession(prisma, token, secret), null);
});
