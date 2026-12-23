import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWhatsAppService, whatsappConfig, whatsappPhone } from '../src/integrations/whatsapp.js';
import { observesWhatsAppActivity, whatsappActivity } from '../src/middleware/whatsappActivity.js';

const config = () => whatsappConfig({ WHATSAPP_ENABLED: 'true', WHATSAPP_ACCESS_TOKEN: 'fixture-token', WHATSAPP_PHONE_NUMBER_ID: '123' });

test('phone formatting accepts profile numbers and rejects invalid recipients', () => {
    assert.equal(whatsappPhone('98765 43210', '91'), '919876543210');
    assert.equal(whatsappPhone('+44 7700 900123', '91'), '447700900123');
    assert.equal(whatsappPhone('0044 7700 900123', '91'), '447700900123');
    assert.equal(whatsappPhone('invalid', '91'), null);
    assert.equal(whatsappPhone('123', '91'), null);
    assert.throws(() => whatsappConfig({ WHATSAPP_ENABLED: 'true' }));
});

test('assignment selects HOSTs and the assignee of any role in the workspace, deduplicating numbers; deletion selects only HOSTs', async () => {
    const queries: any[] = [];
    const queued: any[] = [];
    const prisma: any = {
        user: { findMany: async (args: any) => { queries.push(args); return [{ phone: '9876543210' }, { phone: '+919876543210' }, { phone: 'bad' }]; } },
        whatsAppMessage: { createMany: async (args: any) => { queued.push(args); } },
    };
    const service = createWhatsAppService(prisma, config());
    await service.enqueue('assignment', ['job'], 'engineer', 2);
    assert.deepEqual(queries[0].where, { workspaceId: 2, OR: [{ role: 'HOST' }, { username: 'engineer' }] });
    assert.equal(queued[0].data.length, 1);
    await service.enqueue('deletion', ['record'], undefined, 2);
    assert.deepEqual(queries[1].where, { workspaceId: 2, OR: [{ role: 'HOST' }] });
    // The env-based SPECIAL_ADMIN has no workspace: unfiltered.
    await service.enqueue('deletion', ['record']);
    assert.deepEqual(queries[2].where, { OR: [{ role: 'HOST' }] });
    await createWhatsAppService(prisma, whatsappConfig({})).enqueue('disabled', []);
    assert.equal(queries.length, 3);
});

test('queue records acceptance, retries explicit transient failures and retains uncertain sends without resending', async () => {
    for (const scenario of ['accepted', '429', '400', 'timeout', 'unclaimed'] as const) {
        const writes: any[] = [];
        let requests = 0;
        const row = { id: 1, phone: '919876543210', template: 'assignment', language: 'en', parameters: ['123'], attempts: 0 };
        const prisma: any = { whatsAppMessage: {
            updateMany: async (args: any) => ({ count: args.where.id && scenario === 'unclaimed' ? 0 : 1 }),
            findMany: async () => [row],
            update: async (args: any) => { writes.push(args.data); },
        } };
        const fakeFetch: typeof fetch = async (_url, init) => {
            requests++;
            assert.equal((init?.headers as any).Authorization, 'Bearer fixture-token');
            const payload = JSON.parse(init!.body as string);
            assert.equal(payload.template.components[0].parameters[0].text, '123');
            if (scenario === 'timeout') throw new Error('network');
            return new Response(JSON.stringify(scenario === 'accepted' ? { messages: [{ id: 'wamid.fixture' }] } : { error: { code: 100, message: 'secret' } }), {
                status: scenario === 'accepted' ? 200 : Number(scenario),
            });
        };
        await createWhatsAppService(prisma, config(), fakeFetch).drain();
        if (scenario === 'unclaimed') { assert.equal(requests, 0); continue; }
        assert.equal(writes[0].status, { accepted: 'ACCEPTED', '429': 'PENDING', '400': 'FAILED', timeout: 'UNKNOWN' }[scenario]);
        assert.ok(!JSON.stringify(writes).includes('secret'));
    }
});

async function activity(path: string, method: string, body: any, previous: any = null, status = 200, snapshot: any[] = []) {
    const messages: any[] = [];
    let resolve!: () => void;
    const finished = new Promise<void>(r => { resolve = r; });
    const service: any = { config: config(), enqueue: async (...args: any[]) => { messages.push(args); } };
    const prisma: any = { call: { findUnique: async () => previous }, user: { findMany: async () => snapshot } };
    const req: any = { user: { username: 'actor', workspaceId: 3 }, params: { id: '1' }, body: {} };
    const res: any = { statusCode: status, json: () => { resolve(); return res; } };
    await whatsappActivity(prisma, service, { path, method, id: 'test', order: 1, handlers: [] } as any)(req, res, () => res.json(body));
    await finished;
    return messages;
}

test('activity sends on create/change, suppresses repeated assignments and failed operations', async () => {
    const call = { id: 1, assignedTo: 'engineer', customerName: 'Customer', problem: 'Fix printer' };
    assert.equal((await activity('/calls', 'post', call)).length, 1);
    assert.equal((await activity('/calls/:id/assign', 'post', call, { assignedTo: 'engineer' })).length, 0);
    const messages = await activity('/calls/:id', 'put', call, { assignedTo: 'old-engineer' });
    assert.equal(messages[0][2], 'engineer');
    assert.equal(messages[0][3], 3);
    assert.equal(messages[0][1][7], 'actor');
    assert.equal((await activity('/calls/:id/assign', 'post', { error: 'Denied' }, null, 403)).length, 0);
});

test('deletion uses selected record identities, sends only HOSTs and includes all bulk IDs', async () => {
    const messages = await activity('/users/:id', 'delete', { success: true }, null, 200, [{ id: 1, username: 'deleted-user' }]);
    assert.equal(messages[0].length, 4);
    assert.match(messages[0][1][4], /deleted-user/);
    assert.deepEqual(messages[0].slice(2), [undefined, 3]);
    const bulk = await activity('/calls/bulk-delete', 'post', { success: true, deletedCount: 3, callsData: [1, 2, 3].map(id => ({ id, customerName: 'Customer' })) });
    assert.equal(bulk.length, 2);
    assert.match(bulk[1][1][4], /#3:/);
    assert.equal((await activity('/calls/bulk-delete', 'post', { success: true, deletedCount: 0, callsData: [] })).length, 0);
});

test('every current deletion route is observed, and template parameter counts match the sender', () => {
    for (const module of ['calls', 'carryIn', 'notifications', 'reference', 'brands', 'locations', 'users']) {
        const source = readFileSync(new URL(`../src/routes/${module}.routes.ts`, import.meta.url), 'utf8');
        for (const match of source.matchAll(/method: '(delete|post)', path: '([^']+)'/g)) {
            if (match[1] === 'delete' || match[2]!.endsWith('/bulk-delete')) {
                assert.ok(observesWhatsAppActivity({ method: match[1] as any, path: match[2]! }), match[2]);
            }
        }
    }
    const templates = JSON.parse(readFileSync(new URL('../whatsapp/templates.json', import.meta.url), 'utf8'));
    assert.equal(templates[0].components[0].example.body_text[0].length, 11);
    assert.equal(templates[1].components[0].example.body_text[0].length, 6);
});
