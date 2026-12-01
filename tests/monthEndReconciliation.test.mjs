import test from 'node:test';
import assert from 'node:assert/strict';
import { affectsBankCash, cashDate, cashPosition, summarizeBank } from '../src/lib/finance.ts';
import { buildCashFlow, summarizeCashMonth, cashMovementRows } from '../src/lib/cashFlow.ts';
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

test('past-month pending forecast starts from current funds and includes only open items due in that month', () => {
  const base = [{ bank_id: 'a', date: today, amount: '300.08' }];
  const pending = row('monthly', 250.11, '2028-02-29', { status: 'previsto' });
  const entries = [
    row('opening', 120.25, '2028-02-01'), pending,
    row('older', 600, '2028-01-31', { status: 'previsto' }),
    row('future', 40, '2028-03-30', { status: 'previsto' }),
    row('bill', 15.02, '2028-02-14', { status: 'previsto', kind:'despesa' }),
    row('other account', 23.99, '2028-02-14', { status:'previsto', bankId:'b' }),
    row('control card', 950, '2028-02-15', { status:'previsto', kind:'despesa', creditCardId:'control' }),
  ];
  const cards = [{id:'control', name:'Controle', include_in_balance:false}];
  const calc = rows => buildBankForecast(rows,banks,cards,'2028-02',today,base);
  const forecast = calc(entries);
  const account = forecast.accounts[0];
  assert.equal(account.closing, 120.25);
  assert.equal(account.actual, 420.33);
  assert.deepEqual(account.pending, { receive:250.11, pay:15.02, balance:655.42 });
  assert.equal(forecast.total.pending.balance,679.41);
  const received = calc(entries.map(entry => entry===pending ? {...entry,status:'realizado',paidDate:today} : entry));
  assert.equal(received.accounts[0].actual,670.44);
  assert.equal(received.accounts[0].pending.balance,account.pending.balance);
  assert.equal(received.accounts[0].closing,account.closing);
});

test('a dated bank reference changes only balances, never income, adjustments, activity or other accounts', () => {
  const entries = [
    row('start',218.44,'2028-01-15'),
    row('before',10.22,'2028-02-02', {kind:'despesa'}),
    row('after',15,'2028-02-18', {kind:'despesa'}),
  ];
  const bases = [{bank_id:'a',date:'2028-02-13',amount:'120.08'}];
  const flow = buildCashFlow(entries, ids, [], '2028-02', 2, today, bases);
  const feb = flow.months[0];
  assert.equal(feb.income,0);
  assert.equal(feb.expense,25.22);
  assert.equal(feb.adjustment,0);
  assert.equal(feb.opening,218.44);
  assert.equal(feb.closing,313.30);
  assert.equal(flow.months[1].opening,313.30);
  assert.equal(feb.days[12].movements.length,0);
  assert.deepEqual(cashMovementRows(feb).map(m=>m.balance),[208.22,313.30]);
  assert.equal(summarizeCashMonth(feb).movement,-25.22);
  const report=cashPosition(entries,'2028-02-01','2028-02-29',today,bases);
  assert.equal(report.closing,feb.closing);
  const bank=summarizeBank(entries,'a',bases,today);
  assert.equal(bank.income,218.44);
  assert.equal(bank.count,3);
  assert.equal(bank.balance,313.30);
  assert.equal(summarizeBank(entries,'b',bases,today).balance,0);
  assert.equal(cashPosition(entries,'2028-01-01','2028-01-31',today,bases).closing,218.44);
});
