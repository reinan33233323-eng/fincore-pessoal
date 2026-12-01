import { cardForecastBankEntries } from './cardForecastBank.ts';
import { balanceCardEntries } from './cardBalance.ts';
import { buildCashFlow } from './cashFlow.ts';
import { pendingPeriodBalance, type BankReference } from './finance.ts';

type Source = Parameters<typeof buildCashFlow>[0][number];
type Card = Parameters<typeof buildCashFlow>[2][number];

export function buildBankForecast(entries: Source[], banks: {id:string;name:string}[], cards: Card[], month: string, today: string, references: BankReference[] = []) {
 const rows = balanceCardEntries(cardForecastBankEntries(entries, banks, cards), cards);
 const bankIds = banks.map(bank => bank.id);
 const known = new Set(bankIds);
 function summarize(id: string | null, name: string, items: Source[], bases: BankReference[]) {
  const flow = buildCashFlow(items, bankIds, cards, month, 1, today, bases);
  const m = flow.months[0];
  const pending = pendingPeriodBalance(items, flow.actual, m.days[0].date, m.days.at(-1)!.date);
  return { id, name, actual: flow.actual, opening: m.opening, closing: m.closing,
   income: Math.round((m.income + m.pendingIncome)*100)/100,
   expense: Math.round((m.expense + m.pendingExpense)*100)/100, adjustment: m.adjustment,
   referenceChange: m.referenceChange, pending,
   hasActivity: m.opening !== 0 || pending.receive !== 0 || pending.pay !== 0 || m.days.some(day => day.movements.length > 0) };
 }
 const accounts = banks.map(bank => summarize(bank.id, bank.name,
  rows.filter(entry => entry.bankId === bank.id), references.filter(ref => ref.bank_id === bank.id)));
 const unassigned = summarize(null, 'Sem conta definida', rows.filter(entry => !known.has(entry.bankId || '')), []);
 const total = summarize('total', 'Total geral', rows, references);
 return { month, today, accounts, unassigned: unassigned.hasActivity ? unassigned : null, total };
}
export type BankForecast = ReturnType<typeof buildBankForecast>;
