import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { bindSocketLifecycle } from '../src/utils/socketLifecycle.js';
class FakeSocket extends EventEmitter {
  active = true;
  connects = 0;
  disconnects = 0;
  connect() { this.connects++; }
  disconnect() { this.disconnects++; this.emit('disconnect', 'io client disconnect'); }
}
test('initial connection does not refetch; a later connection reconciles once', async () => {
  const socket = new FakeSocket(); let refreshes = 0;
  const dispose = bindSocketLifecycle(socket, { onReconnect: () => { refreshes++; } });
  socket.emit('connect'); await Promise.resolve(); assert.equal(refreshes, 0);
  socket.emit('disconnect', 'transport close'); socket.emit('connect');
  await Promise.resolve(); assert.equal(refreshes, 1);
  dispose(); assert.equal(socket.disconnects, 1); assert.equal(socket.eventNames().length, 0);
});
test('server revocation ends the session without reconnecting', () => {
  const socket = new FakeSocket(); let ended = 0;
  bindSocketLifecycle(socket, { onSessionEnded: () => { ended++; } });
  socket.emit('disconnect', 'io server disconnect');
  assert.equal(ended, 1); assert.equal(socket.connects, 0); assert.equal(socket.disconnects, 1);
});
test('invalid credentials terminate rather than retry', () => {
  const socket = new FakeSocket(); socket.active = false; let scheduled = 0; let ended = 0;
  bindSocketLifecycle(socket, { onSessionEnded: () => { ended++; }, schedule: () => { scheduled++; } });
  socket.emit('connect_error', new Error('Invalid token'));
  assert.equal(ended, 1); assert.equal(scheduled, 0);
});
test('temporary middleware failure retries with a bounded delay and cleanup cancels it', () => {
  const socket = new FakeSocket(); socket.active = false; let retry; let delay; const cancelled = [];
  const dispose = bindSocketLifecycle(socket, {
    schedule: (callback, ms) => { retry = callback; delay = ms; return 17; },
    cancel: id => cancelled.push(id),
  });
  socket.emit('connect_error', new Error('Authentication is temporarily unavailable'));
  assert.equal(delay, 1000); retry(); assert.equal(socket.connects, 1);
  socket.emit('connect_error', new Error('Authentication is temporarily unavailable'));
  assert.equal(delay, 2000); dispose(); assert.deepEqual(cancelled, [17]);
  retry(); assert.equal(socket.connects, 1);
});
test('transport reconnection stays owned by Socket.IO; disposing twice is harmless', () => {
  const socket = new FakeSocket(); let scheduled = 0;
  const dispose = bindSocketLifecycle(socket, { schedule: () => { scheduled++; } });
  socket.emit('connect_error', new Error('network unavailable'));
  assert.equal(scheduled, 0); dispose(); dispose(); assert.equal(socket.disconnects, 1);
});
