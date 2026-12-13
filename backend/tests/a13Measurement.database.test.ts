import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient, type Prisma } from '@prisma/client';
import { serializable } from '../src/repositories/transaction.js';
import { createCallInTransaction } from '../src/services/interactions.js';

// A13 measurement: SQL statements of the current upsert → create → counter update versus a consolidated
// upsert-with-counters → create, on real PostgreSQL. Records both and checks identical results.
test('A13: statement count and equivalence of consolidated customer counters', { skip: process.env.RUN_MVC_DB_TESTS !== '1' }, async t => {
    const raw = process.env.MVC_TEST_DATABASE_URL;
    assert.ok(raw && new URL(raw).hostname === '127.0.0.1');
    const prisma = new PrismaClient({ datasources: { db: { url: raw } }, log: [{ emit: 'event', level: 'query' }] });
    t.after(() => prisma.$disconnect());
    const statements: string[] = [];
    prisma.$on('query', e => { statements.push(e.query.split(/\s+/).slice(0, 3).join(' ')); });

    const consolidated = (tx: Prisma.TransactionClient, data: any) => (async () => {
        const now = new Date();
        const customer = await tx.customer.upsert({
            where: { phone: data.phone },
            update: { outsideCalls: { increment: 1 }, totalInteractions: { increment: 1 }, lastCallDate: now, lastActivityDate: now },
            create: { name: data.customerName, phone: data.phone, email: data.email ?? null, address: data.address ?? null, outsideCalls: 1, totalInteractions: 1, lastCallDate: now, lastActivityDate: now },
        });
        return tx.call.create({ data: { ...data, customerId: customer.id } });
    })();
    const body = (phone: string) => ({ customerName: 'A13', phone, problem: 'p', category: 'c', status: 'PENDING', createdBy: 'a13', email: null, address: 'x' });
    const measure = async (label: string, fn: (tx: Prisma.TransactionClient, data: any) => Promise<unknown>, phone: string) => {
        const out: Record<string, unknown> = {};
        for (const kind of ['new', 'existing']) {
            statements.length = 0;
            const start = performance.now();
            await serializable(prisma, tx => fn(tx, body(phone)) as Promise<any>);
            out[kind] = { statements: statements.length, kinds: [...statements], ms: +(performance.now() - start).toFixed(2) };
        }
        console.log(`A13 ${label}: ${JSON.stringify(out)}`);
        return out as any;
    };
    const current = await measure('current', createCallInTransaction, '4440000001');
    const merged = await measure('consolidated', consolidated, '4440000002');
    const a = await prisma.customer.findUniqueOrThrow({ where: { phone: '4440000001' } });
    const b = await prisma.customer.findUniqueOrThrow({ where: { phone: '4440000002' } });
    for (const key of ['outsideCalls', 'totalInteractions', 'carryInServices', 'name', 'email', 'address'] as const) assert.equal(a[key], b[key], key);

    // Contention: 8 simultaneous first calls for one new phone, each variant (5 rounds); compare outcomes.
    const contention = async (fn: any, prefix: string) => {
        let ok = 0, failed = 0;
        for (let round = 0; round < 5; round++) {
            const phone = `${prefix}${round}`;
            const results = await Promise.allSettled(Array.from({ length: 8 }, () => serializable(prisma, tx => fn(tx, body(phone)))));
            ok += results.filter(r => r.status === 'fulfilled').length; failed += results.filter(r => r.status === 'rejected').length;
            const customer = await prisma.customer.findUniqueOrThrow({ where: { phone } });
            const calls = await prisma.call.count({ where: { phone } });
            assert.equal(customer.outsideCalls, calls, 'counter equals committed calls'); assert.equal(customer.totalInteractions, calls);
        }
        return { ok, failed };
    };
    const currentContention = await contention(createCallInTransaction, '44400100');
    const mergedContention = await contention(consolidated, '44400200');
    console.log(`A13 contention (40 submissions each): current ${JSON.stringify(currentContention)} consolidated ${JSON.stringify(mergedContention)}`);
    console.log(`A13 summary: current new=${current.new.statements} existing=${current.existing.statements}; consolidated new=${merged.new.statements} existing=${merged.existing.statements}`);
});
