import test from 'node:test';
import assert from 'node:assert/strict';
import { createLatestRequest, isAbortError } from '../src/utils/latestRequest.js';

function deferred() { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; }

// Mirrors how stores/components use the helper: request, then commit only if still the latest.
async function load(latest, response, commit) {
  const request = latest.begin();
  const value = await response;
  if (request.isLatest()) commit(value);
  return request;
}

test('responses resolved in reverse order: only the newest input commits', async () => {
  const latest = createLatestRequest();
  const committed = [];
  const first = deferred(), second = deferred(), third = deferred();
  const jobs = [load(latest, first.promise, v => committed.push(v)), load(latest, second.promise, v => committed.push(v)), load(latest, third.promise, v => committed.push(v))];
  third.resolve('city-3'); second.resolve('city-2'); first.resolve('city-1');
  await Promise.all(jobs);
  assert.deepEqual(committed, ['city-3']);
});

test('a newer begin() aborts the previous request signal', () => {
  const latest = createLatestRequest();
  const a = latest.begin();
  const b = latest.begin();
  assert.equal(a.signal.aborted, true);
  assert.equal(b.signal.aborted, false);
  assert.equal(a.isLatest(), false);
  assert.equal(b.isLatest(), true);
});

test('cancel (input cleared, unmount, session replaced) lets nothing pending commit', async () => {
  const latest = createLatestRequest();
  const committed = [];
  const pending = deferred();
  const job = load(latest, pending.promise, v => committed.push(v));
  latest.cancel();
  pending.resolve('stale');
  const request = await job;
  assert.deepEqual(committed, []);
  assert.equal(request.signal.aborted, true);
});

test('after a failed latest request a retry can still commit', async () => {
  const latest = createLatestRequest();
  const committed = [];
  await assert.rejects(load(latest, Promise.reject(new Error('offline')), v => committed.push(v)));
  await load(latest, Promise.resolve('ok'), v => committed.push(v));
  assert.deepEqual(committed, ['ok']);
});

test('abort errors from fetch and axios are recognised, real failures are not', () => {
  assert.equal(isAbortError(Object.assign(new Error('x'), { name: 'AbortError' })), true);
  assert.equal(isAbortError(Object.assign(new Error('x'), { name: 'CanceledError', code: 'ERR_CANCELED' })), true);
  assert.equal(isAbortError(new Error('Network Error')), false);
  assert.equal(isAbortError(undefined), false);
});
