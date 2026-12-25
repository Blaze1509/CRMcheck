import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { createSalesController } from '../src/controllers/sales.controller.js';
import { entryWithLogPage, listSalesEntries, parseLogPageQuery, parseSalesListQuery } from '../src/services/salesList.js';
// The browser's own activity index is the oracle for A04.
// @ts-ignore -- plain JS module from the frontend
import { buildSalesActivityIndex } from '../../frontend/src/utils/salesActivity.js';

test('A01/A04 sales: paged API equals SalesDashboard computed from all entries and all logs', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);

    const base = new Date('2026-11-01T00:00:00.000Z').getTime();
    const execs = ['sx-ravi', 'sx-mona', 'sx-host'];
    for (let i = 0; i < 90; i++) {
        const entry = await prisma.salesEntry.create({ data: {
            firmName: `trader ${['alpha', 'beta', 'gamma'][i % 3]} ${i}`, gstNo: `SXGST${String(i).padStart(9, '0')}`,
            contactPerson1Name: `contact ${['asha', 'bharat'][i % 2]}`, contactPerson1Number: `98${String(i).padStart(8, '0')}`,
            contactPerson2Name: i % 4 ? null : 'second kiran', accountContactName: i % 5 ? null : 'accounts neha', accountContactNumber: i % 5 ? null : `77${String(i).padStart(8, '0')}`,
            address: 'a', pincode: '000000', city: ['surat', 'rajkot', 'vapi'][i % 3]!, area: i % 7 ? `zone ${i % 4}` : null,
            createdBy: execs[i % 3]!, createdAt: new Date(base + (i % 20) * 86400_000),
        } });
        for (let k = 0; k < i % 6; k++) {
            await prisma.salesLog.create({ data: { salesEntryId: entry.id, logType: k % 2 ? 'CALL' : 'VISIT', callType: k % 2 ? 'OUTGOING' : null, loggedBy: execs[(i + k) % 3]!, loggedAt: new Date(base + ((i + k * 3) % 25) * 86400_000 + k * 3600_000) } });
        }
    }
    const legacyEntries = await (async () => { const r: any = { status() { return this; }, json(b: unknown) { this.body = b; return this; } }; await createSalesController({ prisma } as any).getSalesEntries({ query: {} } as any, r); return r.body as any[]; })();
    const logs = await prisma.salesLog.findMany({ select: { id: true, salesEntryId: true, logType: true, loggedBy: true, loggedAt: true }, orderBy: { loggedAt: 'desc' } });
    const local = (d: string, end: boolean) => { const x = new Date(d); x.setHours(end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0); return x; };

    type F = { field?: string; q?: string; city?: string; area?: string; entryFilter?: string; exec?: string; startDate?: string; endDate?: string };
    const NAME_FIELDS = ['firmName', 'contactPerson1Name', 'contactPerson2Name', 'accountContactName', 'city', 'createdBy'];
    // SalesDashboard.jsx rules, verbatim semantics.
    const expectedFor = (f: F) => {
        const field = f.field || 'firmName'; const entryFilter = f.entryFilter || 'ALL'; const exec = f.exec || 'ALL';
        const activity = buildSalesActivityIndex(logs, { entryFilter, salesExecutiveFilter: exec, startDate: f.startDate || '', endDate: f.endDate || '' });
        const matchesSearch = (e: any) => {
            if (!f.q) return true; const q = f.q.toLowerCase();
            if (field === 'anyName') return [e.contactPerson1Name, e.contactPerson2Name, e.accountContactName].filter(Boolean).some((n: string) => n.toLowerCase().includes(q));
            if (field === 'anyNumber') return [e.contactPerson1Number, e.contactPerson2Number, e.accountContactNumber].filter(Boolean).some((n: string) => n.toLowerCase().startsWith(q));
            const v = e[field]; if (!v) return false; return NAME_FIELDS.includes(field) ? v.toLowerCase().includes(q) : v.toLowerCase().startsWith(q);
        };
        const dateActive = f.startDate || f.endDate;
        const inRange = (d: any) => { if (!d) return false; const x = new Date(d); if (f.startDate && x < local(f.startDate, false)) return false; if (f.endDate && x > local(f.endDate, true)) return false; return true; };
        const rows = legacyEntries.filter(e => {
            if (entryFilter === 'CREATED_BY' || entryFilter === 'ALL') { if (exec !== 'ALL' && e.createdBy !== exec) return false; if (dateActive && !inRange(e.createdAt)) return false; }
            if (entryFilter === 'VISITED_BY' && !activity.get(e.id)?.visitMatches) return false;
            if (entryFilter === 'CALLED_BY' && !activity.get(e.id)?.callMatches) return false;
            if (!matchesSearch(e)) return false;
            if (f.city && e.city !== f.city) return false;
            if (f.area && e.area !== f.area) return false;
            return true;
        });
        const count = (id: number, type: string) => activity.get(id)?.[type === 'VISIT' ? 'visitCount' : 'callCount'] || 0;
        return { rows, activity, count, stats: { totalEntries: rows.length, totalVisits: rows.reduce((s, e) => s + (e.visitCount || 0), 0), totalCalls: rows.reduce((s, e) => s + (e.callCount || 0), 0), filteredVisits: rows.reduce((s, e) => s + count(e.id, 'VISIT'), 0), filteredCalls: rows.reduce((s, e) => s + count(e.id, 'CALL'), 0) } };
    };
    const filters: F[] = [{}, { q: 'ALPHA' }, { field: 'gstNo', q: 'sxgst00000001' }, { field: 'anyName', q: 'kiran' }, { field: 'anyNumber', q: '77' }, { city: 'surat', area: 'zone 1' },
        { entryFilter: 'CREATED_BY', exec: 'sx-mona' }, { entryFilter: 'ALL', startDate: '2026-11-05', endDate: '2026-11-09' }, { entryFilter: 'VISITED_BY' }, { entryFilter: 'VISITED_BY', exec: 'sx-ravi' },
        { entryFilter: 'CALLED_BY', exec: 'sx-host', startDate: '2026-11-03' }, { entryFilter: 'CREATED_BY', exec: 'sx-ravi', endDate: '2026-11-12', q: 'trader' }, { entryFilter: 'VISITED_BY', startDate: '2026-11-10', endDate: '2026-11-15', city: 'rajkot' }];
    for (const f of filters) {
        await t.test(JSON.stringify(f), async () => {
            const expected = expectedFor(f);
            const query: Record<string, string> = { ...(f.field ? { field: f.field } : {}), ...(f.q ? { q: f.q } : {}), ...(f.city ? { city: f.city } : {}), ...(f.area ? { area: f.area } : {}), ...(f.entryFilter ? { entryFilter: f.entryFilter } : {}), ...(f.exec ? { exec: f.exec } : {}), ...(f.startDate ? { from: local(f.startDate, false).toISOString() } : {}), ...(f.endDate ? { to: local(f.endDate, true).toISOString() } : {}) };
            const rows: any[] = []; let offset = 0; let first: any;
            for (;;) { const p = await listSalesEntries(prisma, parseSalesListQuery({ ...query, limit: '8', offset: String(offset), ...(offset === 0 ? { withOptions: '1' } : {}) })); first ??= p; rows.push(...p.items); offset += 8; if (offset >= p.total) break; }
            assert.deepEqual(rows.map(r => r.id), expected.rows.map(e => e.id), 'same rows, legacy order (createdAt desc, id desc)');
            assert.deepEqual(first.stats, expected.stats, 'stat cards');
            assert.equal(first.scopeTotal, legacyEntries.length, 'export-all count');
            for (const row of rows) {
                const legacy = expected.rows.find(e => e.id === row.id);
                for (const key of ['visitCount', 'callCount', 'lastLogType']) assert.equal(row[key], legacy[key], `${key} #${row.id}`);
                for (const key of ['lastVisitDate', 'lastCallDate', 'lastLoggedAt']) assert.equal(row[key] ? new Date(row[key]).getTime() : null, legacy[key] ? new Date(legacy[key]).getTime() : null, `${key} #${row.id}`);
                assert.deepEqual(row.activity, { visitCount: expected.count(row.id, 'VISIT'), callCount: expected.count(row.id, 'CALL') }, `activity #${row.id}`);
            }
            assert.deepEqual(first.cities, [...new Set(legacyEntries.map(e => e.city))].sort());
            assert.deepEqual(first.areas, [...new Set(legacyEntries.filter(e => !f.city || e.city === f.city).map(e => e.area).filter(Boolean))].sort());
            assert.deepEqual(first.creators, [...new Set(legacyEntries.map(e => e.createdBy).filter(Boolean))].sort());
            const field = f.field || 'firmName';
            assert.equal((await listSalesEntries(prisma, parseSalesListQuery({ ...query, limit: '1' })) as { options?: unknown }).options, undefined, 'options only on request');
            assert.deepEqual(first.options, ['anyName', 'anyNumber'].includes(field) ? [] : [...new Set(legacyEntries.map(e => e[field]).filter(Boolean))].sort());
            const suggested: any = await listSalesEntries(prisma, parseSalesListQuery({ ...query, limit: '1', withOptions: '1', suggest: '1' }));
            const contains = ['firmName'].includes(field);
            const matching = first.options.filter((v: string) => !f.q || (contains ? v.toLowerCase().includes(f.q.toLowerCase()) : v.toLowerCase().startsWith(f.q.toLowerCase())));
            assert.ok(suggested.options.length === Math.min(50, matching.length) && suggested.options.every((v: string) => matching.includes(v)), 'suggestions');
            assert.equal(suggested.optionsPartial, Boolean(f.q) || matching.length >= 50);
        });
    }
    await t.test('A09: cursor pages of an entry history equal the legacy full history', async () => {
        const entry = legacyEntries[0];
        const same = new Date('2026-11-20T10:00:00.000Z');
        for (let k = 0; k < 23; k++) await prisma.salesLog.create({ data: { salesEntryId: entry.id, logType: k % 2 ? 'CALL' : 'VISIT', loggedBy: 'sx-ravi', loggedAt: k % 5 === 0 ? same : new Date(same.getTime() - k * 60000) } });
        const r: any = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; } };
        await createSalesController({ prisma } as any).getSalesEntriesId({ params: { id: String(entry.id) }, query: {} } as any, r);
        const legacyLogs = r.body.logs as any[];
        const paged: any[] = []; let cursor: number | undefined; let pages = 0;
        do { const p: any = await entryWithLogPage(prisma, entry.id, parseLogPageQuery({ logLimit: '6', ...(cursor ? { logCursor: String(cursor) } : {}) })); paged.push(...p.logs); cursor = p.nextLogCursor ?? undefined; pages++; } while (cursor);
        assert.equal(new Set(paged.map(l => l.id)).size, paged.length, 'no duplicates');
        assert.deepEqual(paged.map(l => l.id).sort((a, b) => a - b), legacyLogs.map(l => l.id).sort((a, b) => a - b), 'complete history reachable');
        for (let i = 1; i < paged.length; i++) assert.ok(new Date(paged[i - 1].loggedAt) >= new Date(paged[i].loggedAt), 'newest first');
        assert.equal(pages, Math.ceil(legacyLogs.length / 6));
        assert.equal(await entryWithLogPage(prisma, 99999999, parseLogPageQuery({ logLimit: '5' })), null);
        for (const bad of [{ logLimit: '0' }, { logLimit: '101' }, { logLimit: '5', logCursor: 'x' }]) assert.throws(() => parseLogPageQuery(bad), /Invalid/);
    });

    await t.test('invalid input is rejected', () => {
        for (const bad of [{ limit: '0' }, { limit: '101' }, { field: 'password' }, { entryFilter: 'X' }, { from: 'x' }]) assert.throws(() => parseSalesListQuery({ limit: '5', ...bad }), /Invalid/, JSON.stringify(bad));
    });
});
