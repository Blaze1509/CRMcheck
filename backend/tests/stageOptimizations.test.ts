import test from 'node:test';
import assert from 'node:assert/strict';
import { withRetry } from '../src/config/database.js';
import { runStartupMaintenance } from '../src/server.js';
import { createOrdersController } from '../src/controllers/orders.controller.js';

const coded = (code: string, message = 'x') => Object.assign(new Error(message), { code });

// A16 — withRetry is a typed, bounded read retry.
test('A16: transient connection codes retry (bounded at 3 attempts); other errors fail immediately', async () => {
    let attempts = 0;
    assert.equal(await withRetry(async () => { if (++attempts < 3) throw coded('P1001'); return 'ok'; }), 'ok');
    assert.equal(attempts, 3);

    for (const error of [coded('P2024', 'Timed out fetching a new connection from the connection pool'), new Error('connection string invalid'), coded('P2002'), coded('42P01', 'relation does not exist')]) {
        let calls = 0;
        await assert.rejects(withRetry(async () => { calls++; throw error; }), error);
        assert.equal(calls, 1, `${error.message} must not retry`);
    }

    let exhausted = 0;
    await assert.rejects(withRetry(async () => { exhausted++; throw coded('P1017'); }), /x/);
    assert.equal(exhausted, 3);
});

// A14 — post-listen maintenance never rejects and runs both steps.
test('A14: startup maintenance logs failures, never rejects, and still runs the second step', async () => {
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => { errors.push(args[0]); };
    try {
        let cleaned = 0;
        await runStartupMaintenance({ user: { count: async () => { throw coded('P2010', 'boom'); } } }, async () => { cleaned++; });
        assert.equal(cleaned, 1);
        await runStartupMaintenance({ user: { count: async () => 3 } }, async () => { throw new Error('cleanup failed'); });
        assert.equal(errors.length, 2);
    } finally { console.error = original; }
});

// A31 — overlapped order validation reads keep the original error precedence.
function harness(prisma: any) {
    const controller = createOrdersController({ prisma, emitToAll: () => {} } as any);
    const res: any = { statusCode: 200, body: undefined, status(code: number) { this.statusCode = code; return this; }, json(body: unknown) { this.body = body; return this; } };
    const req: any = { user: { id: 1, username: 'host', role: 'HOST' }, body: { salesEntryId: 5, orderRemark: 'r', dispatchFrom: 'd', brandName: 'B' } };
    return { run: () => controller.postOrders(req, res), res };
}

test('A31: invalid brand wins over a missing or failing entry lookup, without an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    try {
        for (const entryLookup of [async () => null, async () => { throw new Error('entry query failed'); }]) {
            const { run, res } = harness({ brand: { findFirst: async () => null }, salesEntry: { findUnique: entryLookup }, order: { create: async () => { throw new Error('must not create'); } } });
            await run();
            assert.equal(res.statusCode, 400);
            assert.deepEqual(res.body, { error: 'Invalid or inactive brand' });
        }
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepEqual(unhandled, []);
    } finally { process.off('unhandledRejection', onUnhandled); }
});

test('A31: valid brand then missing entry is 404, entry failure is 500, brand failure propagates; both reads start together', async () => {
    let started = 0;
    const gate = { release: () => {} };
    const brandWait = new Promise<void>(resolve => { gate.release = resolve; });
    const missing = harness({ brand: { findFirst: async () => { started++; await brandWait; return { id: 1 }; } }, salesEntry: { findUnique: async () => { started++; return null; } }, order: {} });
    const pending = missing.run();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(started, 2, 'entry lookup does not wait for the brand check');
    gate.release();
    await pending;
    assert.equal(missing.res.statusCode, 404);

    const failing = harness({ brand: { findFirst: async () => ({ id: 1 }) }, salesEntry: { findUnique: async () => { throw new Error('entry query failed'); } }, order: {} });
    await failing.run();
    assert.equal(failing.res.statusCode, 500);

    const brandError = new Error('brand query failed');
    const brandFailing = harness({ brand: { findFirst: async () => { throw brandError; } }, salesEntry: { findUnique: async () => null }, order: {} });
    await assert.rejects(brandFailing.run(), brandError);
});
