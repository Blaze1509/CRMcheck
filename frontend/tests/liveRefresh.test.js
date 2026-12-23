import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveRefresh } from '../src/utils/sharedRequests.js';

function fakeDocument() {
  const listeners = [];
  return {
    hidden: false,
    addEventListener(type, fn) { if (type === 'visibilitychange') listeners.push(fn); },
    setHidden(value) { this.hidden = value; listeners.forEach(fn => fn()); },
  };
}
function fakeTimers() {
  const timers = new Map(); let next = 1;
  return {
    setTimer: (fn) => { const id = next++; timers.set(id, fn); return id; },
    clearTimer: (id) => timers.delete(id),
    flush: async () => { const fns = [...timers.values()]; timers.clear(); fns.forEach(fn => fn()); await new Promise(r => setImmediate(r)); },
    get size() { return timers.size; },
  };
}

test('a burst of events becomes one reload', async () => {
  const doc = fakeDocument(), timers = fakeTimers(); let runs = 0;
  const refresh = createLiveRefresh(async () => { runs++; }, { doc, ...timers });
  refresh(); refresh(); refresh();
  assert.equal(timers.size, 1);
  await timers.flush();
  assert.equal(runs, 1);
});

test('hidden tab fetches nothing, then reloads once when visible again', async () => {
  const doc = fakeDocument(), timers = fakeTimers(); let runs = 0;
  const refresh = createLiveRefresh(async () => { runs++; }, { doc, ...timers });
  doc.hidden = true;
  refresh(); refresh();
  assert.equal(timers.size, 0);
  await timers.flush();
  assert.equal(runs, 0);
  doc.setHidden(false);
  await timers.flush();
  assert.equal(runs, 1);
});

test('tab hidden before the delay ends: reload deferred to visibility', async () => {
  const doc = fakeDocument(), timers = fakeTimers(); let runs = 0;
  const refresh = createLiveRefresh(async () => { runs++; }, { doc, ...timers });
  refresh();
  doc.hidden = true;
  await timers.flush();
  assert.equal(runs, 0);
  doc.setHidden(false);
  await timers.flush();
  assert.equal(runs, 1);
});

test('cancel drops pending reloads', async () => {
  const doc = fakeDocument(), timers = fakeTimers(); let runs = 0;
  const refresh = createLiveRefresh(async () => { runs++; }, { doc, ...timers });
  refresh();
  refresh.cancel();
  await timers.flush();
  doc.hidden = true; refresh(); refresh.cancel(); doc.setHidden(false);
  await timers.flush();
  assert.equal(runs, 0);
});
