import { changedSeriesFields, seriesDueDate } from './seriesDates.ts';
import { shiftWeeklyDate } from './recurrence.ts';
import { seriesTargets, type SeriesScope } from './seriesScope.ts';

type EditableEntry = {
  id: string;
  seriesId?: string | null;
  date: string;
  recurrence: string;
  installment?: string;
  status: string;
  paidDate?: string | null;
  juros?: number;
  discount?: number;
};

/** Only the open form's occurrence can change its settlement, even in a series edit. */
export function entryEdits<T extends EditableEntry>(
  entries: T[], selected: T, form: Partial<T> & { date: string }, scope: SeriesScope,
) {
  const targets = seriesTargets(entries, selected, scope);
  if (!targets.some(target => target.id === selected.id)) {
    throw new Error('Este lançamento mudou. Atualize a página e abra a edição novamente.');
  }
  const selectedChanges = changedSeriesFields<T>(selected, form, ['id', 'seriesId', 'installment', 'date']);
  const { status, paidDate, juros, discount, ...shared } = selectedChanges;
  return targets.map(target => {
    const isSelected = target.id === selected.id;
    const before = isSelected ? selected : target;
    const date = isSelected ? form.date : target.recurrence === 'semanal'
      ? shiftWeeklyDate(target.date, selected.date, form.date)
      : seriesDueDate(targets, selected, target, form.date);
    return { before, after: { ...before, ...(isSelected ? selectedChanges : shared), date } };
  });
}
