import { useState, type FormEvent } from 'react';
import { adjustmentEntry, type BalanceAdjustment } from '../lib/credit';
import CategoryPicker from './CategoryPicker';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './components/ui/dialog';
import { fmt } from './shared';

type Props = {
  adjustment: BalanceAdjustment;
  bankName: string;
  startDeleting: boolean;
  remove: () => Promise<void>;
  categories: { id: string; name: string; unit: string; kind: string }[];
  close: () => void;
  save: (name: string, categoryId: string | null) => Promise<void>;
};

export default function AdjustmentEditor({ adjustment, bankName, startDeleting, categories, close, save, remove }: Props) {
  const entry = adjustmentEntry(adjustment);
  const options = [
    { id: '', name: 'Ajuste de saldo' },
    ...categories.filter(category => category.kind === entry.kind).map(category => ({
      id: category.id, name: `${category.name} · ${category.unit}`,
    })),
  ];
  const [name, setName] = useState(entry.description);
  const [category, setCategory] = useState(() => options.find(option => option.id === adjustment.category_id)?.name ?? options[0].name);
  const [deleting, setDeleting] = useState(startDeleting);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    const selected = options.find(option => option.name === category);
    if (busy || !selected || !name.trim()) return;
    setBusy(true);
    setError('');
    try {
      await save(name.trim(), selected.id || null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o ajuste.');
      setBusy(false);
    }
  }
  async function confirmRemoval() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await remove();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível excluir o ajuste.');
      setBusy(false);
    }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent className="rounded-2xl bg-white">
      <DialogTitle>{deleting ? 'Excluir ajuste de saldo?' : 'Editar ajuste de saldo'}</DialogTitle>
      <DialogDescription>{bankName} · {adjustment.date.split('-').reverse().join('/')} · {fmt(Number(adjustment.amount))}</DialogDescription>
      {deleting ? <>
        <p className="text-sm">Ao excluir este ajuste, o saldo da conta {adjustment.amount < 0 ? 'aumenta' : 'diminui'} em {fmt(Math.abs(adjustment.amount))} a partir dessa data.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" autoFocus disabled={busy} onClick={close} className="rounded-full px-4 py-2 text-sm">Cancelar</button>
          <button type="button" disabled={busy} onClick={confirmRemoval} className="rounded-full bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? 'Excluindo…' : 'Excluir ajuste'}</button>
        </div>
      </> : <form className="grid gap-4" onSubmit={submit}>
        <label className="text-sm font-medium">Nome do ajuste
          <input className="mt-1.5 block w-full rounded-xl border bg-zinc-50 p-3 text-sm" required maxLength={160} value={name} onChange={event => setName(event.target.value)} />
        </label>
        <label className="text-sm font-medium">Categoria
          <CategoryPicker value={category} options={options} onChange={setCategory} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => { setError(''); setDeleting(true); }} className="mr-auto rounded-full px-3 py-2 text-sm text-red-700 hover:bg-red-50">Excluir ajuste</button>
          <button type="button" disabled={busy} onClick={close} className="rounded-full px-4 py-2 text-sm">Cancelar</button>
          <button disabled={busy || !name.trim() || !category} className="rounded-full bg-black px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? 'Salvando…' : 'Salvar ajuste'}</button>
        </div>
      </form>}
    </DialogContent>
  </Dialog>;
}
