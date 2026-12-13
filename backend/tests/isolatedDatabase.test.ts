import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { serializable } from '../src/repositories/transaction.js';
import { createCallWithCustomer, createServiceWithCustomer } from '../src/services/interactions.js';
import { createOrdersService } from '../src/services/orders.service.js';
import { createUsersService } from '../src/services/users.service.js';
import { createBrandsService } from '../src/services/brands.service.js';
import { createCallsService } from '../src/services/calls.service.js';
import { verifyHostCredential } from '../src/services/auth/accountVerification.js';
import { customerHistory } from '../src/services/customerHistory.js';
import { spawn } from 'node:child_process';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// The isolated harness compiles into an ignored per-run directory (MVC_DIST_DIR) so tracked backend/dist stays untouched.
const compiled = (file: string) => (process.env.MVC_DIST_DIR ? pathToFileURL(path.join(process.env.MVC_DIST_DIR, file)) : new URL(`../dist/${file}`, import.meta.url)).href;

test('disposable PostgreSQL preserves transactions, concurrency, guards, history and report fixtures', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw, 'Use npm run test:isolated-db; no application DATABASE_URL fallback is permitted');
    const url = new URL(raw);
    assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
    assert.ok(url.pathname.startsWith('/mvc_migration_'));
    assert.ok(process.env.MVC_TEST_RUN_ID);
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    // Disconnect after every subtest has finished. On Node 24 t.test() returns undefined (subtests are awaited by
    // the runner, not by `await t.test()`), so a finally block here would disconnect while subtests still run.
    t.after(() => prisma.$disconnect());
    try {
        const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
        assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID, 'Refuse writes outside the owned disposable cluster');
        const password = await bcrypt.hash('isolated-fixture-only', 4);
        const host = await prisma.user.create({ data: { username: 'fixture-host', password, secretPassword: password, email: 'host@example.invalid', phone: '0000000001', role: 'HOST' } });
        const engineer = await prisma.user.create({ data: { username: 'fixture-engineer', password, secretPassword: password, email: 'engineer@example.invalid', phone: '0000000002', role: 'ENGINEER' } });
        const actor = { id: host.id, username: host.username, role: host.role };
        const stamp = new Date('2026-12-12T06:00:00.000Z');
        const entry = await prisma.salesEntry.create({ data: { firmName: 'Fixture Firm', gstNo: '24AAAAA0000A1Z5', contactPerson1Name: 'Fixture Contact', contactPerson1Number: '0000000003', address: 'Fixture Address', pincode: '000000', city: 'Fixture City', createdBy: host.username, createdById: host.id, createdAt: stamp } });
        await prisma.salesLog.createMany({ data: [
            { salesEntryId: entry.id, logType: 'VISIT', loggedBy: host.username, loggedById: host.id, loggedAt: stamp },
            { salesEntryId: entry.id, logType: 'CALL', callType: 'OUTGOING', loggedBy: host.username, loggedById: host.id, loggedAt: new Date(stamp.getTime() + 1000) },
        ] });
        await prisma.brand.create({ data: { name: 'Fixture Brand' } });

        await t.test('a thrown write transaction rolls back real persisted state', async () => {
            await assert.rejects(serializable(prisma, async tx => {
                await tx.customer.create({ data: { name: 'Rollback Fixture', phone: '0000000099' } });
                throw new Error('fixture rollback');
            }), /fixture rollback/);
            assert.equal(await prisma.customer.count({ where: { phone: '0000000099' } }), 0);
        });

        await t.test('concurrent interaction upserts share one customer and retain atomic counters', async () => {
            await Promise.all([1, 2].map(i => createCallWithCustomer(prisma, { customerName: 'Fixture Customer', phone: '0000000010', problem: `Fixture ${i}`, category: 'Fixture', status: 'PENDING', createdBy: host.username, createdAt: stamp })));
            await createServiceWithCustomer(prisma, { customerName: 'Fixture Customer', phone: '0000000010', category: 'Fixture', createdBy: host.username, createdAt: stamp });
            const customer = await prisma.customer.findUniqueOrThrow({ where: { phone: '0000000010' } });
            assert.equal(customer.outsideCalls, 2); assert.equal(customer.carryInServices, 1); assert.equal(customer.totalInteractions, 3);
            const history = await customerHistory(prisma, actor, String(customer.id), { limit: '1' });
            assert.equal(history.calls.length, 1); assert.equal(history.services.length, 1); assert.ok(history.nextCallCursor);
        });

        await t.test('racing order completion permits one winner and retains state guards', async () => {
            const order = await prisma.order.create({ data: { salesEntryId: entry.id, orderRemark: 'Fixture Order', status: 'BILLED', brandName: 'Fixture Brand', createdBy: host.username, createdById: host.id } });
            const service = createOrdersService(prisma);
            const results = await Promise.allSettled([service.completeOrder(order.id, 'first fixture', actor), service.completeOrder(order.id, 'second fixture', actor)]);
            assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
            assert.equal(results.filter(r => r.status === 'rejected').length, 1);
            const row = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
            assert.equal(row.status, 'COMPLETED'); assert.equal(row.completedBy, host.username);
            await assert.rejects(service.cancelOrder(order.id, actor), (error: any) => error.status === 400);
        });

        await t.test('protected cancelled-order reversion checks credentials and writes hold atomically', async () => {
            const order = await prisma.order.create({ data: { salesEntryId: entry.id, orderRemark: 'Fixture Cancelled', status: 'CANCELLED', brandName: 'Fixture Brand', createdBy: host.username, createdById: host.id, cancelledBy: host.username, cancelledAt: stamp } });
            const verified = await verifyHostCredential(prisma, host.id, 'isolated-fixture-only');
            const reverted = await createOrdersService(prisma).revertOrder(order.id, verified, 'ON_HOLD', ' fixture hold ', actor);
            assert.equal(reverted.status, 'ON_HOLD'); assert.equal(reverted.cancelledAt, null); assert.equal(reverted.holds.length, 1); assert.equal(reverted.holds[0]?.remark, 'fixture hold');
        });

        await t.test('product replacement failure restores previously deleted products', async () => {
            await prisma.brandProduct.create({ data: { brandName: 'Fixture Brand', code: 'KEEP', configuration: 'Fixture configuration' } });
            const service = createBrandsService(prisma);
            await assert.rejects(service.importProducts('Fixture Brand', 'replace', [{ brandName: 'Fixture Brand', code: null, configuration: 'Invalid fixture' }] as any));
            assert.equal(await prisma.brandProduct.count({ where: { brandName: 'Fixture Brand', code: 'KEEP' } }), 1);
            assert.equal(await service.importProducts('Fixture Brand', 'merge', [{ brandName: 'Fixture Brand', code: 'KEEP', configuration: 'Duplicate fixture' }]), 0);
        });

        await t.test('audit denial rolls back user unassignment and preserves reportable calls', async () => {
            const call = await prisma.call.create({ data: { customerName: 'Fixture Audit', phone: '0000000020', problem: 'Fixture', category: 'Fixture', status: 'PENDING', createdBy: host.username, assignedTo: engineer.username, assignedAt: stamp, createdAt: stamp } });
            await prisma.deletionHistory.create({ data: { deletedBy: engineer.id, deletedByName: engineer.username, callCount: 1 } });
            await assert.rejects(createUsersService(prisma).deleteUser(engineer.id), (error: any) => error.status === 409);
            assert.equal((await prisma.call.findUniqueOrThrow({ where: { id: call.id } })).assignedTo, engineer.username);
            await prisma.call.update({ where: { id: call.id }, data: { status: 'COMPLETED', completedBy: engineer.username, completedAt: new Date(stamp.getTime() + 7200000) } });
        });

        await t.test('bulk deletion commits its audit while retaining current counter semantics', async () => {
            const customer = await prisma.customer.findUniqueOrThrow({ where: { phone: '0000000010' } });
            const selected = await prisma.call.findMany({ where: { customerId: customer.id }, take: 1 });
            await prisma.call.updateMany({ where: { id: { in: selected.map(call => call.id) } }, data: { status: 'COMPLETED', dcRequired: false } });
            await createCallsService(prisma).deleteCompletedCalls(selected, actor);
            assert.equal(await prisma.call.count({ where: { id: selected[0]!.id } }), 0);
            assert.equal(await prisma.deletionHistory.count({ where: { deletedBy: host.id, callCount: 1 } }), 1);
            assert.equal((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).totalInteractions, 3, 'Existing deletion does not decrement stored counters');
        });

        await t.test('compiled executable initializes the owned database, serves probes and runs its shutdown hook', { timeout: 15000 }, async () => {
            const port = await new Promise<number>((resolve, reject) => {
                const reservation = net.createServer(); reservation.once('error', reject);
                reservation.listen(0, '127.0.0.1', () => { const chosen = (reservation.address() as AddressInfo).port; reservation.close(() => resolve(chosen)); });
            });
            // Fixture-only bind restriction and IPC bridge; the actual compiled entry/bootstrap executes unchanged.
            const source = `import { Server } from 'node:http';
                const listen = Server.prototype.listen;
                Server.prototype.listen = function (...args) { if (typeof args[0] === 'number' && typeof args[1] !== 'string') args.splice(1, 0, '127.0.0.1'); return listen.apply(this, args); };
                process.on('message', command => { if (command === 'stop') process.emit('SIGTERM'); });
                await import(${JSON.stringify(compiled('index.js'))});`;
            const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
                cwd: new URL('../', import.meta.url), windowsHide: true, timeout: 10000, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
                env: { ...process.env, DATABASE_URL: raw, PORT: String(port), JWT_SECRET: 'isolated-startup-only-signing-key-32-chars', NODE_ENV: 'test', KEEP_ALIVE_INTERVAL: '0', EMAIL_USER: 'fixture@example.invalid', EMAIL_PASS: 'fixture-only', SPECIAL_ADMIN_USERNAME: 'fixture-admin', SPECIAL_ADMIN_PASSWORD: 'fixture-only', SPECIAL_ADMIN_SECRET: 'fixture-only', SPECIAL_ADMIN_EMAIL: 'fixture@example.invalid' },
            });
            let output = '';
            child.stdout!.on('data', chunk => { output += chunk; }); child.stderr!.on('data', chunk => { output += chunk; });
            const exited = new Promise<number | null>((resolve, reject) => { child.once('exit', resolve); child.once('error', reject); });
            try {
                let ready = false;
                for (let attempt = 0; attempt < 80; attempt++) {
                    if (child.exitCode !== null) throw new Error('Compiled bootstrap exited early: ' + output);
                    try { ready = (await fetch(`http://127.0.0.1:${port}/live`)).status === 200; } catch {}
                    if (ready) break;
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
                assert.ok(ready, output);
                const health = await fetch(`http://127.0.0.1:${port}/health`);
                assert.equal(health.status, 200); assert.equal((await health.json() as any).status, 'ok');
                assert.ok(output.includes('Server running on port'), output);
                child.send('stop');
                assert.equal(await exited, 0, output);
                assert.ok(output.includes('Database disconnected'), output);
            } finally { if (child.exitCode === null) child.kill(); }
        });

        await t.test('failed compiled startup releases timers, sockets, database and its own process hooks', { timeout: 15000 }, async () => {
            const source = `import assert from 'node:assert/strict';
                const events = ['SIGINT','SIGTERM','uncaughtException','unhandledRejection'];
                const initial = events.map(event => process.listenerCount(event));
                const { startServer } = await import(${JSON.stringify(compiled('server.js'))});
                await assert.rejects(startServer(), /KEEP_ALIVE_INTERVAL/);
                assert.deepEqual(events.map(event => process.listenerCount(event)), initial);
                console.log('Failed startup resources released');`;
            const child = spawn(process.execPath, ['--input-type=module', '-e', source], {
                cwd: new URL('../', import.meta.url), windowsHide: true, timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'],
                env: { ...process.env, DATABASE_URL: raw, PORT: '0', JWT_SECRET: 'isolated-startup-failure-signing-key-32-chars', NODE_ENV: 'test', KEEP_ALIVE_INTERVAL: '1', EMAIL_USER: 'fixture@example.invalid', EMAIL_PASS: 'fixture-only' },
            });
            let output = '';
            child.stdout!.on('data', chunk => { output += chunk; }); child.stderr!.on('data', chunk => { output += chunk; });
            try {
                const code = await new Promise<number | null>((resolve, reject) => { child.once('close', resolve); child.once('error', reject); });
                assert.equal(code, 0, output);
                assert.ok(output.includes('Failed startup resources released'), output);
            } finally { if (child.exitCode === null) child.kill(); }
        });
    } finally { /* prisma.$disconnect() runs in t.after */ }
});
