import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ts from 'typescript';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { createApplication } from '../src/app.js';
import { createHealthController } from '../src/controllers/health.controller.js';
import { createAuthController } from '../src/controllers/auth.controller.js';
import { createUsersController } from '../src/controllers/users.controller.js';
import { createCallsController } from '../src/controllers/calls.controller.js';
import { createCustomersController } from '../src/controllers/customers.controller.js';
import { createAnalyticsController } from '../src/controllers/analytics.controller.js';
import { createNotificationsController } from '../src/controllers/notifications.controller.js';
import { createReferenceController } from '../src/controllers/reference.controller.js';
import { createCarryInController } from '../src/controllers/carryIn.controller.js';
import { createPublicAccessController } from '../src/controllers/publicAccess.controller.js';
import { createShareController } from '../src/controllers/share.controller.js';
import { createSalesController } from '../src/controllers/sales.controller.js';
import { createBrandsController } from '../src/controllers/brands.controller.js';
import { createLocationsController } from '../src/controllers/locations.controller.js';
import { createOrdersController } from '../src/controllers/orders.controller.js';
import { withRetry } from '../src/config/database.js';
import { createTokenService } from '../src/services/auth/tokens.js';
import { createEmailService } from '../src/integrations/email.js';
import { capitalize } from '../src/utils/text.js';
import { isTransientDatabaseConnectionError } from '../src/utils/databaseConnection.js';
import { checkRateLimit, recordFailedAttempt, resetRateLimit } from '../src/utils/progressiveLimiter.js';
import { authenticateSession, credentialStamp } from '../src/utils/sessionAuth.js';
import { verifyHostCredential, assertHostCredentialUnchanged } from '../src/utils/accountVerification.js';
import { canReceiveEvent, canCancelOrder, orderScope, ORDER_READ_ROLES, ORDER_WRITE_ROLES } from '../src/utils/authorization.js';
import { serializable } from '../src/utils/transaction.js';
import { HttpError } from '../src/utils/httpError.js';
import { createCallWithCustomer, createServiceWithCustomer } from '../src/services/interactions.js';
import { InputError, parseDateRange } from '../src/utils/queryFilters.js';
import { engineerAnalyticsQuery, salesEntriesQuery } from '../src/services/reportQueries.js';
import { customerHistory } from '../src/services/customerHistory.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const audit = path.join(root, 'docs/mvc-migration');
const contracts = JSON.parse(readFileSync(path.join(audit, 'before-route-contracts.json'), 'utf8')) as Array<any>;
const extraction = JSON.parse(readFileSync(path.join(audit, 'workflow-extractions.json'), 'utf8')) as Array<any>;
const baseline = JSON.parse(readFileSync(path.join(audit, 'baseline.json'), 'utf8')) as { apis: Array<any> };
const secret = 'migration-characterization-only-32-characters';

function normalizeExpression(text: string) {
    const sf = ts.createSourceFile('expression.ts', `const expression = ${text};`, ts.ScriptTarget.Latest, true);
    const statement = sf.statements[0] as ts.VariableStatement;
    const node = statement.declarationList.declarations[0]!.initializer!;
    const encode = (n: ts.Node): any[] => {
        const children: any[] = [];
        ts.forEachChild(n, child => { children.push(encode(child)); });
        const value = n as ts.Node & { text?: string; operator?: number };
        return [n.kind, value.text ?? null, value.operator ?? null, ts.isVariableDeclarationList(n) ? n.flags & ts.NodeFlags.BlockScoped : null, children];
    };
    return JSON.stringify(encode(node));
}

const approvedChanges = JSON.parse(readFileSync(new URL('./approved-handler-changes.json', import.meta.url), 'utf8')) as Array<{ id?: string; workflow?: string; fingerprint: string; recommendation: string; change: string; addedQueries?: Array<[string, string]>; changedArguments?: Array<[string, string]>; serviceCall?: string }>;

test('all 114 route registrations preserve original order, middleware and handler logic after workflow expansion', () => {
    const sources = new Map<string, ts.SourceFile>();
    const reviewed = new Set<string>();
    for (const contract of contracts) {
        const file = path.join(root, `backend/src/controllers/${contract.module}.controller.ts`);
        let sf = sources.get(file);
        if (!sf) { sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true); sources.set(file, sf); }
        let current: ts.Expression | undefined;
        const inspect = (node: ts.Node) => {
            if (ts.isPropertyAssignment(node) && node.name.getText(sf) === contract.name) current = node.initializer;
            ts.forEachChild(node, inspect);
        };
        inspect(sf);
        assert.ok(current, contract.id);
        let source = current.getText(sf);
        const moved = extraction.find(r => r.apiId === contract.id);
        if (moved) {
            let actualCall: string | undefined;
            const findCall = (n: ts.Node) => {
                if (ts.isCallExpression(n) && n.expression.getText(sf) === `workflows.${moved.name}`) actualCall = n.getText(sf);
                ts.forEachChild(n, findCall);
            };
            findCall(current);
            assert.ok(actualCall, contract.id + ' service call');
            // A reviewed change may pass additional arguments to the extracted workflow (declared as serviceCall).
            const reviewedCall = approvedChanges.find(change => change.id === contract.id)?.serviceCall;
            assert.equal(normalizeExpression(actualCall), normalizeExpression(reviewedCall ?? moved.replacement), contract.id + ' service arguments');
            source = source.replace(actualCall, moved.original);
        }
        const digest = createHash('sha256').update(normalizeExpression(source)).digest('hex');
        if (digest !== contract.fingerprint) {
            // Only reviewed, recorded changes may differ from the frozen pre-MVC handler.
            const approved = approvedChanges.find(change => change.id === contract.id);
            assert.ok(approved, `${contract.id} original handler changed without a reviewed entry in tests/approved-handler-changes.json (current fingerprint ${digest})`);
            assert.equal(digest, approved.fingerprint, `${contract.id} changed again after review (${approved.recommendation}); re-review and record fingerprint ${digest}`);
            reviewed.add(contract.id);
        }
        const routeFile = readFileSync(path.join(root, `backend/src/routes/${contract.module}.routes.ts`), 'utf8');
        const routeSource = ts.createSourceFile('route.ts', routeFile, ts.ScriptTarget.Latest, true);
        let middleware: string[] | undefined;
        const inspectRoute = (n: ts.Node) => {
            if (ts.isObjectLiteralExpression(n)) {
                const fields = n.properties.filter(ts.isPropertyAssignment);
                const id = fields.find(p => p.name.getText(routeSource) === 'id')?.initializer;
                if (id && ts.isStringLiteral(id) && id.text === contract.id) {
                    const handlers = fields.find(p => p.name.getText(routeSource) === 'handlers')!.initializer as ts.ArrayLiteralExpression;
                    middleware = handlers.elements.slice(0, -1).map(e => normalizeExpression(e.getText(routeSource)));
                }
            }
            ts.forEachChild(n, inspectRoute);
        };
        inspectRoute(routeSource);
        assert.deepEqual(middleware, contract.middleware.map(normalizeExpression), contract.id + ' middleware changed');
    }
    assert.equal(contracts.length, 114);
    const stale = approvedChanges.filter(change => change.id && !reviewed.has(change.id)).map(change => change.id);
    assert.deepEqual(stale, [], 'approved-handler-changes.json lists handlers that match the original again; remove those entries');
});

test('extracted workflows retain the exact original transaction callbacks and have no HTTP dependency', () => {
    for (const moved of extraction) {
        const file = path.join(root, moved.service);
        const source = readFileSync(file, 'utf8');
        const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
        let callback: ts.CallExpression | undefined;
        const inspect = (node: ts.Node) => {
            if (ts.isMethodDeclaration(node) && node.name.getText(sf) === moved.name) {
                const search = (n: ts.Node) => {
                    if (ts.isCallExpression(n) && ['serializable', 'prisma.$transaction'].includes(n.expression.getText(sf))) callback = n;
                    ts.forEachChild(n, search);
                };
                search(node);
            }
            ts.forEachChild(node, inspect);
        };
        inspect(sf);
        assert.ok(callback, moved.name);
        const text = normalizeExpression(callback.getText(sf));
        const approvedWorkflow = approvedChanges.find(change => change.workflow === moved.name);
        if (approvedWorkflow) assert.equal(createHash('sha256').update(text).digest('hex'), approvedWorkflow.fingerprint, `${moved.name} changed again after review (${approvedWorkflow.recommendation}); current fingerprint ${createHash('sha256').update(text).digest('hex')}`);
        else assert.equal(text, normalizeExpression(moved.lowered), `${moved.name} (unreviewed change; current fingerprint ${createHash('sha256').update(text).digest('hex')})`);
        assert.doesNotMatch(source, /from ['"]express['"]|\breq\.|\bres\./);
    }
});

function fakeDatabase() {
    const operations: any[] = [];
    const client: any = new Proxy({}, {
        get(_target, model: string) {
            if (model === '$transaction') return async (operation: any, options: any) => {
                operations.push(['transaction', options]);
                return typeof operation === 'function' ? operation(client) : Promise.all(operation);
            };
            if (model.startsWith('$')) return async (...args: any[]) => { operations.push([model, ...args]); return []; };
            return new Proxy({}, { get(_delegate, operation: string) {
                return async (args: any) => {
                    operations.push([model, operation, args]);
                    if (operation === 'findMany') return [];
                    if (operation === 'count') return 0;
                    if (operation === 'findUnique' || operation === 'findFirst') return null;
                    if (operation.endsWith('Many')) return { count: 0 };
                    return { id: 1, ...args?.data };
                };
            } });
        },
    });
    return { client, operations };
}

function response() {
    const state: any = { status: 200, headers: {}, cookies: [], body: undefined };
    const res: any = {
        status(code: number) { state.status = code; return res; },
        json(body: any) { state.body = body; return res; },
        setHeader(key: string, value: string) { state.headers[key] = value; return res; },
        cookie(...args: any[]) { state.cookies.push(['set', ...args]); return res; },
        clearCookie(...args: any[]) { state.cookies.push(['clear', ...args]); return res; },
    };
    return { res, state };
}

const factories: Record<string, (dependencies: any) => any> = {
    health: createHealthController, auth: createAuthController, users: createUsersController,
    calls: createCallsController, customers: createCustomersController, analytics: createAnalyticsController,
    notifications: createNotificationsController, reference: createReferenceController,
    carryIn: createCarryInController, publicAccess: createPublicAccessController, share: createShareController,
    sales: createSalesController, brands: createBrandsController, locations: createLocationsController, orders: createOrdersController,
};

function harness() {
    const db = fakeDatabase();
    const events: any[] = [], mails: any[] = [];
    const emailTransporter: any = { sendMail: async (...args: any[]) => { mails.push(args); return {}; } };
    const dependencies: any = {
        prisma: db.client, JWT_SECRET: secret, otpCache: new Map(), usedShareTokens: new Set(),
        io: { sockets: { sockets: new Map() } }, emailTransporter, withRetry, capitalize,
        ...createTokenService(secret), ...createEmailService(emailTransporter),
        emitToAll: (...args: any[]) => events.push(args), revokeSockets: (...args: any[]) => events.push(['revoke', ...args]),
    };
    return { dependencies, db, events, mails };
}

function referenceHandler(source: string, dependencies: any) {
    const bindings = {
        ...dependencies, Prisma, bcrypt, jwt, crypto, isTransientDatabaseConnectionError,
        checkRateLimit, recordFailedAttempt, resetRateLimit, authenticateSession, credentialStamp,
        verifyHostCredential, assertHostCredentialUnchanged, canReceiveEvent, canCancelOrder, orderScope,
        serializable, HttpError, InputError, parseDateRange, createCallWithCustomer, createServiceWithCustomer,
        engineerAnalyticsQuery, salesEntriesQuery, customerHistory,
        ORDER_PAGE_ROLES: ORDER_READ_ROLES, ORDER_ACTION_ROLES: ORDER_WRITE_ROLES,
    };
    const code = ts.transpileModule(`const handler = ${source};`, {
        compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
    }).outputText;
    return new Function(...Object.keys(bindings), code + '\nreturn handler;')(...Object.values(bindings));
}

test('114 handlers match frozen pre-migration responses, query arguments and effects on empty-store/error fixtures', async t => {
    t.mock.method(console, 'error', () => {});
    t.mock.method(console, 'log', () => {});
    t.mock.method(crypto, 'randomBytes', ((size: number) => Buffer.alloc(size, 7)) as any);
    t.mock.method(crypto, 'randomUUID', () => '00000000-0000-4000-8000-000000000001');
    const fixtureEnvironment: Record<string, string> = {
        FRONTEND_ORIGIN: 'http://fixture.invalid', NODE_ENV: 'test',
        SPECIAL_ADMIN_USERNAME: 'fixture-admin', SPECIAL_ADMIN_PASSWORD: 'fixture-only-password',
        SPECIAL_ADMIN_SECRET: 'fixture-only-recovery-secret', SPECIAL_ADMIN_EMAIL: 'fixture@example.invalid',
    };
    for (const [key, value] of Object.entries(fixtureEnvironment)) {
        const previous = process.env[key];
        process.env[key] = value;
        t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
    }
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-12T12:00:00Z').getTime() });
    for (const contract of contracts) {
        const original = baseline.apis.find(a => a.id === contract.id);
        const before = harness(), after = harness();
        const request = () => ({
            body: {}, query: {}, params: { id: '1', phone: '0000000000', brandName: 'Fixture', linkId: 'invalid' },
            headers: { 'x-requested-with': 'XMLHttpRequest' }, cookies: {},
            user: { id: 1, username: 'fixture-host', role: 'HOST' }, accountProfile: undefined,
        });
        const expected = response(), actual = response();
        await referenceHandler(original.handlerText, before.dependencies)(request(), expected.res);
        await factories[contract.module]!(after.dependencies)[contract.name](request(), actual.res);
        assert.deepEqual(actual.state, expected.state, contract.id + ' response');
        // A reviewed change may add specific database calls (declared in approved-handler-changes.json); every other
        // call, the response, events and mail must still match the frozen original exactly.
        const added = approvedChanges.find(change => change.id === contract.id)?.addedQueries ?? [];
        const isAdded = (op: any) => added.some(([model, method]) => op[0] === model && op[1] === method);
        // Calls listed in changedArguments must still happen in the same place, but with reviewed new arguments.
        const changed = approvedChanges.find(change => change.id === contract.id)?.changedArguments ?? [];
        const comparable = (ops: any[]) => ops.map(op => changed.some(([model, method]) => op[0] === model && (op[1] === method || method === '*')) ? [op[0], typeof op[1] === 'string' ? op[1] : '*'] : op);
        assert.deepEqual(comparable(after.db.operations.filter((op: any) => !isAdded(op))), comparable(before.db.operations), contract.id + ' query sequence');
        assert.deepEqual(after.events, before.events, contract.id + ' event recipients/payload');
        assert.deepEqual(after.mails, before.mails, contract.id + ' mail');
    }
});

test('application construction does not query a database, start jobs, bind a port or add process handlers', async () => {
    const forbidden = new Proxy({}, { get() { throw new Error('Construction touched database'); } });
    const listeners = ['SIGINT', 'SIGTERM', 'uncaughtException', 'unhandledRejection'].map(event => process.listenerCount(event));
    const bootstrap = await import('../src/server.js');
    assert.equal(typeof bootstrap.startServer, 'function');
    const runtime = createApplication({ prisma: forbidden as any, jwtSecret: secret, emailTransporter: {} as any });
    try {
        assert.equal(runtime.httpServer.listening, false);
        assert.equal(runtime.routes.length, 114);
        assert.deepEqual(runtime.routes.map(r => [r.id, r.method, r.path, r.handlers.length]), contracts.map(r => [r.id, r.method, r.path, r.middleware.length + 1]));
        assert.deepEqual(['SIGINT', 'SIGTERM', 'uncaughtException', 'unhandledRejection'].map(event => process.listenerCount(event)), listeners);
    } finally { runtime.jobs.stop(); await new Promise<void>(resolve => runtime.io.close(() => resolve())); }
});
