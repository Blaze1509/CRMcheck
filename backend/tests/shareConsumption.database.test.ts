import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { createShareController } from '../src/controllers/share.controller.js';
import { createPublicAccessMiddleware } from '../src/middleware/publicAccess.js';
import { removablePublicAccessTokens } from '../src/jobs/index.js';
import { shareConsumptionKey } from '../src/services/shareConsumption.js';

// A28: single-use share links on a real (owned, disposable) PostgreSQL: races, restarts, rollback, expiry, cleanup.
test('A28 share links are consumed atomically and durably', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
    if (!(await prisma.user.findFirst({ where: { role: 'HOST' } }))) await prisma.user.create({ data: { username: 'share-host', role: 'HOST', password: 'x', email: 'share-host@example.invalid', phone: '0999999991' } });

    const secret = crypto.randomBytes(32).toString('base64url');
    const events: string[] = [];
    const controller = () => createShareController({ prisma, JWT_SECRET: secret, emitToAll: (e: string) => { events.push(e); } } as any);
    const link = (type: string, seconds = 3600) => jwt.sign({ type, id: crypto.randomUUID(), createdBy: 'share-host', createdAt: Date.now(), exp: Math.floor(Date.now() / 1000) + seconds }, secret);
    const call = async (handler: string, linkId: string, body: Record<string, unknown> = {}, cookies: Record<string, string> = {}) => {
        const res: any = { statusCode: 200, body: undefined, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; }, cookie() { return this; }, clearCookie() { return this; } };
        await (controller() as any)[handler]({ params: { linkId }, body, cookies, query: {} }, res);
        return res;
    };
    const callBody = (phone: string) => ({ customerName: 'Share Customer', phone, address: 'addr', problem: 'p', category: 'laptop' });

    await t.test('ten simultaneous submissions of one call link create exactly one call', async () => {
        const linkId = link('share-link');
        const results = await Promise.all(Array.from({ length: 10 }, () => call('postShareLinkIdSubmit', linkId, callBody('5550000001'))));
        const statuses = results.map(r => r.statusCode).sort();
        assert.deepEqual(statuses, [201, ...Array(9).fill(404)]);
        for (const r of results.filter(r => r.statusCode === 404)) assert.deepEqual(r.body, { error: 'Share link has already been used' });
        assert.equal(await prisma.call.count({ where: { phone: '5550000001' } }), 1);
        const customer = await prisma.customer.findUniqueOrThrow({ where: { phone: '5550000001' } });
        assert.equal(customer.outsideCalls, 1, 'counter incremented once');
        assert.equal(customer.totalInteractions, 1);
        assert.equal(events.filter(e => e === 'call_created').length, 1, 'one realtime event');
    });

    await t.test('a used link stays used for a fresh controller (restart) and for the GET form endpoint', async () => {
        const linkId = link('share-link');
        assert.equal((await call('postShareLinkIdSubmit', linkId, callBody('5550000002'))).statusCode, 201);
        const replay = await call('postShareLinkIdSubmit', linkId, callBody('5550000002'));
        assert.equal(replay.statusCode, 404);
        assert.deepEqual(replay.body, { error: 'Share link has already been used' });
        const form = await call('getShareLinkId', linkId);
        assert.equal(form.statusCode, 404);
        assert.equal(await prisma.call.count({ where: { phone: '5550000002' } }), 1);
    });

    await t.test('service links (both routes) race to exactly one service', async () => {
        for (const [handler, type, phone] of [['postShareLinkIdSubmitService', 'share-link', '5550000003'], ['postShareServiceLinkIdSubmit', 'service-share-link', '5550000004']] as const) {
            const linkId = link(type);
            const results = await Promise.all(Array.from({ length: 6 }, () => call(handler, linkId, { customerName: 'S', phone, address: 'a', category: 'laptop' })));
            assert.equal(results.filter(r => r.statusCode === 201).length, 1, handler);
            assert.equal(await prisma.carryInService.count({ where: { phone } }), 1, handler);
            assert.equal((await prisma.customer.findUniqueOrThrow({ where: { phone } })).carryInServices, 1, handler);
        }
    });

    await t.test('a failed business write rolls the consumption back (sales: duplicate GST), so the link can still be used once', async () => {
        const body = (gstNo: string) => ({ firmName: 'Share Firm', gstNo, contactPerson1Name: 'C', contactPerson1Number: '9000000000', address: 'a', area: 'z', city: 'c', pincode: '000000' });
        const existing = '24ABCDE1234F1Z5';
        assert.equal((await call('postShareSalesLinkIdSubmit', link('sales-share-link'), body(existing))).statusCode, 201);
        const linkId = link('sales-share-link');
        const duplicate = await call('postShareSalesLinkIdSubmit', linkId, body(existing));
        assert.equal(duplicate.statusCode, 400);
        assert.deepEqual(duplicate.body, { error: 'GST number is already present' });
        assert.equal(await prisma.publicAccessToken.count({ where: { token: shareConsumptionKey(linkId) } }), 0, 'not consumed');
        const results = await Promise.all([call('postShareSalesLinkIdSubmit', linkId, body('24ABCDE1234F1Z6')), call('postShareSalesLinkIdSubmit', linkId, body('24ABCDE1234F1Z7'))]);
        assert.deepEqual(results.map(r => r.statusCode).sort(), [201, 404]);
        assert.equal(await prisma.salesEntry.count({ where: { gstNo: { in: ['24ABCDE1234F1Z6', '24ABCDE1234F1Z7'] } } }), 1);
    });

    await t.test('expired and invalid links are rejected as before and consume nothing', async () => {
        const expired = link('share-link', -10);
        assert.deepEqual((await call('postShareLinkIdSubmit', expired, callBody('5550000005'))).body, { error: 'Share link has expired' });
        assert.deepEqual((await call('postShareLinkIdSubmit', 'not-a-jwt', callBody('5550000005'))).body, { error: 'Invalid share link' });
        assert.deepEqual((await call('postShareLinkIdSubmit', link('sales-share-link'), callBody('5550000005'))).body, { error: 'Invalid share link' }, 'wrong link type');
        assert.equal(await prisma.call.count({ where: { phone: '5550000005' } }), 0);
    });

    await t.test('the hourly cleanup keeps consumed links until expiry but still removes used access cookies; a consumption row never grants public access', async () => {
        const linkId = link('share-link');
        await call('postShareLinkIdSubmit', linkId, callBody('5550000006'));
        await prisma.publicAccessToken.create({ data: { token: 'cookie-used', used: true, expiresAt: new Date(Date.now() + 3600_000) } });
        await prisma.publicAccessToken.deleteMany({ where: removablePublicAccessTokens(new Date()) });
        assert.equal(await prisma.publicAccessToken.count({ where: { token: shareConsumptionKey(linkId) } }), 1, 'consumption kept');
        assert.equal(await prisma.publicAccessToken.count({ where: { token: 'cookie-used' } }), 0, 'used cookie removed as before');
        assert.equal((await call('postShareLinkIdSubmit', linkId, callBody('5550000006'))).statusCode, 404, 'still used after cleanup');
        const res: any = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json() { return this; } };
        let passed = false;
        await new Promise<void>(resolve => { createPublicAccessMiddleware(prisma)({ query: { token: shareConsumptionKey(linkId) }, cookies: {} } as any, Object.assign(res, { json() { resolve(); return this; } }), () => { passed = true; resolve(); }); });
        assert.equal(passed, false); assert.equal(res.statusCode, 401);
    });
});
