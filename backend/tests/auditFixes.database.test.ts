import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { createBrandsController } from '../src/controllers/brands.controller.js';
import { createShareController } from '../src/controllers/share.controller.js';
import { createOrdersService } from '../src/services/orders.service.js';
import { verifyHostCredential } from '../src/services/auth/accountVerification.js';

test('audit fixes: brand rename, order brand/revert remark and share-form retry on PostgreSQL', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const secretPassword = await bcrypt.hash('fixture-secret', 4);
    const host = await prisma.user.create({ data: { username: 'af-host', password: 'x', email: 'af-host@example.invalid', phone: 'af-1', role: 'HOST', secretPassword } });
    const partner = await prisma.user.create({ data: { username: 'af-partner', password: 'x', email: 'af-partner@example.invalid', phone: 'af-2', role: 'COMPANY_BASED_ACCESS', brandName: 'Afold', secretPassword } });
    const brand = await prisma.brand.create({ data: { name: 'Afold' } });
    await prisma.brandProduct.createMany({ data: [{ brandName: 'Afold', code: 'A', configuration: 'a' }, { brandName: 'Afold', code: 'B', configuration: 'b' }, { brandName: 'Afnew', code: 'B', configuration: 'leftover' }] });
    const entry = await prisma.salesEntry.create({ data: { firmName: 'af firm', gstNo: '24AAAAA1111A1Z1', contactPerson1Name: 'n', contactPerson1Number: '1', address: 'a', city: 'c', pincode: '1', createdBy: 'af-host' } });
    const order = await prisma.order.create({ data: { salesEntryId: entry.id, orderRemark: 'r', brandName: 'Afold', createdBy: 'af-host', createdById: host.id } });
    const response = () => { const r: any = { statusCode: 200, cleared: 0, status(c: number) { r.statusCode = c; return r; }, json(b: any) { r.body = b; return r; }, clearCookie() { r.cleared++; return r; } }; return r; };

    await (t.test('renaming a brand carries its products, users and orders', async () => {
        const revoked: number[] = [];
        const io = { sockets: { sockets: new Map([['s', { data: { user: { id: partner.id, brandName: 'Afold' } } }]]) } };
        const controller = createBrandsController({ prisma, capitalize: (s: string) => s, emitToAll: () => {}, revokeSockets: (id: number) => revoked.push(id), io } as any);
        const res = response();
        await controller.putBrandsId({ params: { id: String(brand.id) }, body: { name: 'Afnew', secretPassword: 'fixture-secret' }, user: { id: host.id } } as any, res);
        assert.equal(res.statusCode, 200, JSON.stringify(res.body));
        assert.deepEqual((await prisma.brandProduct.findMany({ where: { brandName: 'Afnew' }, orderBy: { code: 'asc' } })).map(p => [p.code, p.configuration]), [['A', 'a'], ['B', 'leftover']]);
        assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: partner.id } })).brandName, 'Afnew');
        assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).brandName, 'Afnew');
        assert.deepEqual(revoked, [partner.id]);
        const missing = response();
        await controller.putBrandsId({ params: { id: '99999999' }, body: { name: 'Afother', secretPassword: 'fixture-secret' }, user: { id: host.id } } as any, missing);
        assert.equal(missing.statusCode, 404);
    }) ?? Promise.resolve());

    await (t.test('an order keeps a deactivated brand on edit but cannot switch to one; revert to PENDING keeps the remark', async () => {
        const orders = createOrdersService(prisma);
        const actor = { id: host.id, username: 'af-host', role: 'HOST' };
        await prisma.brand.update({ where: { id: brand.id }, data: { isActive: false } });
        assert.equal((await orders.updateOrder(order.id, { brandName: 'Afnew', orderRemark: 'edited' })).orderRemark, 'edited');
        await assert.rejects(orders.updateOrder(order.id, { brandName: 'Nowhere' }), /Invalid or inactive brand/);
        await orders.cancelOrder(order.id, actor);
        const reverted = await orders.revertOrder(order.id, await verifyHostCredential(prisma, host.id, 'fixture-secret'), 'PENDING', ' cancelled by mistake ', actor);
        assert.equal(reverted.status, 'PENDING'); assert.equal(reverted.revertRemark, 'cancelled by mistake');
    }) ?? Promise.resolve());

    await (t.test('a rejected public sales submit keeps the lookup token; success accepts a lower-case GST number', async () => {
        const secret = 'fixture-jwt';
        await prisma.publicAccessToken.create({ data: { token: 'af-public', expiresAt: new Date(Date.now() + 3600_000) } });
        const linkId = jwt.sign({ type: 'sales-share-link', createdBy: 'af-host', exp: Math.floor(Date.now() / 1000) + 3600 }, secret);
        const submit = async (gstNo: string) => {
            const res = response();
            await createShareController({ prisma, JWT_SECRET: secret, emitToAll: () => {} } as any).postShareSalesLinkIdSubmit({ params: { linkId }, cookies: { publicAccessToken: 'af-public' }, body: { firmName: 'f', gstNo, contactPerson1Name: 'n', contactPerson1Number: '1', address: 'a', area: 'z', city: 'c', pincode: '1' } } as any, res);
            return res;
        };
        const used = async () => (await prisma.publicAccessToken.findFirstOrThrow({ where: { token: 'af-public' } })).used;
        const duplicate = await submit('24AAAAA1111A1Z1');
        assert.equal(duplicate.statusCode, 400); assert.equal(await used(), false); assert.equal(duplicate.cleared, 0);
        const saved = await submit('24bbbbb2222b1z2');
        assert.equal(saved.statusCode, 201, JSON.stringify(saved.body)); assert.equal(saved.body.entry.gstNo, '24BBBBB2222B1Z2');
        assert.equal(await used(), true); assert.equal(saved.cleared, 1);
    }) ?? Promise.resolve());
});
