import test from 'node:test';
import assert from 'node:assert/strict';
import { InputError, parseDateRange } from '../src/utils/queryFilters.js';
import { engineerAnalyticsQuery, salesEntriesQuery } from '../src/services/reportQueries.js';
test('India business dates use an inclusive start and exclusive next-day end', () => {
    const range = parseDateRange('2026-12-12', '2026-12-12');
    assert.equal(range.gte!.toISOString(), '2026-12-11T18:30:00.000Z');
    assert.equal(range.lt!.toISOString(), '2026-12-12T18:30:00.000Z');
    assert.deepEqual(parseDateRange(undefined, ''), {});
    assert.equal(parseDateRange(undefined, '2024-02-29').lt!.toISOString(), '2024-02-29T18:30:00.000Z');
});
test('malformed, impossible, reversed and repeated date parameters are rejected', () => {
    for (const [start, end] of [['2026-02-30', undefined], ['2026-12-13', '2026-12-12'], [['2026-12-12'], undefined], ["2026-12-12'; DROP TABLE x;--", undefined]]) {
        assert.throws(() => parseDateRange(start, end), InputError);
    }
});
test('report filters stay parameterized', () => {
    const range = parseDateRange('2026-12-12', '2026-12-13');
    const sales = salesEntriesQuery(range);
    assert.deepEqual(sales.values, [range.gte, range.lt]);
    assert.equal(sales.sql.includes('2026-12-12'), false);
    const since = new Date('2026-01-01T00:00:00Z');
    assert.deepEqual(engineerAnalyticsQuery(since).values, [since]);
    assert.deepEqual(engineerAnalyticsQuery().values, []);
    assert.deepEqual(engineerAnalyticsQuery(since, 2).values, [since, 2]);
    assert.deepEqual(engineerAnalyticsQuery(undefined, 2).values, [2]);
});
