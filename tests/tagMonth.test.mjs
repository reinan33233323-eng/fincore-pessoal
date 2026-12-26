import test from 'node:test';
import assert from 'node:assert/strict';
import { tagMonth } from '../src/lib/tagMonth.ts';

test('owner totals join bank and own card, by cash date and invoice, without control cards or transfers', () => {
  const base = { kind: 'despesa', status: 'previsto', date: '2027-01-10', tags: ['Reinan'] };
  const result = tagMonth([
    { ...base, amount: 100 },
    { ...base, amount: 10, status: 'realizado', paidDate: '2026-12-30' },
    { ...base, amount: 50, creditCardId: 'nu', invoiceMonth: '2027-01', date: '2027-01-23' },
    { ...base, amount: 70, creditCardId: 'nu', invoiceMonth: '2027-02' },
    { ...base, amount: 900, creditCardId: 'san', invoiceMonth: '2027-01' },
    { ...base, amount: 5, tags: ['gisele'] },
    { ...base, amount: 7, tags: [] },
    { ...base, amount: 300, tags: [], cardPayment: true },
    { ...base, amount: 400, kind: 'receita' },
  ], [{ id: 'nu' }, { id: 'san', include_in_balance: false }], '2027-01');
  assert.deepEqual(result.map(item => [item.tag, item.expense, item.count]),
    [['Reinan', 150, 2], ['Gisele', 5, 1], ['Reinan e Gisele', 0, 0], ['', 7, 1]]);
});
