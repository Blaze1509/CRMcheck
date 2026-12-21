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
                const validDurations = timed.map(c => (c.completedAt!.getTime() - c.assignedAt!.getTime()) / 3600000)
                    .filter(hours => hours >= 0).sort((a, b) => a - b);
                const middle = Math.floor(validDurations.length / 2);
                const median = validDurations.length
                    ? (validDurations[middle]! + validDurations[Math.floor((validDurations.length - 1) / 2)]!) / 2
                    : null;
                assert.equal(row.timedCompletions, validDurations.length);
                if (median === null) assert.equal(row.medianResolutionHours, null);
                else assert.ok(Math.abs(row.medianResolutionHours - median) < 0.000001);
                const p90Index = (validDurations.length - 1) * .9;
                if (p90Index < 0) assert.equal(row.p90ResolutionHours, null);
                else {
                    const low = validDurations[Math.floor(p90Index)]!;
                    const high = validDurations[Math.ceil(p90Index)]!;
                    assert.ok(Math.abs(row.p90ResolutionHours - (low + (high - low) * (p90Index % 1))) < 0.000001);
                }
                assert.equal(row.closedUnder24h + row.closed24To72h + row.closed72To168h + row.closed168hPlus, row.timedCompletions);
                assert.equal(row.weeklyActivity.length, 8);
                assert.equal(row.openNow, calls.length - completed.length);
                assert.equal(row.visitedOpen, calls.filter(c => c.status === 'VISITED').length);
                assert.equal(row.openUnder3Days + row.open3To6Days + row.open7To13Days + row.open14PlusDays, row.openNow);
            }
            const recentReports = await tx.$queryRaw<any[]>(engineerAnalyticsQuery(new Date(Date.now() - 7 * 86400000)));
            assert.deepEqual(recentReports.map(row => [row.name, row.openNow, row.oldestOpenDays]),
                reports.map(row => [row.name, row.openNow, row.oldestOpenDays]));
            assert.deepEqual(recentReports.map(row => row.weeklyActivity), reports.map(row => row.weeklyActivity));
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
