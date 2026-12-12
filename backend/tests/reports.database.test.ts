import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { engineerAnalyticsQuery, salesEntriesQuery } from '../src/services/reportQueries.js';
import { parseDateRange } from '../src/utils/queryFilters.js';
const enabled = process.env.RUN_READ_ONLY_DB_TESTS === '1';
test('report SQL matches reference calculations against a read-only database snapshot', { skip: !enabled }, async () => {
    const prisma = new PrismaClient({ log: [] });
    try {
        await prisma.$transaction(async tx => {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
            // Reference checks stay bounded; this test does not benchmark production load.
            const [entryCount, callCount] = await Promise.all([tx.salesEntry.count(), tx.call.count()]);
            assert.ok(entryCount <= 1000 && callCount <= 10000, 'Use an isolated test database for larger fixtures');
            const reports = await tx.$queryRaw<any[]>(engineerAnalyticsQuery());
            for (const row of reports) {
                const calls = await tx.call.findMany({ where: { assignedTo: row.name }, select: { status: true, assignedAt: true, completedAt: true } });
                const completed = calls.filter(c => c.status === 'COMPLETED');
                const timed = completed.filter(c => c.assignedAt && c.completedAt);
                const avg = timed.length ? timed.reduce((sum, c) => sum + (c.completedAt!.getTime() - c.assignedAt!.getTime()) / 3600000, 0) / timed.length : 0;
                assert.equal(row.totalAssigned, calls.length);
                assert.equal(row.completed, completed.length);
                assert.ok(Math.abs(row.avgResolutionTime - avg) < 0.000001);
            }
            const rows = await tx.$queryRaw<any[]>(salesEntriesQuery({}));
            assert.equal(rows.length, entryCount);
            for (const row of rows) {
                const logs = await tx.salesLog.findMany({ where: { salesEntryId: row.id }, orderBy: [{ loggedAt: 'desc' }, { id: 'desc' }] });
                assert.equal(row.visitCount, logs.filter(l => l.logType === 'VISIT').length);
                assert.equal(row.callCount, logs.filter(l => l.logType === 'CALL').length);
                assert.equal(row.lastLogType, logs[0]?.logType ?? null);
                assert.equal(row.lastLoggedAt?.getTime() ?? null, logs[0]?.loggedAt.getTime() ?? null);
                assert.equal(row.lastVisitDate?.getTime() ?? null, logs.find(l => l.logType === 'VISIT')?.loggedAt.getTime() ?? null);
                assert.equal(row.lastCallDate?.getTime() ?? null, logs.find(l => l.logType === 'CALL')?.loggedAt.getTime() ?? null);
            }
            const range = parseDateRange('2026-12-12', '2026-12-12');
            const filtered = await tx.$queryRaw<any[]>(salesEntriesQuery(range));
            assert.equal(filtered.length, await tx.salesEntry.count({ where: { createdAt: range } }));
        }, { isolationLevel: 'RepeatableRead', timeout: 30000 });
    } finally { await prisma.$disconnect(); }
});
