export type Checks = Record<string, boolean>;
type Row = { id: string; cardChecked?: boolean; creditCardId?: string | null; balanceAdjustment?: boolean; cardPayment?: boolean };

/** Drops local marks that the loaded rows already confirm. */
export function clearConfirmed(pending: Checks, rows: Row[]): Checks {
  const confirmed = rows.filter(row => row.id in pending && (row.cardChecked === true) === pending[row.id]);
  if (!confirmed.length) return pending;
  const next = { ...pending };
  for (const row of confirmed) delete next[row.id];
  return next;
}

/** In the entries list, invoices, balance adjustments and transfers are not entries of their own. */
export const canCheck = (row: Row) => !row.creditCardId && !row.balanceAdjustment && !row.cardPayment;
