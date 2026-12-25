import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { createCallsController } from '../src/controllers/calls.controller.js';
import { createCarryInController } from '../src/controllers/carryIn.controller.js';
import { createCustomersController } from '../src/controllers/customers.controller.js';
import { CALL_INSIGHT_FIELDS, listCallInsights } from '../src/services/callList.js';
import { CUSTOMER_INSIGHT_FIELDS, TOP_CUSTOMERS } from '../src/services/customerList.js';

// Oracle for the insight views (GET /calls?view=insights, GET /customers/directory?view=insights): the slim rows are
// exactly the legacy full list projected onto the analysed fields (same scope, same values, same JSON), and the real
// frontend computeInsights gives the same figures from either input. Owned disposable cluster only.
const frontendUtil = (file: string) => pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/src/utils', file)).href;
const json = (value: unknown) => JSON.parse(JSON.stringify(value));
// json() for the legacy lists; type() + send(text) for the views, whose body must be valid JSON on its own.
const respond = () => { const res: any = { status() { return this; }, type(value: string) { this.contentType = value; return this; }, json(body: unknown) { this.body = json(body); return this; }, send(text: string) { this.body = JSON.parse(text); return this; } }; return res; };
const decode = ({ fields, rows }: { fields: string[]; rows: unknown[][] }) => rows.map(row => Object.fromEntries(fields.map((field, index) => [field, row[index]])));
const project = (rows: any[], fields: readonly string[]) => rows.map(row => Object.fromEntries(fields.map(field => [field, row[field]])));

async function cluster(t: any) {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
    return prisma;
}

test('call insights view equals the legacy full list projected, per role scope', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const prisma = await cluster(t);
    const { computeInsights } = await import(frontendUtil('serviceInsights.js'));
    const now = Date.now();
    const statuses = ['PENDING', 'ASSIGNED', 'VISITED', 'COMPLETED'];
    for (let i = 0; i < 90; i++) {
        const status = statuses[i % 4]!;
        const assignedTo = [null, 'iv-eng1', 'iv-eng2'][i % 3]!;
        await prisma.call.create({ data: {
            customerName: `iv customer ${i}`, phone: `7811${String(i).padStart(4, '0')}`, problem: `problem ${i}`, address: 'x',
            category: ['laptop', 'printer', 'cctv'][i % 3]!, status, assignedTo, createdBy: ['iv-host', 'iv-eng1'][i % 2]!,
            createdAt: new Date(now - (i % 12) * 86400_000 - i * 60_000), callCount: (i % 5) + 1,
            dcRequired: i % 4 === 3, dcStatus: i % 4 === 3 ? (i % 8 === 3 ? 'PENDING' : 'COMPLETED') : null,
            completedBy: status === 'COMPLETED' ? (assignedTo || 'iv-host') : null, completedAt: status === 'COMPLETED' ? new Date(now - (i % 6) * 86400_000) : null,
        } });
    }
    const controller = createCallsController({ prisma } as any);
    // Empty scope: an engineer with no calls gets an empty list, not null.
    const empty = respond(); await controller.getCalls({ user: { id: 9, username: 'iv-nobody', role: 'ENGINEER' }, query: { view: 'insights' } } as any, empty);
    assert.deepEqual(empty.body, { fields: [...CALL_INSIGHT_FIELDS], rows: [] });
    assert.equal(empty.contentType, 'application/json');
    for (const user of [{ id: 1, username: 'iv-host', role: 'HOST' }, { id: 2, username: 'iv-admin', role: 'ADMIN' }, { id: 3, username: 'iv-eng1', role: 'ENGINEER' }]) {
        const legacyRes = respond(); await controller.getCalls({ user, query: {} } as any, legacyRes);
        const viewRes = respond(); await controller.getCalls({ user, query: { view: 'insights' } } as any, viewRes);
        assert.deepEqual(viewRes.body.fields, [...CALL_INSIGHT_FIELDS]);
        const slim = decode(viewRes.body);
        const expected = project(legacyRes.body, CALL_INSIGHT_FIELDS);
        const byJson = (rows: any[]) => rows.map(row => JSON.stringify(row)).sort();
        assert.deepEqual(byJson(slim), byJson(expected), `${user.role}: same calls, same values`);
        assert.ok(slim.length > 0);
        // The charts' figures (counts, tallies, averages, oldest open call) are identical from either input.
        const summary = (insights: any) => Object.fromEntries(Object.entries(insights).map(([key, value]) => [key,
            Array.isArray(value) && value.every(item => item && typeof item === 'object' && !Array.isArray(item)) ? value.length : key === 'oldestOpen' ? (value as any)?.customerName ?? null : value]));
        const sortTallies = (s: any) => ({ ...s, workload: [...s.workload].sort(), categoriesWeek: [...s.categoriesWeek].sort(), categoriesAll: [...s.categoriesAll].sort(), closers: [...s.closers].sort() });
        const at = new Date(now);
        assert.deepEqual(json(sortTallies(summary(computeInsights(slim, at)))), json(sortTallies(summary(computeInsights(legacyRes.body, at)))), `${user.role}: same insight figures`);
    }
    // Paged and legacy behaviour unchanged: limit still selects the page, no query still returns the full array.
    const plain = respond(); await controller.getCalls({ user: { id: 1, username: 'iv-host', role: 'HOST' }, query: {} } as any, plain);
    assert.ok(Array.isArray(plain.body) && 'problem' in plain.body[0]);
});

test('customer insights view equals the legacy directory projected, with full rows for the top customers', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const prisma = await cluster(t);
    const now = Date.now();
    for (let i = 0; i < 40; i++) {
        await prisma.customer.create({ data: {
            name: `iv person ${i}`, phone: `7922${String(i).padStart(4, '0')}`, email: i % 3 ? `iv${i}@example.invalid` : null, address: i % 2 ? `road ${i}` : null,
            outsideCalls: i % 4, carryInServices: i % 3, totalInteractions: (i % 4) + (i % 3) + (i === 7 ? 40 : 0),
            lastActivityDate: i % 9 === 0 ? null : new Date(now - (i % 15) * 86400_000), createdAt: new Date(now - i * 3 * 86400_000),
        } });
    }
    const controller = createCustomersController({ prisma } as any);
    const legacyRes = respond(); await controller.getCustomersDirectory({ query: {} } as any, legacyRes);
    const viewRes = respond(); await controller.getCustomersDirectory({ query: { view: 'insights' } } as any, viewRes);
    assert.deepEqual(viewRes.body.fields, [...CUSTOMER_INSIGHT_FIELDS]);
    const slim = decode(viewRes.body);
    const legacy = legacyRes.body as any[];
    const byId = (rows: any[]) => [...rows].sort((a, b) => a.id - b.id);
    assert.deepEqual(byId(slim), byId(project(legacy, CUSTOMER_INSIGHT_FIELDS)), 'same customers, same values');
    // Legacy order (lastActivityDate desc, PostgreSQL nulls first).
    const time = (row: any) => (row.lastActivityDate ? new Date(row.lastActivityDate).getTime() : Infinity);
    for (let i = 1; i < slim.length; i++) assert.ok(time(slim[i - 1]) >= time(slim[i]), 'legacy order');
    // Top customers: the page's rule over the slim rows picks exactly the ids whose full directory rows are included.
    const interactions = (row: any) => Number(row.totalInteractions) || 0;
    const pageTop = [...slim].sort((a, b) => interactions(b) - interactions(a)).filter(row => interactions(row) > 0).slice(0, TOP_CUSTOMERS);
    assert.deepEqual(byId(viewRes.body.top).map((row: any) => row.id), byId(pageTop).map(row => row.id));
    const legacyById = new Map(legacy.map(row => [row.id, row]));
    for (const full of viewRes.body.top) assert.deepEqual(full, legacyById.get(full.id), 'top rows are full directory rows');
});

test('workshop insights view gives the same received, repaired and waiting groups as the legacy full list', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const prisma = await cluster(t);
    const { insightRows, workshopInsights } = await import(frontendUtil('insightRows.js'));
    const to = new Date(), from = new Date(to.getTime() - 6.5 * 86400_000);
    const statuses = ['PENDING', 'COMPLETED_NOT_COLLECTED', 'COMPLETED_AND_COLLECTED'];
    const add = (i: number, status: string, createdAt: Date, completedAt: Date | null) => prisma.carryInService.create({ data: { customerName: `ws ${i}`, phone: `7933${String(i).padStart(4, '0')}`, category: 'laptop', status, createdBy: 'ws-host', createdAt, completedAt } });
    for (let i = 0; i < 60; i++) {
        const status = statuses[i % 3]!, createdAt = new Date(to.getTime() - (i % 20) * 86400_000 - i * 1000);
        await add(i, status, createdAt, status === 'PENDING' ? null : new Date(Math.min(to.getTime(), createdAt.getTime() + (i % 5) * 43200_000)));
    }
    // Exactly on, and one millisecond outside, each end of the range (this also catches a time-zone shift).
    for (const [i, at] of [from.getTime(), from.getTime() - 1, to.getTime(), to.getTime() + 1].entries()) await add(100 + i, 'PENDING', new Date(at), null);
    const controller = createCarryInController({ prisma } as any);
    const range = { from: from.toISOString(), to: to.toISOString() };
    const legacyRes = respond(); await controller.getCarryInServices({ query: {} } as any, legacyRes);
    const viewRes = respond(); await controller.getCarryInServices({ query: { view: 'insights', ...range } } as any, viewRes);
    const fields = ['status', 'createdAt', 'completedAt'];
    assert.deepEqual(viewRes.body.fields, fields);
    assert.equal(viewRes.contentType, 'application/json');
    const expected = workshopInsights(legacyRes.body, range), actual = workshopInsights(insightRows(viewRes.body), range);
    const sorted = (rows: any[]) => project(rows, fields).map(row => JSON.stringify(row)).sort();
    for (const group of ['received', 'completed', 'waiting']) {
        assert.ok(actual[group].length > 0);
        assert.deepEqual(sorted(actual[group]), sorted(expected[group]), group);
    }
    assert.ok(viewRes.body.rows.length < legacyRes.body.length, 'tickets outside the range are not sent');
    const missing: any = { ...respond(), status(code: number) { this.code = code; return this; } };
    await controller.getCarryInServices({ query: { view: 'insights' } } as any, missing);
    assert.equal(missing.code, 400);
});

test('compact call insights: recent rows plus settled totals add up to the full view', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const prisma = new PrismaClient({ datasources: { db: { url: process.env.MVC_TEST_DATABASE_URL! } }, log: [] });
    t.after(() => prisma.$disconnect());
    const day = 86_400_000, now = Date.now();
    for (let i = 0; i < 60; i++) {
        const createdAt = new Date(now - i * 2 * day);
        const completed = i % 5 !== 0;
        await prisma.call.create({ data: {
            customerName: `settled ${i}`, phone: `6600${i}`, problem: 'x', category: ['laptop', 'printer', 'cctv'][i % 3]!, createdBy: ['st-host', 'st-eng'][i % 2]!,
            assignedTo: [null, 'st-eng', 'st-other'][i % 3]!, status: completed ? 'COMPLETED' : 'PENDING', createdAt,
            completedAt: completed && i % 7 ? new Date(createdAt.getTime() + (i % 4 - 1) * day / 2) : null, dcRequired: i % 4 === 0, dcStatus: i % 4 ? null : i % 8 ? 'PENDING' : 'COMPLETED',
        } });
    }
    for (const user of [{ id: 1, username: 'st-host', role: 'HOST' }, { id: 2, username: 'st-eng', role: 'ENGINEER' }]) {
        const full = JSON.parse((await listCallInsights(prisma, user)).rowsJson) as any[][];
        const view = await listCallInsights(prisma, user, true);
        const recent = JSON.parse(view.rowsJson) as any[][];
        const left = new Map<string, number>();
        for (const row of full) { const key = JSON.stringify(row); left.set(key, (left.get(key) ?? 0) + 1); }
        for (const row of recent) { const key = JSON.stringify(row); left.set(key, left.get(key)! - 1); }
        const old = [...left].flatMap(([key, count]) => Array.from({ length: count }, () => JSON.parse(key) as any[]));
        assert.ok(old.length > 0, 'the fixture has settled calls');
        const groups = new Map<string, any>();
        for (const [status, assignedTo, createdAt, completedAt, dcRequired, dcStatus, , category] of old) {
            assert.equal(status, 'COMPLETED');
            assert.ok(Date.parse(createdAt) < now - 39 * day && (!completedAt || Date.parse(completedAt) < now - 39 * day) && !(dcRequired && dcStatus !== 'COMPLETED'));
            const group = groups.get(`${assignedTo}|${category}`) ?? { assignedTo, category, count: 0, resolved: 0, resolutionDays: 0 };
            const days = completedAt ? (Date.parse(completedAt) - Date.parse(createdAt)) / day : -1;
            group.count++; if (days >= 0) { group.resolved++; group.resolutionDays += days; }
            groups.set(`${assignedTo}|${category}`, group);
        }
        const sorted = (rows: any[]) => rows.map(g => ({ ...g, resolutionDays: +g.resolutionDays.toFixed(6) })).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
        assert.deepEqual(sorted(view.settled!), sorted([...groups.values()]));
    }
});
