import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCallIncrement } from '../src/utils/callUpdates.js';

const call = { id: 1, status: 'ASSIGNED', assignedTo: 'eng1', callCount: 2, lastCalledAt: '2026-12-01T00:00:00.000Z' };

test('applies only the counter and timestamp of an increment', () => {
  const [next] = applyCallIncrement([call], { ...call, status: 'PENDING', assignedTo: null, callCount: 3, lastCalledAt: '2026-12-13T00:00:00.000Z' });
  assert.deepEqual(next, { ...call, callCount: 3, lastCalledAt: '2026-12-13T00:00:00.000Z' });
});

test('a newer status change delivered first by a socket event is not undone by the increment response', () => {
  const afterSocket = [{ ...call, status: 'COMPLETED', callCount: 3, lastCalledAt: 'T3' }];
  const [next] = applyCallIncrement(afterSocket, { ...call, callCount: 3, lastCalledAt: 'T3' });
  assert.equal(next.status, 'COMPLETED');
});

test('an older response arriving after a newer increment is ignored (reversed order)', () => {
  const current = [{ ...call, callCount: 5, lastCalledAt: 'T5' }];
  assert.equal(applyCallIncrement(current, { ...call, callCount: 4, lastCalledAt: 'T4' }), current);
});

test('response and duplicate socket event produce one row, and a call outside the list is never inserted', () => {
  const update = { ...call, callCount: 3, lastCalledAt: 'T3' };
  const once = applyCallIncrement([call], update);
  const twice = applyCallIncrement(once, update);
  assert.equal(twice, once, 'second application is a no-op');
  assert.equal(twice.length, 1);
  const others = [{ ...call, id: 2 }];
  assert.equal(applyCallIncrement(others, update), others, 'not added to a list that does not contain it');
});
