import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { createCallsController } from '../src/controllers/calls.controller.js';
import { createCallsService } from '../src/services/calls.service.js';
import { enqueueEmail, outboxMessageId, processOutbox, OUTBOX_LEASE_MS, OUTBOX_MAX_ATTEMPTS } from '../src/services/emailOutbox.js';

// A12 on a real (owned, disposable) PostgreSQL. No real recipients: transports are in-memory fakes.
test('A12 durable email outbox', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [] });
    t.after(() => prisma.$disconnect());
    const marker = await prisma.$queryRaw<Array<{ fixture: string | null }>>`SELECT current_setting('mvc.fixture_id', true) AS fixture`;
    assert.equal(marker[0]?.fixture, process.env.MVC_TEST_RUN_ID);
    const previousFlag = process.env.EMAIL_OUTBOX;
    t.after(() => { if (previousFlag === undefined) delete process.env.EMAIL_OUTBOX; else process.env.EMAIL_OUTBOX = previousFlag; });
    const reset = () => prisma.emailOutbox.deleteMany({});
    const payload = { to: ['host-b@example.invalid'], deletedBy: 'host-a', deletedAt: '2026-12-13T06:00:00.000Z', count: 3 };
    const fakeTransport = (behaviour: (mail: any, n: number) => Promise<unknown> | unknown = () => ({})) => {
        const sent: any[] = [];
        return { sent, sendMail: async (mail: any) => { sent.push(mail); return behaviour(mail, sent.length); } };
    };

    await t.test('flag on: bulk delete queues the email in the deletion transaction and responds without SMTP', async () => {
        process.env.EMAIL_OUTBOX = '1';
        await reset();
        const secret = await bcrypt.hash('pw', 4);
        const a = await prisma.user.create({ data: { username: 'ob-host-a', role: 'HOST', password: 'x', secretPassword: secret, email: 'ob-a@example.invalid', phone: '0911000001' } });
        await prisma.user.create({ data: { username: 'ob-host-b', role: 'HOST', password: 'x', email: 'ob-b@example.invalid', phone: '0911000002' } });
        const calls = await Promise.all([1, 2, 3].map(i => prisma.call.create({ data: { customerName: 'c', phone: `91100000${i}`, problem: 'p', category: 'c', status: 'COMPLETED', createdBy: 'ob-host-a', dcRequired: false } })));
        let immediateSends = 0;
        const controller = createCallsController({ prisma, sendDeletionNotificationEmail: async () => { immediateSends++; }, emitToAll: () => {} } as any);
        const res: any = { statusCode: 200, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; } };
        await controller.postCallsBulkDelete({ user: { id: a.id, username: a.username, role: 'HOST' }, body: { callIds: calls.map(c => c.id), secretPassword: 'pw' } } as any, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.notificationEmail, 'queued');
        assert.equal(res.body.deletedCount, 3);
        assert.equal(immediateSends, 0, 'no SMTP wait in the request');
        assert.equal(await prisma.call.count({ where: { id: { in: calls.map(c => c.id) } } }), 0);
        const rows = await prisma.emailOutbox.findMany();
        assert.equal(rows.length, 1);
        assert.equal(rows[0]!.kind, 'CALLS_BULK_DELETED');
        assert.ok(((rows[0]!.payload as any).to as string[]).includes('ob-b@example.invalid'));
        assert.ok(((rows[0]!.payload as any).to as string[]).includes('ob-a@example.invalid'), 'every HOST is a recipient, the one who deleted included');
        delete process.env.EMAIL_OUTBOX;
    });

    await t.test('a failed deletion transaction leaves no queued email (atomic enqueue)', async () => {
        await reset();
        const call = await prisma.call.create({ data: { customerName: 'c', phone: '9110009999', problem: 'p', category: 'c', status: 'COMPLETED', createdBy: 'x', dcRequired: false } });
        const failing = prisma.user.create({ data: { username: 'ob-host-a', role: 'HOST', password: 'x', email: 'dup@example.invalid', phone: '0911009999' } }); // duplicate username
        await assert.rejects(createCallsService(prisma).deleteCompletedCalls([call], { id: 1, username: 'x', role: 'HOST' } as any, [enqueueEmail(prisma, 'CALLS_BULK_DELETED', payload), failing]));
        assert.equal(await prisma.emailOutbox.count(), 0, 'no email for a rolled-back deletion');
        assert.equal(await prisma.call.count({ where: { id: call.id } }), 1, 'deletion rolled back');
    });

    await t.test('worker sends once, marks SENT and sets a stable Message-ID', async () => {
        await reset();
        const row = await enqueueEmail(prisma, 'CALLS_BULK_DELETED', payload);
        const transport = fakeTransport();
        assert.deepEqual(await processOutbox(prisma, transport, { now: new Date(Date.now() + 1000) }), { claimed: 1, sent: 1, retried: 0, failed: 0 });
        assert.equal(transport.sent.length, 1);
        assert.equal(transport.sent[0].messageId, outboxMessageId(row.id));
        assert.match(transport.sent[0].messageId, new RegExp(`^<outbox-${row.id}@[a-z0-9.-]+>$`));
        assert.deepEqual(transport.sent[0].to, ['host-b@example.invalid']);
        const done = await prisma.emailOutbox.findUniqueOrThrow({ where: { id: row.id } });
        assert.equal(done.status, 'SENT'); assert.ok(done.sentAt); assert.equal(done.attempts, 1);
        assert.deepEqual(await processOutbox(prisma, transport), { claimed: 0, sent: 0, retried: 0, failed: 0 });
        assert.equal(transport.sent.length, 1, 'never resent once SENT');
    });

    await t.test('SMTP failures retry with backoff, then FAILED after the bound with the error kept', async () => {
        await reset();
        const row = await enqueueEmail(prisma, 'SERVICES_BULK_DELETED', payload);
        const transport = fakeTransport(() => { throw new Error('SMTP 421 try later'); });
        let now = new Date(Date.now() + 1000); // DB timestamps have microseconds; JS has ms
        assert.deepEqual(await processOutbox(prisma, transport, { now }), { claimed: 1, sent: 0, retried: 1, failed: 0 });
        assert.deepEqual(await processOutbox(prisma, transport, { now }), { claimed: 0, sent: 0, retried: 0, failed: 0 }, 'not due again before backoff');
        for (let i = 2; i <= OUTBOX_MAX_ATTEMPTS; i++) {
            now = new Date((await prisma.emailOutbox.findUniqueOrThrow({ where: { id: row.id } })).nextAttemptAt.getTime() + 1);
            await processOutbox(prisma, transport, { now });
        }
        const final = await prisma.emailOutbox.findUniqueOrThrow({ where: { id: row.id } });
        assert.equal(final.status, 'FAILED'); assert.equal(final.attempts, OUTBOX_MAX_ATTEMPTS); assert.match(final.lastError ?? '', /421/);
        assert.equal(transport.sent.length, OUTBOX_MAX_ATTEMPTS, 'bounded');
        await processOutbox(prisma, transport, { now: new Date(now.getTime() + 86400_000) });
        assert.equal(transport.sent.length, OUTBOX_MAX_ATTEMPTS, 'FAILED rows are not retried');
    });

    await t.test('two concurrent workers never send the same row', async () => {
        await reset();
        for (let i = 0; i < 12; i++) await enqueueEmail(prisma, 'CALLS_BULK_DELETED', { ...payload, count: i });
        const transport = fakeTransport(() => new Promise(r => setTimeout(r, 15)));
        const due = { now: new Date(Date.now() + 1000) };
        const [x, y] = await Promise.all([processOutbox(prisma, transport, due), processOutbox(prisma, transport, due)]);
        assert.equal(x.sent + y.sent, 12);
        const ids = transport.sent.map(m => m.messageId);
        assert.equal(new Set(ids).size, ids.length, 'each message sent once');
        assert.equal(await prisma.emailOutbox.count({ where: { status: 'SENT' } }), 12);
    });

    await t.test('restart: a row leased by a crashed worker is picked up after the lease; pending rows survive', async () => {
        await reset();
        const row = await enqueueEmail(prisma, 'CALLS_BULK_DELETED', payload);
        const now = new Date(Date.now() + 1000);
        await prisma.emailOutbox.update({ where: { id: row.id }, data: { lockedUntil: new Date(now.getTime() + OUTBOX_LEASE_MS), attempts: 1 } }); // crashed mid-send
        const transport = fakeTransport();
        assert.equal((await processOutbox(prisma, transport, { now })).claimed, 0, 'lease respected');
        assert.equal((await processOutbox(prisma, transport, { now: new Date(now.getTime() + OUTBOX_LEASE_MS + 1) })).sent, 1, 'recovered after lease');
    });

    await t.test('uncertain outcome (accepted, then error) is retried: delivery is at-least-once, never the deletion', async () => {
        await reset();
        const row = await enqueueEmail(prisma, 'CALLS_BULK_DELETED', payload);
        const transport = fakeTransport((_mail, n) => { if (n === 1) throw new Error('socket timeout after DATA'); return {}; });
        const now = new Date(Date.now() + 1000);
        await processOutbox(prisma, transport, { now });
        await processOutbox(prisma, transport, { now: new Date((await prisma.emailOutbox.findUniqueOrThrow({ where: { id: row.id } })).nextAttemptAt.getTime() + 1) });
        assert.equal(transport.sent.length, 2, 'a possibly-delivered message can be sent again');
        assert.equal(new Set(transport.sent.map(m => m.messageId)).size, 1, 'same Message-ID for the duplicate');
        assert.equal((await prisma.emailOutbox.findUniqueOrThrow({ where: { id: row.id } })).status, 'SENT');
    });
});
