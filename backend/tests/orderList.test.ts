import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOrderListQuery, orderMatchesSearch, parseOrderRemark } from '../src/services/orderList.js';

test('A01 orders: query validation keeps defaults and rejects malformed or oversized input', () => {
    assert.deepEqual(parseOrderListQuery({ limit: '50' }), { limit: 50, offset: 0, dir: 'desc' });
    assert.deepEqual(parseOrderListQuery({ limit: '10', offset: '20', status: 'ALL', createdBy: 'ALL', q: '  ', sort: 'firm', dir: 'asc' }), { limit: 10, offset: 20, sort: 'firm', dir: 'asc' });
    for (const bad of [{ limit: '0' }, { limit: '101' }, { limit: '1.5' }, { limit: ['5'] }, { offset: '-1' }, { status: 'DELETED' }, { sort: 'password' }, { dir: 'up' }, { q: ['a'] }]) {
        assert.throws(() => parseOrderListQuery({ limit: '5', ...bad }), (e: any) => e.name === 'InputError' || /Invalid/.test(e.message), JSON.stringify(bad));
    }
});

const order = (overrides: Record<string, unknown> = {}) => ({
    orderRemark: 'plain remark', calledBy: null, createdBy: 'sales1', status: 'PENDING', billingRemark: null, billedBy: null,
    completionRemark: null, completedBy: null,
    salesEntry: { firmName: 'Acme Traders', city: 'Surat', area: 'Adajan', gstNo: '24ABC', contactPerson1Name: 'Ravi', contactPerson1Number: '98765' },
    holds: [] as Array<{ remark: string | null; heldBy: string | null }>, ...overrides,
} as any);

test('A01 orders: search predicate matches the page rule field by field', () => {
    assert.equal(orderMatchesSearch(order(), 'ACME'), true, 'case-insensitive firm');
    assert.equal(orderMatchesSearch(order(), '987'), true, 'contact number substring');
    assert.equal(orderMatchesSearch(order(), 'pending'), true, 'status');
    assert.equal(orderMatchesSearch(order({ holds: [{ remark: 'waiting for stock', heldBy: 'acct' }] }), 'STOCK'), true, 'hold remark');
    assert.equal(orderMatchesSearch(order(), 'nothing-here'), false);
});

test('A01 orders: structured remarks match only item code/configuration, plain remarks match their text', () => {
    const table = JSON.stringify({ type: 'table', items: [{ code: 'LAP-15', configuration: 'i5 16GB', qty: 3 }] });
    assert.ok(parseOrderRemark(table));
    assert.equal(orderMatchesSearch(order({ orderRemark: table }), 'lap-15'), true);
    assert.equal(orderMatchesSearch(order({ orderRemark: table }), '16gb'), true);
    assert.equal(orderMatchesSearch(order({ orderRemark: table }), 'qty'), false, 'JSON keys are not searchable, as in the page');
    assert.equal(orderMatchesSearch(order({ orderRemark: table }), 'table'), false);
    assert.equal(orderMatchesSearch(order({ orderRemark: '{"not":"a table"}' }), 'not'), true, 'non-table JSON is plain text');
});
