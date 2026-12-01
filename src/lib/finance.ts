import { addMonthsClamped } from './seriesDates.ts';

export type FinancialEntry = {
  invoiceAdjustment?: boolean;
  kind: 'receita' | 'despesa';
  status: 'previsto' | 'realizado';
  amount: number;
  date: string;
  bankId?: string | null;
  creditCardId?: string | null;
  cardPurchaseDate?: string | null;
  cardInstallmentOffset?: number | null;
  installment?: string | null;
  paidDate?: string | null;
  juros?: number;
  discount?: number;
};

export const entryValue = (entry: FinancialEntry) =>
  entry.amount + (entry.kind === 'despesa' && entry.status === 'realizado'
    ? (entry.juros || 0) - (entry.discount || 0) : 0);

export function summarizeFinancialEntries(entries: FinancialEntry[]) {
  let income = 0, expense = 0, pay = 0, receive = 0;
  for (const entry of entries) {
    const cents = Math.round(entryValue(entry) * 100);
    if (entry.kind === 'receita') {
      if (entry.status === 'realizado') income += cents;
      else receive += cents;
    } else {
      if (entry.status === 'realizado') expense += cents;
      else pay += cents;
    }
  }
  return { income: income / 100, expense: expense / 100, pay: pay / 100,
    receive: receive / 100, totalIncome: (income + receive) / 100,
    totalExpense: (expense + pay) / 100, balance: (income - expense) / 100,
    projectedBalance: (income + receive - expense - pay) / 100, count: entries.length };
}

export type BankReference = { bank_id: string; date: string; amount: number | string };

export function referenceCents(references: BankReference[], through: string) {
  return references.reduce((sum, row) => row.date <= through ? sum + Math.round(Number(row.amount) * 100) : sum, 0);
}

export function summarizeBank(entries: FinancialEntry[], bankId: string | null, references: BankReference[] = [], through = localDateKey(new Date())) {
  const totals = summarizeFinancialEntries(entries.filter(entry => (entry.bankId || null) === bankId));
  const base = referenceCents(references.filter(row => row.bank_id === bankId), through);
  return { ...totals, balance: (Math.round(totals.balance * 100) + base) / 100,
    projectedBalance: (Math.round(totals.projectedBalance * 100) + base) / 100 };
}

export function pendingPeriodBalance(entries: FinancialEntry[], actual: number, from: string, to: string) {
  const { receive, pay } = summarizeFinancialEntries(entries.filter(entry =>
    entry.status === 'previsto' && entry.date >= from && entry.date <= to));
  return { receive, pay, balance: (Math.round(actual * 100) + Math.round(receive * 100) - Math.round(pay * 100)) / 100 };
}

export const localDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const localMonthKey = (date: Date) => localDateKey(date).slice(0, 7);

// Cash follows settlement dates; pending amounts remain on their due dates.
export const cashDate = (entry: FinancialEntry) => entry.status === 'realizado' && entry.paidDate ? entry.paidDate : entry.date;
export function forecastDate(entry: FinancialEntry, today: string) {
  const date = cashDate(entry);
  return entry.status === 'previsto' && date < today ? today : date;
}

export function affectsBankCash(entry: FinancialEntry, bankIds: Set<string>) {
  return entry.status === 'previsto' || bankIds.has(entry.bankId || '');
}

export function cashPosition(entries: FinancialEntry[], from: string, to: string, today: string, references: BankReference[] = []) {
  let opening = references.filter(row => row.date < from).reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0);
  let closing = referenceCents(references, to), projectedClosing = closing;
  for (const entry of entries) {
    const date = forecastDate(entry, today);
    if (date > to) continue;
    const signed = Math.round(entryValue(entry) * 100) * (entry.kind === 'receita' ? 1 : -1);
    projectedClosing += signed;
    if (entry.status === 'realizado') {
      closing += signed;
      if (date < from) opening += signed;
    }
  }
  return { opening: opening / 100, closing: closing / 100, projectedClosing: projectedClosing / 100 };
}

// Each installment belongs to its month from the purchase date. The invoice
// closing and payment dates never shift this monthly spending allocation.
export function reportingDate(entry: FinancialEntry): string {
  if (!entry.creditCardId || !entry.cardPurchaseDate) return cashDate(entry);
  const storedOffset = entry.cardInstallmentOffset;
  const label = /^(\d+)\/\d+$/.exec(entry.installment || '');
  const offset = storedOffset != null && Number.isInteger(storedOffset) && storedOffset >= 0
    ? storedOffset : label ? Math.max(0, Number(label[1]) - 1) : 0;
  return addMonthsClamped(entry.cardPurchaseDate, offset);
}

export function reportingPeriod<T extends FinancialEntry>(entries: T[], from: string, to: string): T[] {
  return entries.filter(entry => !entry.invoiceAdjustment && reportingDate(entry) >= from && reportingDate(entry) <= to);
}
