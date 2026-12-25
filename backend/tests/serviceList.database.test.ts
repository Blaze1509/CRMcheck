import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { listDeliveredServiceIds, listServices, parseServiceListQuery } from '../src/services/serviceList.js';

// A01 oracle for carry-in: union of all pages equals the full list filtered with CarryInService.jsx's own rules,
// plus counters, user dropdown and "select all" ids. Runs only on the owned disposable cluster.
test('A01 carry-in: paged API equals the legacy list filtered by the page rules', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const statuses = ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'];
    const base = new Date('2026-11-01T00:00:00.000Z').getTime();
    for (let i = 0; i < 120; i++) {
        const status = statuses[i % 3]!;
        await prisma.carryInService.create({ data: {
            customerName: `customer ${['asha', 'bina', 'chirag'][i % 3]} ${i}`, phone: `8800${String(i).padStart(4, '0')}`, category: ['laptop', 'printer'][i % 2]!,
            serviceDescription: i % 6 ? `issue ${i}${i % 10 === 0 ? ' urgent' : ''}` : null, status, createdBy: ['sl-host', 'Share Link', 'sl-eng'][i % 3]!,
            createdAt: new Date(base + (i % 30) * 3600_000),
            completedBy: status === 'PENDING' ? null : `sl-tech${i % 2}`, completedAt: status === 'PENDING' ? null : new Date(base + i * 7200_000),
            deliveredBy: status === 'COMPLETED_AND_COLLECTED' ? 'sl-desk' : null, deliveredAt: status === 'COMPLETED_AND_COLLECTED' ? new Date(base + i * 9000_000) : null,
        } });
    }
    const all = await prisma.carryInService.findMany({ orderBy: { createdAt: 'desc' } }); // legacy handler query
    // Page rule, verbatim semantics from CarryInService.jsx.
    type F = { q?: string; status?: string; category?: string; userType?: string; user?: string; dateField?: 'createdAt' | 'completedAt' | 'deliveredAt'; from?: string; to?: string };
    const pageRule = (s: any, f: F) => {
        if (f.q) { const q = f.q.toLowerCase(); if (!((s.customerName || '').toLowerCase().includes(q) || (s.phone || '').toLowerCase().includes(q) || (s.category || '').toLowerCase().includes(q) || (s.serviceDescription || '').toLowerCase().includes(q))) return false; }
        if (f.status && s.status !== f.status) return false;
        if (f.category && s.category !== f.category) return false;
        if (f.userType && f.user) {
            const field = { CREATED_BY: 'createdBy', COMPLETED_BY: 'completedBy', DELIVERED_BY: 'deliveredBy' }[f.userType]!;
            if (s[field] !== f.user) return false;
        }
        if (f.dateField && f.from && f.to) { const v = s[f.dateField]; if (!v) return false; const d = new Date(v); if (d < new Date(f.from) || d > new Date(f.to)) return false; }
        return true;
    };
    const pageAll = async (f: F) => {
        const rows: any[] = []; let offset = 0; let first: any;
        for (;;) {
            const page = await listServices(prisma, parseServiceListQuery({ ...f, limit: '9', offset: String(offset) }));
            first ??= page; rows.push(...page.items); offset += 9;
            if (offset >= page.total) break;
        }
        return { rows, first };
    };
    const filters: F[] = [{}, { q: 'URGENT' }, { q: '88000' }, { status: 'COMPLETED_AND_COLLECTED' }, { category: 'printer', q: 'bina' },
        { userType: 'COMPLETED_BY', user: 'sl-tech1' }, { userType: 'DELIVERED_BY', user: 'sl-desk', status: 'COMPLETED_AND_COLLECTED' },
        { dateField: 'completedAt', from: '2026-11-02T00:00:00.000Z', to: '2026-11-04T23:59:59.999Z' }, { dateField: 'deliveredAt', from: '2026-11-01T00:00:00.000Z', to: '2026-11-30T23:59:59.999Z', q: 'issue' }];
    const expectedUsers = [...new Set(all.flatMap(s => [s.createdBy, s.completedBy, s.deliveredBy]).filter(u => u && u !== 'Share Link'))].sort();
    for (const f of filters) {
        await t.test(JSON.stringify(f), async () => {
            const expected = all.filter(s => pageRule(s, f));
            const { rows, first } = await pageAll(f);
            const ids = rows.map(r => r.id);
            assert.equal(new Set(ids).size, ids.length, 'no duplicates');
            assert.deepEqual(ids.sort((a, b) => a - b), expected.map(s => s.id).sort((a, b) => a - b), 'same rows, no gaps');
            assert.equal(first.total, expected.length);
            assert.deepEqual(first.counts, { ALL: all.length, PENDING: all.filter(s => s.status === 'PENDING').length, COMPLETED_NOT_COLLECTED: all.filter(s => s.status === 'COMPLETED_NOT_COLLECTED').length, COMPLETED_AND_COLLECTED: all.filter(s => s.status === 'COMPLETED_AND_COLLECTED').length });
            assert.deepEqual(first.users, expectedUsers);
            assert.deepEqual([...first.deliveredIds].sort((a: number, b: number) => a - b), expected.filter(s => s.status === 'COMPLETED_AND_COLLECTED').map(s => s.id).sort((a, b) => a - b), 'select-all ids = delivered rows of the whole filtered set');
            const compact = await listServices(prisma, parseServiceListQuery({ ...f, limit: '9', compact: '1' } as any)) as any;
            assert.equal(compact.deliveredCount, first.deliveredIds.length);
            assert.equal(compact.deliveredIds, undefined);
            assert.deepEqual(await listDeliveredServiceIds(prisma, parseServiceListQuery({ ...f, limit: '1', idsOnly: '1' } as any)), first.deliveredIds);
        });
    }
    await t.test('default order equals the legacy order (createdAt desc, id tiebreak) and sorts page deterministically', async () => {
        const { rows } = await pageAll({});
        const legacy = [...all].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
        assert.deepEqual(rows.map(r => r.id), legacy.map(s => s.id));
        const key: Record<string, (s: any) => string> = { customer: s => s.customerName || '', phone: s => s.phone || '', category: s => s.category || '', description: s => s.serviceDescription || '', status: s => s.status || '', users: s => s.createdBy || '' };
        for (const [sort, get] of Object.entries(key)) for (const dir of ['asc', 'desc'] as const) {
            const expected = [...all].sort((a, b) => { const x = get(a), y = get(b); const c = x < y ? -1 : x > y ? 1 : 0; return (dir === 'asc' ? c : -c) || (dir === 'asc' ? a.id - b.id : b.id - a.id); });
            const page = await (async () => { const out: any[] = []; let offset = 0; for (;;) { const p = await listServices(prisma, parseServiceListQuery({ sort, dir, limit: '25', offset: String(offset) })); out.push(...p.items); offset += 25; if (offset >= p.total) return out; } })();
            assert.deepEqual(page.map(r => r.id), expected.map(s => s.id), `${sort} ${dir}`);
        }
    });
    await t.test('invalid paging input is rejected', () => {
        for (const bad of [{ limit: '0' }, { limit: '101' }, { status: 'X' }, { sort: 'password' }, { dateField: 'checkedAt' }, { userType: 'X' }, { from: 'not-a-date' }]) {
            assert.throws(() => parseServiceListQuery({ limit: '5', ...bad }), /Invalid/, JSON.stringify(bad));
        }
    });
});
