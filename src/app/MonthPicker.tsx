import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftMonthKey, yearOptions } from '../lib/monthKey';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const arrow = 'rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-[#191918]';
const list = 'cursor-pointer appearance-none rounded-full bg-transparent px-1.5 py-1 text-center text-sm font-medium text-[#191918] hover:bg-zinc-100';

/** Mês e ano por listas e setas: nunca passa por uma data incompleta. */
export default function MonthPicker({ label, value, onChange }: { label: string; value: string; onChange: (month: string) => void }) {
  const [year, month] = value.split('-');
  return (
    <div role="group" aria-label={label} className="mt-1 flex items-center rounded-full border bg-white px-1 py-[3px] font-normal shadow-sm">
      <button type="button" aria-label="Mês anterior" onClick={() => onChange(shiftMonthKey(value, -1))} className={arrow}><ChevronLeft size={16} /></button>
      <select aria-label={`${label}: mês`} value={month} onChange={event => onChange(`${year}-${event.target.value}`)} className={list}>
        {MONTHS.map((name, index) => <option key={name} value={String(index + 1).padStart(2, '0')}>{name}</option>)}
      </select>
      <select aria-label={`${label}: ano`} value={year} onChange={event => onChange(`${event.target.value}-${month}`)} className={list}>
        {yearOptions(value, new Date().getFullYear()).map(option => <option key={option} value={option}>{option}</option>)}
      </select>
      <button type="button" aria-label="Próximo mês" onClick={() => onChange(shiftMonthKey(value, 1))} className={arrow}><ChevronRight size={16} /></button>
    </div>
  );
}
