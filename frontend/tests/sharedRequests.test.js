import test from 'node:test';
import assert from 'node:assert/strict';
import { createSharedRequest, createReferenceLoader } from '../src/utils/sharedRequests.js';
function deferred() { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; }
test('100 simultaneous consumers share one request', async () => {
  const share=createSharedRequest(), wait=deferred(); let requests=0;
  const jobs=Array.from({length:100},()=>share('session-a',()=>{ requests++; return wait.promise; }));
  await Promise.resolve(); assert.equal(requests,1); wait.resolve(['one']);
  assert.deepEqual(await Promise.all(jobs),Array.from({length:100},()=>['one']));
});
test('failed requests can be retried and sessions never share work', async () => {
  const share=createSharedRequest();let requests=0;
  await assert.rejects(share('a',()=>{requests++;throw new Error('offline');}));
  await share('a',()=>{requests++;return 1;});
  await Promise.all([share('a',()=>{requests++;}),share('b',()=>{requests++;})]);
  assert.equal(requests,4);
});
test('successful empty lookups are cached and explicit refresh still runs', async () => {
  let data=[],requests=0;
  const load=createReferenceLoader({session:()=> 'a',read:()=>data,request:async()=>{requests++;return [];},commit:rows=>{data=rows;}});
  await load();await load();assert.equal(requests,1);await load({force:true});assert.equal(requests,2);
});
test('old-account responses are discarded and cannot overwrite a new account', async () => {
  let session='a',data=[];const a=deferred();
  const load=createReferenceLoader({session:()=>session,read:()=>data,request:()=>session==='a'?a.promise:Promise.resolve(['new-account']),commit:rows=>{data=rows;}});
  const old=load();await Promise.resolve();session='b';await load();a.resolve(['old-account']);await old;
  assert.deepEqual(data,['new-account']);
});
test('lookup errors are not cached as a successful empty result', async () => {
  let requests=0,errors=0;
  const load=createReferenceLoader({session:()=> 'a',read:()=>[],request:async()=>{if(++requests===1)throw new Error('offline');return [];},commit:()=>{},onError:()=>{errors++;}});
  await load();await load();assert.equal(requests,2);assert.equal(errors,1);
});
test('invalidate makes the next load refetch, and the result is cached again', async () => {
  let data=[],requests=0;
  const load=createReferenceLoader({session:()=> 'a',read:()=>data,request:async()=>[++requests],commit:rows=>{data=rows;}});
  await load();await load();assert.equal(requests,1);
  load.invalidate();await load();assert.equal(requests,2);assert.deepEqual(data,[2]);
  await load();assert.equal(requests,2);
});
test('a response requested before invalidate cannot overwrite newer data or mark the cache fresh', async () => {
  let data=[],requests=0;const first=deferred();
  const load=createReferenceLoader({session:()=> 'a',read:()=>data,request:()=>++requests===1?first.promise:Promise.resolve(['fresh']),commit:rows=>{data=rows;}});
  const stale=load();await Promise.resolve();
  load.invalidate();
  await load();assert.deepEqual(data,['fresh']);assert.equal(requests,2);
  first.resolve(['stale']);await stale;
  assert.deepEqual(data,['fresh']);
  await load();assert.equal(requests,2,'fresh result stays cached');
});
test('a new session (login, logout, forced logout) never reuses the previous session cache', async () => {
  let epoch=0,data=[],requests=0;
  const load=createReferenceLoader({session:()=>`${epoch}:token`,read:()=>data,request:async()=>[`epoch-${epoch}`,++requests],commit:rows=>{data=rows;}});
  await load();await load();assert.equal(requests,1);
  epoch++;data=[];
  await load();assert.equal(requests,2);assert.equal(data[0],'epoch-1');
});
test('roles without access get no request and nothing cached', async () => {
  let requests=0;
  const load=createReferenceLoader({session:()=>null,read:()=>['must-not-read'],request:async()=>{requests++;return [];},commit:()=>{}});
  assert.deepEqual(await load(),[]);assert.deepEqual(await load({force:true}),[]);assert.equal(requests,0);
});
test('an invalidation during the only in-flight load reloads instead of leaving a partial list', async () => {
  let data=[],requests=0;const first=deferred();
  const load=createReferenceLoader({session:()=> 'a',read:()=>data,request:()=>++requests===1?first.promise:Promise.resolve(['after-event']),commit:rows=>{data=rows;}});
  const pending=load();await Promise.resolve();
  load.invalidate();data=['patched-by-event'];
  first.resolve(['before-event']);
  assert.deepEqual(await pending,['after-event']);assert.deepEqual(data,['after-event']);assert.equal(requests,2);
  await load();assert.equal(requests,2,'reloaded result is cached');
});
