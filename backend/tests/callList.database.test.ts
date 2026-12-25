import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createCallsController } from '../src/controllers/calls.controller.js';
import { listCalls, listCompletedCallIds, listDcCalls, parseCallListQuery, parseDcListQuery } from '../src/services/callList.js';

// A01 oracle for calls: per role, union of pages = legacy GET /calls filtered by Dashboard.jsx rules; counters,
// user dropdown, select-all ids and Profile counters equal the page computations. Owned disposable cluster only.
test('A01 calls: paged API equals the legacy list filtered by the dashboard rules', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const statuses = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED'];
    const base = new Date('2026-11-01T00:00:00.000Z').getTime();
    const assignees = [null, '', 'cl-eng1', 'cl-eng2', 'cl-admin'];
    for (let i = 0; i < 140; i++) {
        const status = statuses[i % 4]!;
        const assignedTo = assignees[i % 5]!;
        await prisma.call.create({ data: {
            customerName: `client ${['ravi', 'sita', 'om'][i % 3]} ${i}`, phone: `7700${String(i).padStart(4, '0')}`, problem: i % 6 ? `problem ${i}` : 'screen broken',
            category: ['laptop', 'printer'][i % 2]!, status, assignedTo, assignedBy: assignedTo ? ['cl-host', 'Share Link'][i % 2]! : null,
            createdBy: ['cl-host', 'cl-eng1', 'cl-admin', 'Share Link'][i % 4]!, createdAt: new Date(base + (i % 50) * 3600_000),
            dcRequired: i % 3 === 0, dcStatus: i % 3 === 0 ? (i % 2 ? 'PENDING' : 'COMPLETED') : null, email: i % 5 ? `mail${i}@example.invalid` : null,
            completedBy: status === 'COMPLETED' ? (assignedTo || 'cl-host') : null, completedAt: status === 'COMPLETED' ? new Date(base + i * 5400_000) : null,
            engineerRemark: i % 3 ? `note ${i % 7}` : null, remark: i % 4 ? `done ${i % 5}` : null,
        } });
    }
    const sessions = [{ id: 1, username: 'cl-host', role: 'HOST' }, { id: 2, username: 'cl-admin', role: 'ADMIN' }, { id: 3, username: 'cl-eng1', role: 'ENGINEER' }];
    const legacy = async (user: any) => {
        const res: any = { status() { return this; }, json(b: unknown) { this.body = b; return this; } };
        await createCallsController({ prisma } as any).getCalls({ user, query: {} } as any, res);
        return res.body as any[];
    };
    type F = { tab?: string; q?: string; status?: string; category?: string; userType?: string; user?: string; dateField?: string; from?: string; to?: string };
    // Dashboard.jsx filteredCalls, verbatim semantics.
    const pageRule = (call: any, f: F, user: any) => {
        const eng = user.role === 'ENGINEER'; const tab = f.tab || 'ALL';
        let ok = true;
        if (tab === 'MY_CALLS' || tab === 'MY_CREATED') ok = call.createdBy === user.username;
        else if (tab === 'MY_TASKS' || tab === 'ASSIGNED_TO_ME') ok = call.assignedTo === user.username;
        else if (tab === 'ASSIGNED_AND_PENDING') ok = !!call.assignedTo && call.status !== 'COMPLETED';
        else if (tab === 'PENDING') ok = eng ? (call.assignedTo === user.username && call.status !== 'COMPLETED') : (!call.assignedTo && call.status !== 'COMPLETED');
        else if (tab === 'COMPLETED') ok = eng ? (call.assignedTo === user.username && call.status === 'COMPLETED') : call.status === 'COMPLETED';
        if (!ok) return false;
        if (f.q) { const q = f.q.toLowerCase(); if (![call.customerName, call.phone, call.category, call.problem].some(v => (v || '').toLowerCase().includes(q))) return false; }
        if (f.status && call.status !== f.status) return false;
        if (f.category && call.category !== f.category) return false;
        if (f.userType && f.user) { const field = ({ CREATED_BY: 'createdBy', ASSIGNED_BY: 'assignedBy', COMPLETED_BY: 'completedBy' } as any)[f.userType]; if (call[field] !== f.user) return false; }
        if (f.dateField && f.from && f.to) { const v = call[f.dateField]; if (!v) return false; const d = new Date(v); if (d < new Date(f.from) || d > new Date(f.to)) return false; }
        return true;
    };
    const pageAll = async (user: any, f: Record<string, string>) => {
        const rows: any[] = []; let offset = 0; let first: any;
        for (;;) { const p = await listCalls(prisma, user, parseCallListQuery({ ...f, limit: '11', offset: String(offset) })); first ??= p; rows.push(...p.items); offset += 11; if (offset >= p.total) return { rows, first }; }
    };
    const today = { todayFrom: '2026-11-01T00:00:00.000Z', todayTo: '2026-11-02T00:00:00.000Z' };
    const filters: F[] = [{}, { tab: 'MY_CALLS' }, { tab: 'MY_TASKS' }, { tab: 'ASSIGNED_TO_ME' }, { tab: 'ASSIGNED_AND_PENDING' }, { tab: 'PENDING' }, { tab: 'COMPLETED' },
        { q: 'SCREEN' }, { q: '77000' }, { status: 'VISITED', category: 'printer' }, { userType: 'ASSIGNED_BY', user: 'cl-host' }, { userType: 'COMPLETED_BY', user: 'cl-eng2' },
        { dateField: 'completedAt', from: '2026-11-02T00:00:00.000Z', to: '2026-11-05T23:59:59.999Z' }, { tab: 'PENDING', q: 'client', dateField: 'createdAt', from: '2026-11-01T00:00:00.000Z', to: '2026-11-01T12:00:00.000Z' }];
    for (const user of sessions) {
        const all = await legacy(user);
        const eng = user.role === 'ENGINEER';
        const mineRows = eng ? all.filter(c => c.assignedTo === user.username) : all;
        for (const f of filters) {
            await t.test(`${user.role} ${JSON.stringify(f)}`, async () => {
                const expected = all.filter(c => pageRule(c, f, user));
                const { rows, first } = await pageAll(user, { ...f, ...today } as any);
                const ids = rows.map(r => r.id);
                assert.equal(new Set(ids).size, ids.length, 'no duplicates');
                assert.deepEqual(ids, expected.map(c => c.id).sort((a, b) => a - b), 'same rows; default order = id ascending');
                assert.equal(first.total, expected.length);
                assert.deepEqual(first.completedIds, expected.filter(c => c.status === 'COMPLETED').map(c => c.id).sort((a, b) => a - b), 'select-all ids');
                const compact: any = await listCalls(prisma, user, parseCallListQuery({ ...f, ...today, limit: '11', compact: '1' } as any));
                assert.equal(compact.completedCount, first.completedIds.length);
                assert.equal(compact.completedIds, undefined);
                assert.deepEqual(await listCompletedCallIds(prisma, user, parseCallListQuery({ ...f, limit: '1', idsOnly: '1' } as any)), first.completedIds);
                const todayRows = mineRows.filter(c => new Date(c.createdAt) >= new Date(today.todayFrom) && new Date(c.createdAt) < new Date(today.todayTo));
                assert.deepEqual(first.counters, { total: mineRows.length, today: todayRows.length, pending: mineRows.filter(c => ['PENDING', 'ASSIGNED', 'VISITED'].includes(c.status)).length, completed: mineRows.filter(c => c.status === 'COMPLETED').length });
                assert.deepEqual(first.users, [...new Set(all.flatMap(c => [c.createdBy, c.assignedBy, c.completedBy]).filter(u => u && u !== 'Share Link'))].sort());
                assert.equal(first.scopeTotal, all.length);
                assert.deepEqual(first.mine, { created: all.filter(c => c.createdBy === user.username).length, assigned: all.filter(c => c.assignedTo === user.username).length, completed: all.filter(c => c.assignedTo === user.username && c.status === 'COMPLETED').length, pending: all.filter(c => c.assignedTo === user.username && c.status !== 'COMPLETED').length });
            });
        }
    }
    await t.test('every sort key pages deterministically (codepoint order, id tiebreak, missing text first ascending)', async () => {
        const user = sessions[0]!;
        const all = await legacy(user);
        const key: Record<string, (c: any) => string | number> = { customer: c => c.customerName || '', phone: c => c.phone || '', category: c => c.category || '', problem: c => c.problem || '', status: c => c.status || '', assignment: c => c.createdBy || '', date: c => new Date(c.createdAt).getTime(), engineerRemark: c => c.engineerRemark || '', completionRemark: c => c.remark || '' };
        for (const [sort, get] of Object.entries(key)) for (const dir of ['asc', 'desc'] as const) {
            const expected = [...all].sort((a, b) => { const x = get(a), y = get(b); const c = x < y ? -1 : x > y ? 1 : 0; return (dir === 'asc' ? c : -c) || (dir === 'asc' ? a.id - b.id : b.id - a.id); });
            const { rows } = await pageAll(user, { sort, dir });
            assert.deepEqual(rows.map(r => r.id), expected.map(c => c.id), `${sort} ${dir}`);
        }
    });
    await t.test('DC page equals the legacy DC list filtered by DCPage rules', async () => {
        const res: any = { status() { return this; }, json(b: unknown) { this.body = b; return this; } };
        await createCallsController({ prisma } as any).getCallsDc({ user: sessions[0], query: {} } as any, res);
        const all = res.body as any[];
        assert.ok(all.length > 20);
        for (const f of [{}, { tab: 'PENDING' }, { tab: 'COMPLETED' }, { q: 'MAIL1' }, { q: '77000', tab: 'PENDING' }] as Array<Record<string, string>>) {
            const expected = all.filter(c => (!f.tab || c.dcStatus === f.tab) && (!f.q || [c.customerName, c.phone, c.email].some(v => v?.toLowerCase().includes(f.q!.toLowerCase()))));
            const rows: any[] = []; let offset = 0; let first: any;
            for (;;) { const p = await listDcCalls(prisma, parseDcListQuery({ ...f, limit: '7', offset: String(offset) })); first ??= p; rows.push(...p.items); offset += 7; if (offset >= p.total) break; }
            assert.deepEqual(rows.map(r => r.id).sort((a, b) => a - b), expected.map(c => c.id).sort((a, b) => a - b), JSON.stringify(f));
            assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
            assert.deepEqual(first.counts, { ALL: all.length, PENDING: all.filter(c => c.dcStatus === 'PENDING').length, COMPLETED: all.filter(c => c.dcStatus === 'COMPLETED').length });
        }
        const ordered: any[] = []; let offset = 0;
        for (;;) { const p = await listDcCalls(prisma, parseDcListQuery({ limit: '9', offset: String(offset) })); ordered.push(...p.items); offset += 9; if (offset >= p.total) break; }
        const key = (c: any) => c.completedAt ? new Date(c.completedAt).getTime() : Number.POSITIVE_INFINITY;
        assert.deepEqual(ordered.map(c => c.id), [...all].sort((a, b) => key(b) - key(a) || b.id - a.id).map(c => c.id), 'completedAt desc, nulls first, id tiebreak');
        assert.throws(() => parseDcListQuery({ limit: '5', tab: 'X' }), /Invalid/);
    });

    await t.test('invalid paging input is rejected with 400', async () => {
        for (const bad of [{ limit: '0' }, { limit: '101' }, { tab: 'EVERYTHING' }, { status: 'X' }, { sort: 'password' }, { dateField: 'visitedAt' }, { userType: 'X' }, { todayFrom: 'x' }]) {
            const res: any = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; } };
            await createCallsController({ prisma } as any).getCalls({ user: sessions[0], query: { limit: '5', ...bad } } as any, res);
            assert.equal(res.statusCode, 400, JSON.stringify(bad));
        }
    });
});
