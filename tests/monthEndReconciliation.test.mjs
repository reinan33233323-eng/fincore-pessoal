import test from 'node:test';
import assert from 'node:assert/strict';
import { affectsBankCash, cashDate, cashPosition } from '../src/lib/finance.ts';
import { buildCashFlow, summarizeCashMonth } from '../src/lib/cashFlow.ts';
import { buildBankForecast } from '../src/lib/bankForecast.ts';
import { cardForecastBankEntries } from '../src/lib/cardForecastBank.ts';
import { balanceCardEntries } from '../src/lib/cardBalance.ts';
import { cardInvoices } from '../src/lib/cardLedger.ts';
import { cardPaymentEntries } from '../src/lib/credit.ts';

const banks = [{ id: 'a', name: 'Itaú' }, { id: 'b', name: 'Conta B' }];
const ids = banks.map(bank => bank.id);
const today = '2028-03-01';
const row = (id, amount, date, patch = {}) => ({
  id, amount, date, kind: 'receita', status: 'realizado', bankId: 'a', ...patch,
});

test('receiving on the last day or the next day changes only the corresponding closing balance', () => {
  const opening = row('opening', 412.63, '2028-02-01');
  const salary = row('monthly', 230.07, '2028-02-29');
  const expense = row('expense', 61.22, today, { kind: 'despesa' });
  for (const [paidDate, february] of [['2028-02-29', 642.70], [today, 412.63]]) {
    const receipt = { ...salary, paidDate };
    const entries = [opening, receipt, expense];
    const ledger = buildCashFlow(entries, ids, [], '2028-02', 2, today);
    const footer = buildBankForecast(entries, banks, [], '2028-02', today);
    const reports = cashPosition(entries, '2028-02-01', '2028-02-29', today);
    assert.equal(cashDate(receipt), paidDate);
    assert.equal(footer.accounts[0].closing, february);
    assert.equal(footer.accounts[0].actual, 581.48);
    assert.equal(ledger.months[1].opening, february);
    assert.equal(ledger.months[1].closing, 581.48);
    assert.equal(summarizeCashMonth(ledger.months[0]).closing, reports.closing);
    assert.equal(reports.projectedClosing, february);
  }
  const unpaid = [opening, { ...salary, status: 'previsto', paidDate: null }, expense];
  const ledger = buildCashFlow(unpaid, ids, [], '2028-02', 2, today);
  assert.equal(ledger.actual, 351.41);
  assert.equal(ledger.months[0].closing, 412.63);
  assert.equal(ledger.months[1].pendingIncome, 230.07);
  assert.equal(ledger.months[1].closing, 581.48);
});

test('reports and account forecasts reconcile partial invoices, overdue amounts and adjustments across consecutive months', () => {
  const cards = [
    { id: 'card', name: 'Nubank', closing_day: 5, due_day: 10 },
    { id: 'other', name: 'Controle', include_in_balance: false, closing_day: 5, due_day: 10 },
  ];
  const entries = [
    row('opening', 500, '2028-02-01', { balanceAdjustment: true }),
    row('pending', 42.01, '2028-02-20', { status: 'previsto' }),
    row('unknown', 4500, '2028-02-20', { bankId: null }),
    row('rent', 10.11, '2028-03-03', { kind: 'despesa', status: 'previsto', bankId: 'b' }),
    row('invoice', 130.15, '2028-03-10', { kind: 'despesa', status: 'previsto', creditCardId: 'card', invoiceMonth: '2028-03', bankId: null }),
    row('control', 10000, '2028-03-10', { kind: 'despesa', status: 'previsto', creditCardId: 'other' }),
    ...cardPaymentEntries([{id:'partial', card_id:'card', invoice_month:'2028-03', bank_id:'a', amount:20.14, paid_date:'2028-02-29', settled_date:null, settled_bank:null}], cards),
  ];
  const assigned = cardForecastBankEntries(entries, banks, cards);
  const cash = balanceCardEntries(assigned, cards).filter(entry => affectsBankCash(entry, new Set(ids)));
  for (const [month, end, expected] of [['2028-02','29',479.86], ['2028-03','31',401.75], ['2028-04','30',401.75]]) {
    const forecast = buildBankForecast(entries, banks, cards, month, today);
    assert.equal(forecast.total.closing, expected);
    for (const account of [forecast.total, ...forecast.accounts]) {
      const rows = account.id === 'total' ? cash : cash.filter(entry => entry.bankId === account.id);
      const report = cashPosition(rows, month+'-01', month+'-'+end, today);
      assert.equal(report.projectedClosing, account.closing);
    }
  }
  const invoice = cardInvoices(cash, cards, true).find(entry => entry.invoiceSummary);
  assert.equal(invoice.bankId, 'a');
  assert.equal(invoice.amount, 110.01);
});

test('settlements from one invoice remain visible on each movement date and in each paying account', () => {
  const cards = [{ id: 'card', name: 'Cartão', closing_day: 2, due_day: 8 }];
  const purchase = { creditCardId: 'card', invoiceMonth: '2028-03', kind: 'despesa' };
  const entries = [
    row('one', 51.41, '2028-03-08', { ...purchase, paidDate: '2028-02-29' }),
    row('two', 20.57, '2028-03-08', { ...purchase, bankId: 'b', paidDate: '2028-03-01' }),
    row('three', 14.52, '2028-03-08', { ...purchase, status: 'previsto' }),
  ];
  const list = cardInvoices(entries, cards, true);
  assert.deepEqual(list.map(item => [cashDate(item), item.bankId, item.status, item.amount]), [
    ['2028-02-29', 'a', 'realizado', 51.41],
    ['2028-03-01', 'b', 'realizado', 20.57],
    ['2028-03-08', 'a', 'previsto', 14.52],
  ]);
});
