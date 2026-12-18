import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocationResolver, runKeyedWithConcurrency } from '../src/utils/locationResolver.js';

function fakeApi({ cities = [], areas = {}, failCityCreate = false } = {}) {
  const calls = [];
  let nextId = 100;
  return {
    calls,
    get: async (url) => { calls.push(`GET ${url}`); await new Promise(r => setTimeout(r, 2)); if (url === '/cities') return { data: [...cities] }; const id = Number(url.split('=')[1]); return { data: [...(areas[id] || [])] }; },
    post: async (url, body) => {
      calls.push(`POST ${url} ${body.name}`); await new Promise(r => setTimeout(r, 2));
      if (url === '/cities') { if (failCityCreate) throw new Error('403'); const c = { id: nextId++, name: body.name }; cities.push(c); return { data: c }; }
      const a = { id: nextId++, name: body.name, cityId: body.cityId }; (areas[body.cityId] ||= []).push(a); return { data: a };
    },
  };
}

test('A10: 100 rows over 3 cities and 5 areas need 1 city read, 1 area read per city and one create per missing location', async () => {
  const api = fakeApi({ cities: [{ id: 1, name: 'Surat' }, { id: 2, name: 'Rajkot' }], areas: { 1: [{ id: 11, name: 'Adajan', cityId: 1 }] } });
  const ensure = createLocationResolver(api);
  const rows = Array.from({ length: 100 }, (_, i) => [[' surat ', 'adajan'], ['RAJKOT', 'kalawad'], ['vapi', 'gidc'], ['Surat', 'Vesu'], ['rajkot', 'Kalawad ']][i % 5]);
  const results = await Promise.all(rows.map(([c, a]) => ensure(c, a)));
  const counts = api.calls.reduce((m, c) => { const k = c.split(' ').slice(0, 2).join(' ').replace(/\?.*/, ''); m[k] = (m[k] || 0) + 1; return m; }, {});
  assert.deepEqual(counts, { 'GET /cities': 1, 'GET /areas': 3, 'POST /cities': 1, 'POST /areas': 3 });
  assert.equal(results[0].city.name, 'Surat'); assert.equal(results[0].area.name, 'Adajan');
  assert.equal(results[2].city.name, 'Vapi', 'created with capitalised name'); assert.equal(results[2].area.name, 'Gidc');
  assert.equal(results[1].area.id, results[4].area.id, 'same area for differently cased/padded names');
});

test('A10: a failed auto-create leaves the location unresolved (row continues) and is retried for a later row', async () => {
  const api = fakeApi({ failCityCreate: true });
  const ensure = createLocationResolver(api);
  assert.deepEqual(await ensure('Nowhere', 'x'), { city: null, area: null });
  await ensure('Nowhere', 'x');
  assert.equal(api.calls.filter(c => c.startsWith('POST /cities')).length, 2);
  assert.deepEqual(await ensure('', ''), { city: null, area: null });
});

test('A10: bounded concurrency keeps same-key rows in order and never exceeds the limit', async () => {
  let inFlight = 0, peak = 0; const order = [];
  const rows = Array.from({ length: 20 }, (_, i) => ({ i, gst: i % 4 === 0 ? 'DUP' : `G${i}` }));
  await runKeyedWithConcurrency(rows, { limit: 4, key: r => r.gst }, async r => {
    inFlight++; peak = Math.max(peak, inFlight); order.push(r.i); await new Promise(res => setTimeout(res, 3)); inFlight--;
  });
  assert.ok(peak <= 4); assert.equal(order.length, 20);
  const dups = order.filter(i => i % 4 === 0);
  assert.deepEqual(dups, [0, 4, 8, 12, 16], 'duplicate-GST rows processed in file order');
});
