import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedDatabaseRead } from '../src/utils/boundedDatabaseRead.js';
import { listCalls, parseCallListQuery } from '../src/services/callList.js';
import { databaseConnectionUrl } from '../src/config/databaseConnection.js';

test('call read budget is shared across requests and recovers after failures', async () => {
    const client = {};
    let active = 0, peak = 0, completed = 0;
    const results = await Promise.allSettled(Array.from({ length: 18 }, (_, i) => boundedDatabaseRead(client, async () => {
        active++; peak = Math.max(active, peak);
        await new Promise(resolve => setImmediate(resolve));
        active--; completed++;
        if (i === 2) throw new Error('fixture failure');
        return i;
    })));
    assert.equal(peak, 3);
    assert.equal(completed, 18);
    assert.equal(results.filter(result => result.status === 'rejected').length, 1);
    assert.equal(await boundedDatabaseRead(client, async () => 'recovered'), 'recovered');
});

test('Neon pool defaults avoid hardware-sized pools while preserving explicit configuration', () => {
    const defaults = new URL(databaseConnectionUrl('postgresql://test:fixture@sample.neon.tech/db?sslmode=require'));
    assert.equal(defaults.searchParams.get('connection_limit'), '5');
    assert.equal(defaults.searchParams.get('pool_timeout'), '20');
    assert.equal(defaults.searchParams.get('sslmode'), 'require');
    const explicit = new URL(databaseConnectionUrl('postgresql://test:fixture@sample.neon.tech/db?connection_limit=8&pool_timeout=7&connect_timeout=30'));
    assert.equal(explicit.searchParams.get('connection_limit'), '8');
    assert.equal(explicit.searchParams.get('pool_timeout'), '7');
    assert.equal(explicit.searchParams.get('connect_timeout'), '30');
    const local = new URL(databaseConnectionUrl('postgresql://test:fixture@localhost/db'));
    assert.equal(local.searchParams.has('connection_limit'), false);
});

test('overlapping call requests use seven queries each, bound concurrency and preserve response fields', async () => {
    let active = 0, peak = 0, queries = 0;
    const wait = async <T>(value: T) => {
        active++; queries++; peak = Math.max(peak, active);
        await new Promise(resolve => setImmediate(resolve));
        active--; return value;
    };
    const sql: any[] = [];
    const grouped: any[] = [];
    const prisma: any = {
        call: {
            count: () => wait(2),
            findMany: (args: any) => wait(args.select ? [{ id: 2 }] : [{ id: 1 }, { id: 2 }]),
            groupBy: (args: any) => { grouped.push(args); return wait([{ [args.by[0]]: 'worker' }, { [args.by[0]]: 'Share Link' }]); },
        },
        $queryRaw: (query: any) => { sql.push(query); return wait([{
            scopeTotal: 8, total: 4, today: 2, pending: 3, completed: 1,
            mineCreated: 2, mineAssigned: 4, mineCompleted: 1, minePending: 3,
        }]); },
    };
    const user = { id: 1, username: "worker'; DROP TABLE Call; --", role: 'ENGINEER' };
    const result = await Promise.all(Array.from({ length: 4 }, () => listCalls(prisma, user, parseCallListQuery({ limit: '5' }))));
    assert.equal(queries, 28);
    assert.equal(peak, 3);
    assert.deepEqual(result[0]!.counters, { total: 4, today: 2, pending: 3, completed: 1 });
    assert.deepEqual(result[0]!.mine, { created: 2, assigned: 4, completed: 1, pending: 3 });
    assert.deepEqual(result[0]!.users, ['worker']);
    assert.deepEqual(result[0]!.completedIds, [2]);
    assert.equal(result[0]!.scopeTotal, 8);
    assert.ok(sql[0].values.includes(user.username));
    assert.ok(!sql[0].strings.join('').includes(user.username));
    assert.ok(sql[0].strings.join('').includes('FALSE'), 'today count is zero when no day bounds are supplied');
    assert.deepEqual(grouped[0].where, { OR: [{ createdBy: user.username }, { assignedTo: user.username }] });
});
