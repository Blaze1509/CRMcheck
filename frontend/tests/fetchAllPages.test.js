import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAllPages } from '../src/utils/sharedRequests.js';

const source = (total, delays = {}) => {
  const rows = Array.from({ length: total }, (_, i) => i);
  const calls = [];
  let active = 0, peak = 0;
  const fetchPage = async (offset) => {
    calls.push(offset); active += 1; peak = Math.max(peak, active);
    await new Promise(r => setTimeout(r, delays[offset] ?? 1));
    active -= 1;
    return { items: rows.slice(offset, offset + 10), total };
  };
  return { fetchPage, calls, peak: () => peak };
};

test('returns every row in offset order even when pages finish out of order', async () => {
  const s = source(45, { 10: 15, 20: 1, 30: 8 });
  assert.deepEqual(await fetchAllPages(s.fetchPage, { pageSize: 10 }), Array.from({ length: 45 }, (_, i) => i));
  assert.deepEqual([...s.calls].sort((a, b) => a - b), [0, 10, 20, 30, 40]);
});

test('stops at maxPages, like the sequential loop it replaces', async () => {
  const s = source(100);
  const rows = await fetchAllPages(s.fetchPage, { pageSize: 10, maxPages: 3 });
  assert.equal(rows.length, 30);
  assert.equal(s.calls.length, 3);
});

test('one request for a single or empty page; concurrency is capped', async () => {
  const one = source(7);
  assert.equal((await fetchAllPages(one.fetchPage, { pageSize: 10 })).length, 7);
  assert.equal(one.calls.length, 1);
  const none = source(0);
  assert.deepEqual(await fetchAllPages(none.fetchPage, { pageSize: 10 }), []);
  const many = source(200);
  await fetchAllPages(many.fetchPage, { pageSize: 10, maxPages: 20, concurrency: 3 });
  assert.ok(many.peak() <= 3);
});

test('a failed page rejects the whole read', async () => {
  const fetchPage = async (offset) => { if (offset === 20) throw new Error('boom'); return { items: [offset], total: 40 }; };
  await assert.rejects(fetchAllPages(fetchPage, { pageSize: 10 }), /boom/);
});
