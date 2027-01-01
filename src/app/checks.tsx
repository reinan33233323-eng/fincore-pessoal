// Conferência pessoal: marca o lançamento como conferido, sem mexer em pagamento nem em saldo.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Check } from 'lucide-react';
import { saveCardPurchaseCheck } from '../lib/bridge';
import { clearConfirmed, type Checks } from '../lib/checks';

// Fica fora das telas para a marca não sumir ao trocar de aba enquanto os dados atualizam.
let pending: Checks = {};
const watchers = new Set<() => void>();
const set = (next: Checks) => { if (next === pending) return; pending = next; watchers.forEach(run => run()); };
const without = (id: string) => { const next = { ...pending }; delete next[id]; return next; };

export function useChecks(rows: any[]) {
  const saved = useSyncExternalStore(run => { watchers.add(run); return () => { watchers.delete(run); }; }, () => pending);
  const [error, setError] = useState('');
  // Quando o banco confirma (ou outro aparelho mudou), vale o banco.
  useEffect(() => { set(clearConfirmed(pending, rows)); }, [rows]);
  const isChecked = (entry: any): boolean => saved[entry.id] ?? entry.cardChecked === true;
  const check = async (id: string, value: boolean) => {
    set({ ...pending, [id]: value }); setError('');
    try { if (!(await saveCardPurchaseCheck([id], value)).length) throw new Error('Este lançamento ainda não foi salvo. Atualize a página e tente de novo.'); }
    catch (cause) { set(without(id)); setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a conferência.'); }
  };
  return { isChecked, check, error };
}

export const checkedRow = 'bg-emerald-100/80';
export function CheckButton({ name, done, onChange, label = false }: { name: string; done: boolean; onChange: (value: boolean) => void; label?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={done} aria-label={`Conferido: ${name}`} title={done ? 'Conferido. Clique para desmarcar' : 'Marcar como conferido'} onClick={() => onChange(!done)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center">
    <span className={`flex items-center justify-center gap-1.5 rounded-full font-semibold transition-colors duration-150 ${label ? 'h-8 w-8 text-xs sm:w-[104px]' : 'h-9 w-9'} ${done ? 'bg-emerald-600 text-white' : 'bg-white text-zinc-400 ring-2 ring-inset ring-zinc-300'}`}><Check size={label ? 15 : 20} strokeWidth={3}/>{label && <span className={`hidden sm:inline ${done ? '' : 'text-zinc-600'}`}>{done ? 'Conferido' : 'Conferir'}</span>}</span>
  </button>;
}

/** Quanto já foi conferido, com atalho para ver só o que falta. */
export function CheckProgress({ done, total, only, setOnly, className = '' }: { done: number; total: number; only: boolean; setOnly: (value: boolean) => void; className?: string }) {
  if (!total) return null;
  const all = done === total;
  return <div className={`flex items-center gap-3 rounded-2xl bg-white p-3 pl-4 ring-1 ring-zinc-200/70 ${className}`}>
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{all ? 'Tudo conferido' : `${done} de ${total} conferidos`}</p>
      <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200"><div className="h-full origin-left rounded-full bg-emerald-600 transition-transform duration-300" style={{ transform: `scaleX(${done / total})` }}/></div></div>
    {(!all || only) && <button type="button" aria-pressed={only} onClick={() => setOnly(!only)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${only ? 'bg-[#191918] text-white' : 'bg-zinc-100 text-zinc-700'}`}>{only ? 'Ver todos' : total - done === 1 ? 'Falta 1' : `Faltam ${total - done}`}</button>}
  </div>;
}
