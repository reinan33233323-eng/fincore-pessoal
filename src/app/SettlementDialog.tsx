import { useState } from 'react';
import { cashDate, entryValue, type FinancialEntry } from '../lib/finance';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './components/ui/dialog';
import { fmt } from './shared';

type Props = {
  entry: FinancialEntry & { description: string };
  banks: { id: string; name: string }[];
  today: string;
  close: () => void;
  save: (date: string | null, bankId: string | null) => Promise<void>;
};

export default function SettlementDialog({ entry, banks, today, close, save }: Props) {
  const received = entry.kind === 'receita';
  const settled = entry.status === 'realizado';
  const action = received ? 'recebimento' : 'pagamento';
  const [date, setDate] = useState(settled ? cashDate(entry) : today);
  const [bankId, setBankId] = useState(entry.bankId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dueLabel = entry.date.split('-').reverse().join('/');
  const originalBank = entry.bankId || null;

  async function submit(value: string | null) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await save(value, value ? bankId || null : originalBank);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a baixa.');
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent className="rounded-2xl bg-white">
      <DialogTitle>{settled ? 'Editar' : 'Registrar'} {action}</DialogTitle>
      <DialogDescription>{entry.description} · {fmt(entryValue({ ...entry, status: 'realizado' }))} · Vencimento em {dueLabel}</DialogDescription>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); void submit(date); }}>
        <label className="text-sm font-medium">Data do {action}
          <input required type="date" max={today} value={date} onChange={event => setDate(event.target.value)}
            className="mt-1.5 block w-full rounded-xl border bg-zinc-50 p-3 text-sm" />
        </label>
        {entry.date !== date && entry.date <= today &&
          <button type="button" onClick={() => setDate(entry.date)} className="justify-self-start text-sm underline">Usar o vencimento ({dueLabel})</button>}
        <label className="text-sm font-medium">Conta do {action}
          <select value={bankId} onChange={event => setBankId(event.target.value)} className="mt-1.5 block w-full rounded-xl border bg-zinc-50 p-3 text-sm">
            <option value="">Sem conta definida</option>
            {banks.map(bank => <option key={bank.id} value={bank.id}>{bank.name}</option>)}
          </select>
        </label>
        <p className="text-sm text-zinc-600" aria-live="polite">{bankId
          ? 'O saldo da conta será atualizado na data escolhida.'
          : 'Selecione uma conta para incluir esta baixa no saldo bancário.'}</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {settled && <button type="button" disabled={busy} onClick={() => void submit(null)} className="mr-auto text-sm text-red-700">Reverter baixa</button>}
          <button type="button" disabled={busy} onClick={close} className="rounded-full px-3 py-2 text-sm">Cancelar</button>
          <button disabled={busy || !date || date > today} className="rounded-full bg-black px-4 py-2 text-sm text-white disabled:opacity-50">
            {busy ? 'Salvando…' : settled ? 'Salvar alteração' : 'Confirmar ' + action}
          </button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
