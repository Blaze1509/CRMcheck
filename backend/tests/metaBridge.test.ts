import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import { createAuthMiddleware } from '../src/middleware/authenticate.js';
import { registerMetaRoutes } from '../src/routes/meta.routes.js';
import { credentialStamp } from '../src/services/auth/sessions.js';
import type { RouteDependencies } from '../src/types/dependencies.js';

test('META bridge checks phone binding, current custom permissions and owner scope', async () => {
    const secret = 'test-bridge-secret-long-enough-for-validation';
    const loginSecret = 'test-crm-sign-in-secret';
    const sender = '919876543210';
    const settings = {
        META_BRIDGE_ENABLED: 'true', META_BRIDGE_SECRET: secret, META_OWNER_ROLE: 'Operations owner',
        META_PILOT_PHONE: sender, META_PILOT_DB_NAME: 'meta_pilot_test',
        DATABASE_URL: 'postgresql://ep-staging-test.neon.tech/meta_pilot_test', NODE_ENV: 'test',
        META_PILOT_DB_HOST: 'ep-staging-test.neon.tech', META_PILOT_NEON_BRANCH_ID: 'br-staging-test',
    };
    const previous = new Map(Object.keys(settings).map(key => [key, process.env[key]]));
    Object.assign(process.env, settings);
    const user = { id: 5, workspaceId: 1, username: 'staff', phone: '+' + sender, role: 'ENGINEER', password: 'test-hash' };
    let permissions: Record<string, string[]> = {};
    let branch = 'br-staging-test';
    const notifications: string[] = [];
    const prisma = {
        user: {
            findUnique: async ({ where }: any) => where.id === user.id ? user : null,
            findFirst: async ({ where }: any) => where.workspaceId === user.workspaceId ? user : null,
            findMany: async ({ where }: any) => {
                assert.deepEqual(where, { workspaceId: 1, role: 'custom:owner' });
                return [{ username: 'owner', phone: '' }];
            },
        },
        call: { findFirst: async ({ where, select }: any) => {
            if (user.role === 'ENGINEER') assert.deepEqual(where.AND[0], { OR: [{ createdBy: 'staff' }, { assignedTo: 'staff' }] });
            if (where.AND[1].id !== 125) return null;
            return select.status ? { id: 125, status: 'ASSIGNED' } : { id: 125 };
        } },
        workspaceRole: { findMany: async ({ where }: any) => {
            assert.equal(where.workspaceId, 1);
            return [{ id: 'custom:owner' }];
        } },
        notification: { create: async ({ data }: any) => {
            notifications.push(data.userId);
            return data;
        } },
        $queryRaw: async (query: TemplateStringsArray) => query[0]?.includes('current_database')
            ? [{ database: 'meta_pilot_test', branch }] : [{ permissions }],
        $transaction: async (callback: (tx: unknown) => unknown): Promise<unknown> => callback(prisma),
    };
    const app = express();
    app.use(express.json());
    registerMetaRoutes(app, {
        prisma,
        authMiddleware: createAuthMiddleware(prisma as unknown as PrismaClient, loginSecret),
        emitToAll: () => {},
    } as unknown as RouteDependencies);
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('Test server unavailable');
        const base = `http://127.0.0.1:${address.port}`;
        assert.equal((await fetch(base + '/meta/link', { method: 'POST' })).status, 401);
        const login = jwt.sign({ id: user.id, username: user.username, role: user.role,
            credentialStamp: credentialStamp(user.password, loginSecret) }, loginSecret, { expiresIn: 60 });
        const incoming = await fetch(base + '/meta/link', {
            method: 'POST', headers: { Authorization: 'Bearer ' + login },
        });
        assert.equal(incoming.status, 200);
        const ticket = (await incoming.json()).command.slice(5);
        const bridge = (body: object, auth = secret) => fetch(base + '/internal/meta', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ sender, ...body }),
        });
        assert.equal((await bridge({ operation: 'link', token: ticket }, 'wrong')).status, 401);
        assert.deepEqual(await (await bridge({ operation: 'pilotCheck' })).json(), { ready: true });
        branch = 'br-production-test';
        assert.equal((await bridge({ operation: 'pilotCheck' })).status, 503);
        branch = 'br-staging-test';
        assert.equal((await bridge({ operation: 'pilotCheck', sender: '919876543211' })).status, 403);
        assert.equal((await bridge({ operation: 'link', token: ticket, sender: '919876543211' })).status, 403);
        const linked = await bridge({ operation: 'link', token: ticket });
        assert.equal(linked.status, 200);
        const { token } = await linked.json();
        const call = (callId: number) => bridge({ operation: 'call', token, callId, field: 'status' });
        assert.deepEqual(await (await call(125)).json(), { id: 125, status: 'ASSIGNED' });
        assert.equal((await call(126)).status, 404);
        user.role = 'custom:staff';
        assert.equal((await call(125)).status, 404);
        permissions = { Dashboard: ['View'] };
        assert.equal((await call(125)).status, 200);
        const escalation = await bridge({ operation: 'escalate', token, callId: 125, summary: 'Needs a part' });
        assert.deepEqual(await escalation.json(), { count: 1 });
        assert.deepEqual(notifications, ['owner']);
        user.workspaceId = 2;
        assert.equal((await call(125)).status, 403);
    } finally {
        server.close();
        for (const [name, value] of previous) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
    }
});

test('without a pilot number any linked staff member can use the bridge, and assistant queries keep their scope', async () => {
    const secret = 'test-bridge-secret-long-enough-for-validation';
    const loginSecret = 'test-crm-sign-in-secret';
    const settings: Record<string, string | undefined> = {
        META_BRIDGE_ENABLED: 'true', META_BRIDGE_SECRET: secret, META_PILOT_PHONE: undefined, META_PILOT_DB_NAME: 'meta_pilot_test',
        DATABASE_URL: 'postgresql://localhost/meta_pilot_test', NODE_ENV: 'test',
    };
    const previous = new Map(Object.keys(settings).map(key => [key, process.env[key]]));
    for (const [key, value] of Object.entries(settings)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    const staff = [
        { id: 5, workspaceId: 1, username: 'eng', phone: '98765 43210', role: 'ENGINEER', password: 'hash-a', brandName: null },
        { id: 6, workspaceId: 1, username: 'rep', phone: '+91 98765 43211', role: 'SALES_EXECUTIVE', password: 'hash-b', brandName: null },
    ];
    const queries: any[] = [];
    const prisma: any = {
        user: {
            findUnique: async ({ where }: any) => staff.find(user => user.id === where.id) ?? null,
            findFirst: async ({ where }: any) => staff.find(user => user.id === where.id && user.workspaceId === where.workspaceId) ?? null,
        },
        call: {
            findMany: async (args: any) => { queries.push(args.where); return [{ id: 1, problem: 'p' }]; },
            count: async () => 1,
        },
        $queryRaw: async (query: TemplateStringsArray) => query[0]?.includes('current_database')
            ? [{ database: 'meta_pilot_test', branch: null }] : [{ permissions: {} }],
    };
    const app = express();
    app.use(express.json());
    registerMetaRoutes(app, { prisma, authMiddleware: createAuthMiddleware(prisma, loginSecret), emitToAll: () => {} } as unknown as RouteDependencies);
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('Test server unavailable');
        const base = `http://127.0.0.1:${address.port}`;
        const bridge = (body: object) => fetch(base + '/internal/meta', {
            method: 'POST', headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        assert.deepEqual(await (await bridge({ operation: 'pilotCheck' })).json(), { ready: true });
        const sessions: Record<string, string> = {};
        for (const user of staff) {
            const login = jwt.sign({ id: user.id, username: user.username, role: user.role,
                credentialStamp: credentialStamp(user.password, loginSecret) }, loginSecret, { expiresIn: 60 });
            const link = await fetch(base + '/meta/link', { method: 'POST', headers: { Authorization: 'Bearer ' + login } });
            assert.equal(link.status, 200, user.username);
            const ticket = (await link.json()).command.slice(5);
            const sender = user.username === 'eng' ? '919876543210' : '919876543211';
            // A link command only works from the profile's own number.
            assert.equal((await bridge({ operation: 'link', token: ticket, sender: '919999999999' })).status, 403);
            const linked = await bridge({ operation: 'link', token: ticket, sender });
            assert.equal(linked.status, 200);
            sessions[user.username] = (await linked.json()).token;
        }
        const identity = await (await bridge({ operation: 'identity', sender: '919876543210', token: sessions.eng })).json();
        assert.deepEqual(identity.pages, ['Dashboard', 'Carry-in service', 'Profile']);
        assert.equal(identity.username, 'eng');
        const query = (sender: string, token: string, name: string, args: object) => bridge({ operation: 'query', sender, token, name, args });
        const result = await query('919876543210', sessions.eng!, 'searchCalls', { status: 'OPEN' });
        assert.equal(result.status, 200);
        assert.deepEqual(queries[0].AND[0], { OR: [{ createdBy: 'eng' }, { assignedTo: 'eng' }] });
        assert.equal((await query('919876543211', sessions.rep!, 'searchCalls', {})).status, 403);
        assert.equal((await query('919876543210', sessions.eng!, 'dropTables', {})).status, 400);
        assert.equal((await query('919876543210', sessions.eng!, 'searchCalls', { limit: 500 })).status, 400);
        // A session token is bound to its own number.
        assert.equal((await query('919876543211', sessions.eng!, 'searchCalls', {})).status, 403);
    } finally {
        server.close();
        for (const [name, value] of previous) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
    }
});
