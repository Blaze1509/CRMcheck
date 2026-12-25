// Runs only against a disposable local database: CONTROL_TEST_DATABASE_URL (tables from npm run control:deploy).
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApplication } from '../src/app.js';
import { createControlDatabaseClient, createDatabaseClient } from '../src/config/database.js';
import { decryptUrl, platformConfig } from '../src/services/platform/config.js';
import { MAX_REQUESTS_PER_DAY } from '../src/services/platform/demoRequests.js';
import { startFakeNeon } from './support/fakeNeon.js';

const secret = 'p'.repeat(32);
const url = process.env.CONTROL_TEST_DATABASE_URL;
const until = async (condition: () => boolean | Promise<boolean>, seconds = 5) => { for (let i = 0; i < seconds * 20 && !await condition(); i++) await new Promise(r => setTimeout(r, 50)); assert.ok(await condition()); };

test('demo form to accepted organisation, over HTTP', { skip: !url }, async t => {
    assert.ok(['127.0.0.1', 'localhost'].includes(new URL(url!).hostname), 'local databases only');
    t.mock.method(console, 'error', () => {});
    // As on Render, where Cloudflare sets the visitor's address.
    const render = process.env.RENDER;
    process.env.RENDER = 'true';
    t.after(() => { if (render === undefined) delete process.env.RENDER; else process.env.RENDER = render; });
    const database = createControlDatabaseClient(url!);
    const mails: any[] = [];
    let failures = 1;
    await database.demoRequest.deleteMany(); await database.organization.deleteMany();
    const config = platformConfig({ founderEmails: ['one@x.com', 'two@x.com'], frontendUrl: 'https://crm.example', secret });
    const jwtSecret = 's'.repeat(32);
    const runtime = createApplication({
        prisma: {} as any, jwtSecret, platform: { database, config },
        emailTransporter: { sendMail: async mail => { if (failures-- > 0) throw new Error('smtp down'); mails.push(mail); } },
    });
    await new Promise<void>(resolve => runtime.httpServer.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${(runtime.httpServer.address() as AddressInfo).port}/platform`;
    const call = async (path: string, body?: object, token = '', visitor = '1.1.1.1') => {
        const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'CF-Connecting-IP': visitor }, ...(body ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, body: await response.json() as any };
    };
    const form = (business: string) => ({ name: 'Asha', business, phone: '9876543210', email: 'asha@example.com', team: '1–5 people', plan: 'Not sure yet', date: new Date().toISOString().slice(0, 10), slot: 'Morning, 10–12' });
    const tokenOf = (mail: any) => String(mail.text).match(/review-demo#(\S+)/)![1]!;
    try {
        // Bots are ignored; a real request is stored once, even when submitted twice.
        assert.equal((await call('/demo-requests', { ...form('Bot'), website: 'spam' })).status, 201);
        assert.equal(await database.demoRequest.count(), 0);
        assert.equal((await call('/demo-requests', { ...form('Acme'), phone: '1' })).status, 400);
        assert.equal((await call('/demo-requests', form('Acme'))).status, 201);
        // Someone else who knows the email and business name gets the normal answer but changes nothing.
        const original = await database.demoRequest.findFirstOrThrow();
        assert.equal((await call('/demo-requests', { ...form('Acme'), name: 'Mallory', phone: '9000000000', note: 'Call me' }, '', '6.6.6.6')).status, 201);
        assert.deepEqual(await database.demoRequest.findMany(), [original]);

        // The first email failed and stays queued; once due it is sent, so both founders hear about it.
        await until(async () => mails.length === 1 && await database.founderNotification.count({ where: { attempts: 1, lastError: 'smtp down' } }) === 1);
        await database.founderNotification.updateMany({ where: { status: 'PENDING' }, data: { nextAttemptAt: new Date(0) } });
        await runtime.platform!.demoRequests.sendDue();
        assert.deepEqual(mails.map(mail => mail.to).sort(), ['one@x.com', 'two@x.com']);
        const [first, second] = mails.map(tokenOf) as [string, string];

        // Opening the link changes nothing; a review token is not a CRM login, and a CRM token is not a review token.
        const opened = await call('/review', undefined, first);
        assert.equal(opened.body.request.status, 'PENDING');
        assert.equal(opened.body.suggestedSlug, 'acme');
        assert.equal((await call('/review', undefined, 'junk')).status, 401);
        assert.equal((await fetch(base.replace('/platform', '/auth/me'), { headers: { Authorization: `Bearer ${first}` } })).status, 401);

        // Both founders accept at once: exactly one organisation.
        assert.equal((await call('/review', { decision: 'accept', name: 'Acme', slug: 'Bad Slug' }, first)).status, 400);
        assert.equal((await call('/review', { decision: 'accept', name: 'Acme', slug: 'login' }, first)).status, 409);
        const both = await Promise.all([call('/review', { decision: 'accept', name: 'Acme', slug: 'acme' }, first), call('/review', { decision: 'accept', name: 'Acme', slug: 'acme-2' }, second)]);
        assert.deepEqual(both.map(result => result.status).sort(), [200, 409]);
        assert.equal(await database.organization.count(), 1);
        // Without a Neon key the organisation waits, with the reason shown and no customer email.
        await runtime.platform!.provisioner.settled();
        const waiting = (await call('/review', undefined, first)).body.request.organization;
        assert.equal(waiting.status, 'FAILED');
        assert.match(waiting.lastError, /NEON_API_KEY/);
        assert.equal(waiting.databaseUrl, undefined);

        // A taken address leaves the second request pending, so it can still be rejected.
        mails.length = 0;
        await call('/demo-requests', form('Other'));
        await until(() => mails.length === 2);
        const other = tokenOf(mails[0]);
        const taken = (await database.organization.findFirstOrThrow()).slug;
        assert.equal((await call('/review', { decision: 'accept', name: 'Other', slug: taken }, other)).status, 409);
        assert.equal((await call('/review', undefined, other)).body.request.status, 'PENDING');
        assert.equal((await call('/review', { decision: 'reject', reason: 'Duplicate' }, other)).status, 200);
        assert.equal((await call('/review', undefined, other)).body.request.status, 'REJECTED');

        // A removed founder's links stop working.
        config.founderEmails.splice(0);
        assert.equal((await call('/review', undefined, first)).status, 401);

        // Per-visitor limit.
        const statuses = [];
        for (let i = 0; i < 6; i++) statuses.push((await call('/demo-requests', form(`Bulk ${i}`), '', '9.9.9.9')).status);
        assert.deepEqual(statuses, [201, 201, 201, 201, 201, 429]);

        // A double click sent at the same moment is still one request.
        await Promise.all([1, 2, 3].map(i => call('/demo-requests', form('Twice'), '', `7.7.7.${i}`)));
        assert.equal(await database.demoRequest.count({ where: { businessName: 'Twice' } }), 1);

        // One place left today: of many simultaneous requests exactly one gets it.
        const { id: _id, ...row } = original;
        const free = MAX_REQUESTS_PER_DAY - 1 - await database.demoRequest.count();
        await database.demoRequest.createMany({ data: Array.from({ length: free }, (_, i) => ({ ...row, businessName: `Filler ${i}` })) });
        const rush = await Promise.all(Array.from({ length: 20 }, (_, i) => call('/demo-requests', form(`Rush ${i}`), '', `8.8.8.${i}`)));
        assert.deepEqual(rush.map(result => result.status).sort(), [201, ...Array(19).fill(429)]);
        assert.equal(await database.demoRequest.count(), MAX_REQUESTS_PER_DAY);
    } finally {
        await runtime.platform!.provisioner.settled();
        await runtime.platform!.stop();
        await new Promise<void>(resolve => runtime.io.close(() => resolve()));
        await database.$disconnect();
    }
});

/** Socket.IO over a plain WebSocket: resolves to the server's answer to the login token. */
function socketAnswer(address: string, token: string) {
    return new Promise<string>((resolve, reject) => {
        const socket = new WebSocket(address);
        socket.onerror = () => reject(new Error('socket refused'));
        socket.onmessage = ({ data }) => {
            if (String(data).startsWith('0')) socket.send('40' + JSON.stringify({ token }));
            else { resolve(String(data).slice(0, 2)); socket.close(); }
        };
    });
}

test('accepting creates isolated organisations with their own database and login', { skip: !url }, async t => {
    t.mock.method(console, 'error', () => {});
    t.mock.method(console, 'log', () => {});
    process.env.SPECIAL_ADMIN_USERNAME = 'root'; process.env.SPECIAL_ADMIN_PASSWORD = 'root-password';
    const database = createControlDatabaseClient(url!);
    await database.demoRequest.deleteMany(); await database.organization.deleteMany();
    const neon = await startFakeNeon(url!);
    const mails: any[] = [];
    const config = platformConfig({ founderEmails: ['one@x.com'], frontendUrl: 'https://crm.example', secret, neon: { apiKey: 'neon-test-key', region: 'test', baseUrl: neon.baseUrl } });
    const runtime = createApplication({ prisma: {} as any, jwtSecret: 's'.repeat(32), platform: { database, config }, emailTransporter: { sendMail: async mail => { mails.push(mail); } } });
    await new Promise<void>(resolve => runtime.httpServer.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(runtime.httpServer.address() as AddressInfo).port}`;
    const call = async (path: string, options: { body?: object; token?: string; method?: string } = {}) => {
        const response = await fetch(`http://${host}${path}`, { method: options.method ?? (options.body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173', ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}) }, ...(options.body ? { body: JSON.stringify(options.body) } : {}) });
        return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) as any };
    };
    const hashOf = (mail: any) => String(mail.text).match(/#(\S+)/)![1]!;
    const accept = async (name: string, slug: string) => {
        const row = await database.demoRequest.create({ data: { contactName: 'Asha', businessName: name, phone: '9876543210', email: `${slug}@example.com`, teamSize: '1', plan: 'x', preferredDate: '2026-12-28', preferredSlot: 'x', notifications: { create: { email: 'one@x.com' } } } });
        await runtime.platform!.demoRequests.sendDue();
        const token = hashOf(mails.find(mail => String(mail.subject).includes(name)));
        assert.equal((await call('/platform/review', { token, body: { decision: 'accept', name, slug } })).status, 200);
        return { token, request: row.id };
    };
    const orgStatus = async (token: string) => (await call('/platform/review', { token })).body.request.organization;
    const login = { username: 'asha', password: 'asha-password', secretPassword: 'asha-secret-1' };
    try {
        // Neon refuses once: nothing is emailed, the reason is shown, and Retry finishes the job.
        neon.state.failNext = 1;
        const acme = await accept('Acme', 'acme');
        await runtime.platform!.provisioner.settled();
        let status = await orgStatus(acme.token);
        assert.equal(status.status, 'FAILED');
        assert.match(status.lastError, /limit exceeded/);
        assert.equal(mails.some(mail => mail.to === 'acme@example.com'), false);
        // The next attempt creates the project but its answer is lost; the one after must reuse it.
        neon.state.loseNextResponse = true;
        assert.equal((await call('/platform/review', { token: acme.token, body: { decision: 'retry' } })).status, 200);
        await runtime.platform!.provisioner.settled();
        assert.equal((await orgStatus(acme.token)).status, 'FAILED');
        assert.equal((await call('/o/acme/live')).status, 404);
        assert.equal((await call('/platform/review', { token: acme.token, body: { decision: 'retry' } })).status, 200);
        const beta = await accept('Beta', 'beta');
        await runtime.platform!.provisioner.settled();
        for (const { token } of [acme, beta]) { status = await orgStatus(token); assert.equal(status.status, 'READY', status.lastError); assert.ok(status.invitedAt); }
        assert.equal(neon.state.projects.length, 2);
        assert.equal((await call('/platform/review', { token: acme.token, body: { decision: 'retry' } })).status, 409);

        // The connection string is stored encrypted; the database has the migration-only trigger.
        const row = await database.organization.findUniqueOrThrow({ where: { slug: 'acme' } });
        assert.ok(!row.databaseUrl!.includes('postgres'));
        const crm = createDatabaseClient(decryptUrl(secret, row.databaseUrl!));
        assert.equal((await crm.$queryRaw<object[]>`SELECT 1 FROM pg_trigger WHERE tgname IN ('workspace_owner_guard', 'workspace_roles_sync')`).length, 2);

        // Before set-up nobody can sign in. "Send again" gives a working link; either link works once only.
        assert.equal((await call('/platform/review', { token: acme.token, body: { decision: 'resend' } })).status, 200);
        const [invite, again] = mails.filter(mail => mail.to === 'acme@example.com').map(hashOf) as [string, string];
        assert.equal((await call('/platform/activate', { token: invite })).body.organisation, 'Acme');
        assert.equal((await call('/platform/activate', { token: acme.token })).status, 401);
        assert.equal((await call('/platform/activate', { token: invite, body: { ...login, password: 'short' } })).status, 400);
        const twice = await Promise.all([invite, again].map(token => call('/platform/activate', { token, body: login })));
        assert.equal(twice.filter(result => result.status === 200).length, 1);
        assert.equal(twice.find(result => result.status === 200)!.body.loginUrl, 'https://crm.example/o/acme/login');
        assert.equal((await call('/platform/activate', { token: again, body: { ...login, password: 'other-password' } })).status, 401);
        assert.equal((await call('/platform/review', { token: acme.token, body: { decision: 'resend' } })).status, 409);
        const betaInvite = hashOf(mails.find(mail => mail.to === 'beta@example.com'));
        assert.equal((await call('/platform/activate', { token: betaInvite, body: login })).status, 200);

        // Same username, password and user id in both organisations: a session still works only in its own.
        const signIn = async (slug: string) => (await call(`/o/${slug}/auth/login`, { body: { username: login.username, password: login.password } })).body.token as string;
        const [acmeToken, betaToken] = [await signIn('acme'), await signIn('beta')];
        assert.equal((await call('/o/acme/auth/me', { token: acmeToken })).body.role, 'HOST');
        assert.equal((await call('/o/beta/auth/me', { token: acmeToken })).status, 401);
        assert.equal((await call('/auth/me', { token: acmeToken })).status, 401);
        assert.equal((await call('/o/acme/branding')).body.name, 'Acme');
        assert.equal((await call('/o/acme/categories', { token: acmeToken, body: { name: 'AC repair' } })).status < 300, true);
        assert.equal((await call('/o/acme/categories')).body.length, 1);
        assert.equal((await call('/o/beta/categories')).body.length, 0);

        // Share links open under the organisation and are refused by another one.
        const share = (await call('/o/acme/share/create-link', { token: acmeToken, body: {} })).body;
        assert.match(share.shareUrl, /^https:\/\/crm\.example\/o\/acme\/share\//);
        assert.equal((await call(`/o/acme/share/${share.linkId}`)).status, 200);
        assert.notEqual((await call(`/o/beta/share/${share.linkId}`)).status, 200);

        // The main installation's special admin has no way in; an unknown address is a readable 404.
        assert.equal((await call('/o/acme/auth/special-admin-login', { body: { username: 'root', password: 'root-password' } })).status, 404);
        const unknown = await call('/o/nobody/auth/me');
        assert.equal(unknown.status, 404);
        assert.equal(unknown.headers.get('access-control-allow-origin'), 'http://localhost:5173');

        // Live updates: 40 = accepted, 44 = refused.
        const socket = (slug: string, token: string) => socketAnswer(`ws://${host}/o/${slug}/socket.io/?EIO=4&transport=websocket`, token);
        assert.equal(await socket('acme', acmeToken), '40');
        assert.equal(await socket('beta', acmeToken), '44');
        await assert.rejects(socket('nobody', acmeToken));
        assert.match(await (await fetch(`http://${host}/o/acme/socket.io/?EIO=4&transport=polling`)).text(), /^0\{"sid"/);

        // The last owner cannot be removed.
        await assert.rejects(crm.user.deleteMany());
        await crm.$disconnect();
        assert.ok(betaToken);

        // A creation cut short by a restart is picked up again.
        await database.organization.update({ where: { slug: 'beta' }, data: { status: 'CREATING', lockedUntil: new Date(0) } });
        await runtime.platform!.provisioner.resume();
        await until(async () => (await database.organization.findUniqueOrThrow({ where: { slug: 'beta' } })).status === 'READY', 20);
        assert.equal(neon.state.projects.length, 2);
        assert.equal((await call('/o/beta/auth/me', { token: betaToken })).status, 200, 'the existing owner is kept');
    } finally {
        await runtime.platform!.provisioner.settled();
        await runtime.platform!.stop();
        await new Promise<void>(resolve => runtime.io.close(() => resolve()));
        await neon.close();
        await database.$disconnect();
    }
});
