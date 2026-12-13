import test from 'node:test';
import assert from 'node:assert/strict';
import { patchDirectoryRow } from '../src/utils/customerDirectory.js';

const row = { id: 7, name: 'Old', phone: '9000000001', email: null, address: null, outsideCalls: 3, carryInServices: 1, totalInteractions: 4, lastActivityDate: '2026-12-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z' };

test('an edit response replaces the edited fields and keeps authoritative counters', () => {
  const updated = { ...row, name: 'New', email: 'a@example.invalid', updatedAt: '2026-12-13T00:00:00.000Z' };
  const next = patchDirectoryRow(row, updated);
  assert.equal(next.name, 'New');
  assert.equal(next.email, 'a@example.invalid');
  assert.equal(next.outsideCalls, 3);
  assert.equal(next.totalInteractions, 4);
  assert.equal('updatedAt' in next, false, 'row keeps the directory response shape');
  assert.notEqual(next, row, 'state is replaced, not mutated');
  assert.equal(row.name, 'Old');
});

test('server-changed counters in the response win over the stale row', () => {
  assert.equal(patchDirectoryRow(row, { ...row, totalInteractions: 9 }).totalInteractions, 9);
});
