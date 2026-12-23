import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createCustomersController } from '../src/controllers/customers.controller.js';
import { listCustomers, parseCustomerListQuery } from '../src/services/customerList.js';

// A01 oracle for the customer directory: union of pages = legacy list filtered/sorted by CustomerDirectory.jsx rules.
test('A01 customers: paged directory equals the legacy list filtered and sorted by the page rules', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
    const now = new Date('2026-12-13T06:00:00.000Z').getTime();
    for (let i = 0; i < 110; i++) {
        await prisma.customer.create({ data: {
            name: `person ${['amit', 'bela', 'chetan'][i % 3]} ${i}`, phone: `66${String(i).padStart(8, '0')}`, email: i % 4 ? `p${i}@example.invalid` : null, address: i % 5 ? `street ${i % 9}` : null,
            outsideCalls: i % 7, carryInServices: i % 4, totalInteractions: (i % 7) + (i % 4),
            lastActivityDate: i % 6 === 0 ? null : new Date(now - (i % 40) * 86400_000 - (i % 3) * 3600_000), createdAt: new Date(now - i * 86400_000),
        } });
    }
    const res: any = { status() { return this; }, json(b: unknown) { this.body = b; return this; } };
    await createCustomersController({ prisma } as any).getCustomersDirectory({ query: {} } as any, res);
    const legacy = res.body as any[];
    const legacyOrder = [...legacy].sort((a, b) => { const x = a.lastActivityDate ? new Date(a.lastActivityDate).getTime() : Infinity; const y = b.lastActivityDate ? new Date(b.lastActivityDate).getTime() : Infinity; return y - x || b.id - a.id; });
    const days = 30; const activeSince = new Date(now - days * 86400_000);
    const status = (c: any) => (!c.lastActivityDate ? 'Inactive' : (now - new Date(c.lastActivityDate).getTime()) / 86400_000 <= days ? 'Active' : 'Inactive');
    type F = { q?: string; status?: string; source?: string; dateField?: string; from?: string; to?: string; sort?: string; dir?: 'asc' | 'desc' };
    const rule = (c: any, f: F) => {
        if (f.q) { const q = f.q.toLowerCase(); if (!(c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q) || (c.email && c.email.toLowerCase().includes(q)) || (c.address && c.address.toLowerCase().includes(q)))) return false; }
        if (f.status === 'ACTIVE' && status(c) !== 'Active') return false;
        if (f.status === 'INACTIVE' && status(c) !== 'Inactive') return false;
        const calls = (c.outsideCalls || 0) > 0, carryIn = (c.carryInServices || 0) > 0;
        if (f.source === 'CALLS' && !(calls && !carryIn)) return false;
        if (f.source === 'CARRY_IN' && !(carryIn && !calls)) return false;
        if (f.source === 'BOTH' && !(calls && carryIn)) return false;
        if (f.dateField && f.from && f.to) { const v = c[f.dateField]; if (!v) return false; const d = new Date(v); if (d < new Date(f.from) || d > new Date(f.to)) return false; }
        return true;
    };
    const keys: Record<string, (c: any) => string | number> = { name: c => c.name || '', phone: c => c.phone || '', outsideCalls: c => c.outsideCalls || 0, carryInServices: c => c.carryInServices || 0, totalInteractions: c => c.totalInteractions || 0, status: c => status(c), createdAt: c => c.createdAt ? new Date(c.createdAt).toISOString() : '', lastActivityDate: c => c.lastActivityDate ? new Date(c.lastActivityDate).toISOString() : '' };
    const expectedFor = (f: F) => {
        const rows = legacyOrder.filter(c => rule(c, f));
        if (!f.sort) return rows;
        const get = keys[f.sort]!;
        // Stable sort like Array.prototype.sort; ties beyond the key keep the legacy order except where the server
        // breaks them by id in the sort direction (all keys but status).
        return [...rows].sort((a, b) => { const x = get(a), y = get(b); const c = x < y ? -1 : x > y ? 1 : 0; const d = f.dir === 'desc' ? -c : c; return d || (f.sort === 'status' ? 0 : (f.dir === 'desc' ? b.id - a.id : a.id - b.id)); });
    };
    const filters: F[] = [{}, { q: 'BELA' }, { q: '6600000' }, { q: 'street 3' }, { status: 'ACTIVE' }, { status: 'INACTIVE', q: 'person' },
        { source: 'CALLS' }, { source: 'CARRY_IN' }, { source: 'BOTH' }, { source: 'ALL_SOURCES' }, { source: 'CARRY_IN', status: 'ACTIVE', sort: 'name', dir: 'asc' },
        { dateField: 'lastActivityDate', from: new Date(now - 10 * 86400_000).toISOString(), to: new Date(now).toISOString() }, { dateField: 'createdAt', from: new Date(now - 50 * 86400_000).toISOString(), to: new Date(now - 20 * 86400_000).toISOString() },
        ...Object.keys(keys).flatMap(sort => (['asc', 'desc'] as const).map(dir => ({ sort, dir }))), { sort: 'status', dir: 'desc', q: 'amit' }];
    for (const f of filters) {
        await t.test(JSON.stringify(f), async () => {
            const expected = expectedFor(f);
            const rows: any[] = []; let offset = 0; let first: any;
            for (;;) { const p = await listCustomers(prisma, parseCustomerListQuery({ ...f, activeSince: activeSince.toISOString(), limit: '9', offset: String(offset) })); first ??= p; rows.push(...p.items); offset += 9; if (offset >= p.total) break; }
            assert.deepEqual(rows.map(r => r.id), expected.map(c => c.id));
            assert.equal(first.total, expected.length);
            assert.deepEqual(first.summary, { customers: legacy.length, outsideCalls: legacy.reduce((s, c) => s + (c.outsideCalls || 0), 0), carryInServices: legacy.reduce((s, c) => s + (c.carryInServices || 0), 0), totalInteractions: legacy.reduce((s, c) => s + (c.totalInteractions || 0), 0) });
        });
    }
    await t.test('rowsOnly returns the same rows and total, without the summary', async () => {
        for (const f of [{}, { sort: 'name', dir: 'asc' }, { sort: 'status', dir: 'desc', q: 'amit' }, { source: 'BOTH' }] as F[]) {
            const args = { ...f, activeSince: activeSince.toISOString(), limit: '9', offset: '9' };
            const full = await listCustomers(prisma, parseCustomerListQuery(args));
            const rows: any = await listCustomers(prisma, parseCustomerListQuery({ ...args, rowsOnly: '1' }));
            assert.deepEqual(rows.items.map((r: any) => r.id), full.items.map((r: any) => r.id), JSON.stringify(f));
            assert.equal(rows.total, full.total);
            assert.equal(rows.rowsOnly, true);
            assert.equal(rows.summary, undefined);
        }
    });
    await t.test('invalid input is rejected', () => {
        for (const bad of [{ limit: '0' }, { limit: '101' }, { status: 'X' }, { source: 'MAIN' }, { sort: 'password' }, { dateField: 'lastCallDate' }, { activeSince: 'x' }, { activeSince: '' }]) assert.throws(() => parseCustomerListQuery({ limit: '5', activeSince: new Date().toISOString(), ...bad }), /Invalid/, JSON.stringify(bad));
    });
});
