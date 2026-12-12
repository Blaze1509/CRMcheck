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
