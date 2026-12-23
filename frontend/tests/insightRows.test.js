import test from 'node:test';
import assert from 'node:assert/strict';
import { insightRows } from '../src/utils/insightRows.js';

test('insight view rows become objects with exactly the listed fields and the sent values', () => {
  const data = {
    fields: ['status', 'assignedTo', 'createdAt', 'completedAt', 'dcRequired', 'callCount'],
    rows: [['COMPLETED', 'eng', '2026-01-01T00:00:00.000Z', '2026-01-02T08:30:00.000Z', true, 2], ['PENDING', null, '2026-01-03T00:00:00.000Z', null, false, 1]],
  };
  assert.deepEqual(insightRows(data), [
    { status: 'COMPLETED', assignedTo: 'eng', createdAt: '2026-01-01T00:00:00.000Z', completedAt: '2026-01-02T08:30:00.000Z', dcRequired: true, callCount: 2 },
    { status: 'PENDING', assignedTo: null, createdAt: '2026-01-03T00:00:00.000Z', completedAt: null, dcRequired: false, callCount: 1 },
  ]);
  assert.deepEqual(insightRows({ fields: ['id'], rows: [] }), []);
});

test('a legacy full array (server without the view) is used as is', () => {
  const legacy = [{ id: 1, status: 'PENDING', problem: 'x' }];
  assert.equal(insightRows(legacy), legacy);
});
