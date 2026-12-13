import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createOrdersController } from '../src/controllers/orders.controller.js';
import { listOrders, parseOrderListQuery, orderMatchesSearch } from '../src/services/orderList.js';

// A01 oracle: for every role, the union of all bounded pages equals the legacy full array filtered with the page's
// own rules (OrdersPage), with identical stats, creators and order. Runs only on the owned disposable cluster.
test('A01 orders: paged API equals the legacy list filtered by the page rules', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1', 'owned disposable cluster only');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const mk = (username: string, role: string, brandName: string | null = null) => prisma.user.upsert({ where: { username }, update: {}, create: { username, role, brandName, password: 'x', email: `${username}@example.invalid`, phone: `7${username.length}${Math.floor(Math.random() * 1e8)}` } });
    const host = await mk('ol-host', 'HOST');
    const sales = await mk('ol-sales', 'SALES_EXECUTIVE');
    const company = await mk('ol-company', 'COMPANY_BASED_ACCESS', 'brand-a');
    const payroll = await mk('ol-payroll', 'COMPANY_PAYROLL');
    const entries = [];
    for (let i = 0; i < 6; i++) entries.push(await prisma.salesEntry.create({ data: { firmName: `firm ${['alpha', 'beta', 'gamma'][i % 3]} ${i}`, gstNo: `OLGST${String(i).padStart(8, '0')}`, contactPerson1Name: `contact ${i}`, contactPerson1Number: `9000${i}`, address: 'a', pincode: '000000', city: ['surat', 'rajkot'][i % 2]!, area: `area ${i}`, createdBy: 'ol-host' } }));
    const creators = [host, sales, payroll];
    const statuses = ['PENDING', 'ON_HOLD', 'BILLED', 'COMPLETED', 'CANCELLED'];
    const base = new Date('2026-11-01T00:00:00.000Z').getTime();
    for (let i = 0; i < 130; i++) {
        const creator = creators[i % 3]!;
        const remark = i % 4 === 0 ? JSON.stringify({ type: 'table', items: [{ code: `lap-${i}`, configuration: i % 8 === 0 ? 'ssd special' : 'basic', qty: 1 }] }) : `plain remark ${i}${i % 9 === 0 ? ' special' : ''}`;
        const order = await prisma.order.create({ data: { salesEntryId: entries[i % 6]!.id, orderRemark: remark, calledBy: i % 5 ? `caller ${i % 4}` : null, status: statuses[i % 5]!, brandName: i % 2 ? 'brand-a' : 'brand-b', createdBy: creator.username, createdById: creator.id, createdAt: new Date(base + (i % 40) * 3600_000) } });
        if (i % 7 === 0) await prisma.orderHold.create({ data: { orderId: order.id, remark: i % 14 === 0 ? 'awaiting special stock' : 'hold', heldBy: 'ol-host' } });
    }

    const legacy = async (user: any) => {
        const controller = createOrdersController({ prisma, emitToAll: () => {} } as any);
        const res: any = { status() { return this; }, json(body: unknown) { this.body = body; return this; } };
        await controller.getOrders({ user, query: {} } as any, res);
        return res.body as any[];
    };
    const pageAll = async (user: any, query: Record<string, string>) => {
        const rows: any[] = []; let offset = 0; let first: any;
        for (;;) {
            const page = await listOrders(prisma, user, parseOrderListQuery({ ...query, limit: '7', offset: String(offset) }));
            first ??= page;
            rows.push(...page.items);
            offset += 7;
            if (offset >= page.total) break;
        }
        return { rows, first };
    };
    const sessions = [host, sales, company, payroll].map(u => ({ id: u.id, username: u.username, role: u.role, brandName: u.brandName }));
    const filters: Array<Record<string, string>> = [{}, { status: 'PENDING' }, { createdBy: 'ol-sales' }, { q: 'special' }, { q: 'SURAT' }, { q: 'qty' }, { q: 'awaiting' }, { status: 'BILLED', q: 'firm' }, { startDate: '2026-11-01', endDate: '2026-11-01' }];

    for (const user of sessions) {
        const all = await legacy(user);
        const personal = ['SALES_EXECUTIVE', 'COMPANY_PAYROLL'].includes(user.role);
        for (const filter of filters) {
            await t.test(`${user.role} ${JSON.stringify(filter)}`, async () => {
                // Expected = what OrdersPage computes from the legacy list (date range is a server filter in both).
                const source = filter.startDate ? await (async () => { const c = createOrdersController({ prisma, emitToAll: () => {} } as any); const r: any = { status() { return this; }, json(b: unknown) { this.body = b; return this; } }; await c.getOrders({ user, query: { startDate: filter.startDate, endDate: filter.endDate } } as any, r); return r.body as any[]; })() : all;
                const expected = source.filter(o => (!personal || o.createdBy === user.username)
                    && (!filter.status || o.status === filter.status)
                    && (!filter.createdBy || o.createdBy === filter.createdBy)
                    && (!filter.q || orderMatchesSearch(o, filter.q)));
                const { rows, first } = await pageAll(user, filter);
                const ids = rows.map(r => r.id);
                assert.equal(new Set(ids).size, ids.length, 'no duplicates across pages');
                assert.deepEqual(ids, expected.map(o => o.id), 'same rows, same default order, no gaps');
                assert.equal(first.total, expected.length);
                const count = (s: string) => expected.filter(o => o.status === s).length;
                assert.deepEqual(first.stats, { total: expected.length, pending: count('PENDING'), onHold: count('ON_HOLD'), billed: count('BILLED'), completed: count('COMPLETED'), cancelled: count('CANCELLED') });
                const sourceForCreators = source.filter(o => !personal || o.createdBy === user.username);
                assert.deepEqual(first.creators, [...new Set(sourceForCreators.map(o => o.createdBy))].sort());
                assert.equal(first.scopeTotal, sourceForCreators.length, 'export-all count');
                assert.deepEqual(rows.find(r => r.id === expected[0]?.id)?.holds?.length ?? 0, expected[0]?.holds?.length ?? 0, 'holds carried for listed orders');
            });
        }
    }

    await t.test('every sort key pages deterministically and matches a codepoint sort with id tiebreak', async () => {
        const user = sessions[0]!;
        const all = await legacy(user);
        const key: Record<string, (o: any) => string | number> = { firm: o => o.salesEntry?.firmName || '', remark: o => o.orderRemark || '', calledBy: o => o.calledBy || '', status: o => o.status || '', createdBy: o => o.createdBy || '', date: o => new Date(o.createdAt).getTime() };
        for (const [sort, get] of Object.entries(key)) for (const dir of ['asc', 'desc'] as const) {
            const expected = [...all].sort((a, b) => { const x = get(a), y = get(b); const c = x < y ? -1 : x > y ? 1 : 0; return (dir === 'asc' ? c : -c) || (dir === 'asc' ? a.id - b.id : b.id - a.id); });
            const { rows } = await pageAll(user, { sort, dir });
            assert.deepEqual(rows.map(r => r.id), expected.map(o => o.id), `${sort} ${dir}`);
        }
    });

    await t.test('roles without order access and invalid queries are rejected', async () => {
        const controller = createOrdersController({ prisma, emitToAll: () => {} } as any);
        const res: any = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; } };
        await controller.getOrders({ user: { id: 1, username: 'eng', role: 'ENGINEER' }, query: { limit: '5' } } as any, res);
        assert.equal(res.statusCode, 403);
        await controller.getOrders({ user: sessions[0], query: { limit: '500' } } as any, res);
        assert.equal(res.statusCode, 400);
    });
});
