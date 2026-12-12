import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldClearSession } from '../src/utils/authFailure.js';
test('network failures and server/database outages do not clear a signed session', () => {
  for (const error of [new Error('offline'), { code: 'ECONNABORTED' }, { response: { status: 503 } }, { response: { status: 500 } }]) {
    assert.equal(shouldClearSession(error), false);
  }
});
test('explicit invalid or forbidden authentication does clear the session', () => {
  assert.equal(shouldClearSession({ response: { status: 401 } }), true);
  assert.equal(shouldClearSession({ response: { status: 403 } }), true);
});
