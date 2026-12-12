import test from 'node:test';
import assert from 'node:assert/strict';
import { getSessionEpoch, registerSessionReset, resetSessionState } from '../src/utils/sessionScope.js';
test('session replacement invalidates pending responses and clears registered business state', () => {
  let calls=['private'],orders=['private']; const before=getSessionEpoch();
  registerSessionReset('test-calls',()=>{calls=[];});registerSessionReset('test-orders',()=>{orders=[];});
  resetSessionState();assert.equal(getSessionEpoch(),before+1);assert.deepEqual(calls,[]);assert.deepEqual(orders,[]);
});
