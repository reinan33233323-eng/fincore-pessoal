import { FIXED_TAGS, tagKey, tagTotal, type TagTotal } from './entryTags.ts';
import { cashDate, type FinancialEntry } from './finance.ts';

type Row = FinancialEntry & { tags?: string[]; creditCardId?: string | null; invoiceMonth?: string | null; cardPayment?: boolean; invoiceAdjustment?: boolean; balanceAdjustment?: boolean };
export type TagMonth = TagTotal & { tag: string; rows: any[] };

/** Expenses of one month by owner: bank entries by date, card purchases by invoice. Control-only cards stay out. */
export function tagMonth(entries: Row[], cards: { id: string; include_in_balance?: boolean }[], month: string): TagMonth[] {
  const own = new Set(cards.filter(card => card.include_in_balance !== false).map(card => card.id));
  const rows = entries.filter(entry => entry.kind === 'despesa' && !entry.cardPayment && !entry.invoiceAdjustment && !entry.balanceAdjustment
    && (entry.creditCardId ? own.has(entry.creditCardId) && entry.invoiceMonth === month : cashDate(entry).startsWith(month)));
  const group = (tag: string, list: Row[]) => ({ tag, rows: list, ...tagTotal(list) });
  return [
    ...['Reinan', 'Gisele', 'Reinan e Gisele'].filter(tag => FIXED_TAGS.includes(tag))
      .map(tag => group(tag, rows.filter(entry => entry.tags?.some(name => tagKey(name) === tagKey(tag))))),
    group('', rows.filter(entry => !entry.tags?.length)),
  ];
}
