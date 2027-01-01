import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownUp, Check, CreditCard, MoreHorizontal, Pencil, Plus, Search, Trash2, Undo2, X } from 'lucide-react';
import BankLogo, { bankBrand } from '../BankLogo';
import { FIXED_TAGS, matchesTags, tagTotal } from '../../lib/entryTags';
import { entryValue } from '../../lib/finance';
import { CheckButton, CheckProgress, checkedRow } from '../checks';
import { CatIcon, Dots, MonthPill, Rolling, Sheet, SwipeRow, TagBar, haptic, useValues } from './ui';
import { Stage, TopBar, type Shell } from './shell';

const br = (date?: string) => date ? date.split('-').reverse().join('/') : 'Não informada';
export default function MobileInvoice({ p, shell, isChecked, check, checkError }: { p: any; shell: Shell; isChecked: (entry: any) => boolean; check: (id: string, value: boolean) => Promise<void>; checkError: string }) {
  const { money } = useValues();
  const [tags, setTags] = useState<string[]>([]), [up, setUp] = useState(false), [searching, setSearching] = useState(false), [detailId, setDetailId] = useState<string | null>(null), [menu, setMenu] = useState(false), [missing, setMissing] = useState(false);
  const deck = useRef<HTMLDivElement>(null), wait = useRef(0);
  const index = Math.max(0, p.cards.findIndex((card: any) => card.id === p.cardId));
  useEffect(() => { const box = deck.current, item = box?.children[index] as HTMLElement | undefined; if (box && item) box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.clientWidth) / 2 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(wait.current), []);
  const settleDeck = () => { window.clearTimeout(wait.current); wait.current = window.setTimeout(() => {
    const box = deck.current; if (!box) return;
    const middle = box.scrollLeft + box.clientWidth / 2;
    const near = [...box.children].reduce((best, item, at) => { const gap = Math.abs((item as HTMLElement).offsetLeft + (item as HTMLElement).clientWidth / 2 - middle); return gap < best.gap ? { at, gap } : best; }, { at: 0, gap: Infinity }).at;
    if (p.cards[near] && p.cards[near].id !== p.cardId) { haptic(); p.selectCard(p.cards[near].id); }
  }, 140); };
  const list = useMemo(() => p.rows.filter((entry: any) => matchesTags(entry, tags) && (!missing || !isChecked(entry))).sort((a: any, b: any) => (up ? 1 : -1) * (a.cardPurchaseDate || a.date).localeCompare(b.cardPurchaseDate || b.date)), [p.rows, tags, up, missing, isChecked]);
  const chips = useMemo(() => [...FIXED_TAGS.filter(tag => tag !== 'Reinan e Gisele').reverse(), 'Reinan e Gisele', ''].map(tag => ({ tag, value: tagTotal(p.rows.filter((e: any) => matchesTags(e, [tag]))).expense })), [p.rows]);
  const total = tagTotal(list);
  const groups = useMemo(() => { const map = new Map<string, any[]>(); for (const e of p.invoice) map.set(e.category, [...(map.get(e.category) || []), e]); return [...map].map(([name, rows]) => ({ name, rows, value: tagTotal(rows).expense })).sort((a, b) => b.value - a.value); }, [p.invoice]);
  const detail = p.invoice.find((entry: any) => entry.id === detailId);
  const share = p.total ? Math.min(100, p.paid / p.total * 100) : 0;
  const month = new Date(`${p.month}-01T12:00:00`);
  const moveMonth = (offset: number) => p.selectMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1).toLocaleDateString('en-CA').slice(0, 7));
  const actions: [string, () => void][] = [['Ver na lista de lançamentos', p.entries], ...(p.adjustInvoice ? [['Ajustar saldo da fatura', p.adjustInvoice] as [string, () => void]] : []), ['Editar cartão', p.editCard], ['Cadastrar outro cartão', p.addCard], ['Categorias', p.plans]];
  return <Stage top={<>
    <TopBar title="Cartões" shell={shell}/>
    <div ref={deck} onScroll={settleDeck} role="group" aria-label="Seus cartões" className="mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[9vw] pb-1 [scrollbar-width:none]">
      {p.cards.map((card: any) => { const on = card.id === p.cardId, brand = bankBrand(card.name); return <motion.article key={card.id} animate={{ scale: on ? 1 : 0.93, opacity: on ? 1 : 0.55 }} transition={{ duration: 0.25 }} className="relative flex aspect-[1.62] w-[82vw] max-w-[400px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[1.6rem] p-5" style={{ background: `linear-gradient(145deg, ${brand?.bg || '#3f3f46'}, color-mix(in oklab, ${brand?.bg || '#3f3f46'} 42%, #000))`, color: '#fff' }}>
        <div className="flex items-center justify-between"><span className="flex items-center gap-2.5 text-lg font-semibold"><BankLogo name={card.name} className="h-9 w-9 rounded-xl text-base ring-1 ring-white/30"/>{card.name}</span>{on && <button type="button" aria-label="Opções do cartão" onClick={() => setMenu(true)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15"><MoreHorizontal size={20}/></button>}</div>
        {on ? <div><p className="text-sm text-white/80">{p.pending > 0 || !p.total ? 'Falta pagar' : 'Fatura paga'}</p><p className="mt-0.5 text-[2.2rem] font-semibold leading-none tracking-[-0.05em]"><Rolling value={p.pending > 0 ? p.pending : p.total}/></p><p className="mt-3 text-[13px] text-white/80">{p.controlOnly ? 'Só controle, fora do seu saldo' : `Fecha ${br(p.cycle.closing).slice(0, 5)}, vence ${br(p.cycle.due).slice(0, 5)}`}</p></div> : <p className="text-sm text-white/80">Arraste para ver</p>}
      </motion.article>; })}
    </div>
    <div className="px-4 pt-5"><MonthPill value={month} move={moveMonth}/></div>
    {p.paid > 0 && <div className="px-5 pt-4"><div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/15"><motion.div className="h-full rounded-full bg-emerald-400" animate={{ width: `${share}%` }}/></div><p className="mt-2 flex justify-between text-[13px] text-white/65"><span>Pago {money(p.paid)}</span><span>Total {money(p.total)}</span></p></div>}
    <div className="grid grid-cols-2 gap-2.5 px-4 pt-4"><button type="button" disabled={p.busy} onClick={p.add} className="flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-white/[0.12] font-semibold"><Plus size={19}/>Compra</button><button type="button" disabled={p.busy || !p.canSettle} onClick={p.pay} className="h-[52px] rounded-2xl bg-white font-semibold text-[#121214] disabled:opacity-35">Pagar fatura</button></div>
  </>}>
    <div className="sticky top-0 z-10 rounded-t-[2rem] bg-[#f4f4f5]/95 pb-3 pt-4 backdrop-blur-md">
      <TagBar items={chips} selected={tags} onChange={setTags}/>
      <div className="mt-3 flex items-center gap-2 px-4"><span className="min-w-0 flex-1 pl-1"><b className="block text-xl font-semibold tracking-[-0.04em]">{money(total.expense)}</b><span className="text-[13px] text-zinc-500">{list.length} {list.length === 1 ? 'compra' : 'compras'}{p.category !== 'Todas' ? ` em ${p.category}` : ''}</span></span>
        {p.category !== 'Todas' && <button type="button" aria-label="Tirar filtro de categoria" onClick={() => p.setCategory('Todas')} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#121214] text-white"><X size={18}/></button>}
        <button type="button" aria-label="Inverter ordem das compras" onClick={() => { haptic(); setUp(!up); }} className="flex h-11 w-11 items-center justify-center rounded-full bg-white ring-1 ring-zinc-200"><ArrowDownUp size={17}/></button>
        <button type="button" aria-label="Buscar compra" aria-expanded={searching} onClick={() => { if (searching) p.setSearch(''); setSearching(!searching); }} className="flex h-11 w-11 items-center justify-center rounded-full bg-white ring-1 ring-zinc-200">{searching ? <X size={18}/> : <Search size={18}/>}</button></div>
      {searching && <div className="px-4 pt-3"><input autoFocus type="search" aria-label="Buscar compra ou tag" placeholder="Compra, categoria ou tag" value={p.search} onChange={event => p.setSearch(event.target.value)} className="h-12 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base"/></div>}
    </div>
    {checkError && <p role="alert" className="mx-4 mb-3 rounded-2xl bg-red-50 p-3.5 text-sm text-red-700">{checkError}</p>}
    {groups.length > 1 && <div className="flex gap-2 overflow-x-auto px-4 pb-4 [scrollbar-width:none]" role="group" aria-label="Categorias da fatura">{groups.map(group => { const on = p.category === group.name; return <button key={group.name} type="button" aria-pressed={on} onClick={() => { haptic(); p.setCategory(on ? 'Todas' : group.name); }} className={`flex w-[132px] shrink-0 flex-col gap-2.5 rounded-3xl p-3.5 text-left ${on ? 'bg-[#121214] text-white' : 'bg-white'}`}><CatIcon entry={group.rows[0]} categories={p.categories} size={36}/><span className="min-w-0"><span className={`block truncate text-[13px] ${on ? 'text-white/70' : 'text-zinc-500'}`}>{group.name}</span><b className="block text-[15px] font-semibold tracking-[-0.03em]">{money(group.value)}</b></span></button>; })}</div>}
    <div className="px-4">
      <CheckProgress className="mb-3" done={p.invoice.filter(isChecked).length} total={p.invoice.length} only={missing} setOnly={value => { haptic(); setMissing(value); }}/>
      {!list.length ? <div className="rounded-3xl bg-white p-8 text-center"><CreditCard className="mx-auto text-zinc-400"/><b className="mt-3 block font-semibold">Nenhuma compra aqui</b><p className="mt-1 text-zinc-500">Mude os filtros ou registre uma compra.</p></div>
        : <div className="overflow-hidden rounded-3xl bg-white p-1">{list.map((entry: any) => { const done = isChecked(entry), open = entry.status === 'previsto'; return <SwipeRow key={entry.id} label={`${entry.description}, ${money(entryValue(entry))}`} onTap={() => setDetailId(entry.id)} tint={done ? checkedRow : ''} side={<CheckButton name={entry.description} done={done} onChange={value => { haptic(12); void check(entry.id, value); }}/>}
          main={{ label: done ? 'Desmarcar' : 'Conferir', Icon: done ? Undo2 : Check, run: () => void check(entry.id, !done), tone: done ? 'bg-zinc-500' : 'bg-emerald-500' }}
          more={open ? [{ label: 'Editar', Icon: Pencil, run: () => p.edit(entry), tone: 'bg-zinc-700' }, { label: 'Excluir', Icon: Trash2, run: () => p.remove(entry), tone: 'bg-red-500' }] : []}>
          <span className="flex items-center gap-3 p-2.5"><CatIcon entry={entry} categories={p.categories}/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-medium">{entry.description}</b><span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-zinc-500"><span className="shrink-0">{br(entry.cardPurchaseDate || entry.date).slice(0, 5)}{entry.installment ? ` · ${entry.installment}` : ''}</span><Dots tags={entry.tags}/></span></span><b className="shrink-0 text-[15px] font-semibold">{money(entryValue(entry)).replace('R$', '').trim()}</b></span>
        </SwipeRow>; })}</div>}
      {list.length > 0 && <p className="px-2 py-4 text-center text-[13px] text-zinc-500">Toque no círculo para conferir. Arraste para a esquerda para editar ou excluir.<br/>Próxima fatura: {money(p.nextTotal)}</p>}
      {!!(p.partials.length || p.adjustments?.length) && <div className="rounded-3xl bg-white p-4"><b className="text-[15px] font-semibold">Pagamentos e ajustes</b>{p.partials.map((row: any) => <div key={row.id} className="flex items-center gap-3 py-2 text-[15px]"><span className="flex-1">Pagamento parcial, {br(row.paid_date)}</span><b className="font-semibold text-emerald-600">{money(Number(row.amount))}</b>{!row.settled_date && <button type="button" aria-label="Excluir pagamento parcial" onClick={() => p.removePartial(row)} className="flex h-11 w-11 items-center justify-center rounded-full text-red-600"><Trash2 size={17}/></button>}</div>)}{p.adjustments?.map((row: any) => <div key={row.id} className="flex gap-3 py-2 text-[15px]"><span className="flex-1">{row.description}</span><b className="font-semibold">{money(row.amount)}</b></div>)}</div>}
    </div>
    <Sheet open={!!detail} onClose={() => setDetailId(null)} title={detail?.description || ''} subtitle={detail && <span className="flex flex-wrap items-center gap-2"><Dots tags={detail.tags}/>{detail.category}</span>}>
      {detail && <>
        <p className="text-4xl font-semibold tracking-[-0.05em]">{money(entryValue(detail))}</p>
        <dl className="mt-5 divide-y divide-zinc-100 rounded-2xl bg-zinc-50 px-4 text-[15px]">{([['Compra', br(detail.cardPurchaseDate)], ['Vencimento', br(detail.date)], ['Situação', detail.status === 'realizado' ? 'Paga' : 'Em aberto'], ['Parcela', detail.installment], ['Repete', detail.recurrence === 'mensal' ? 'Todo mês' : null], ['Fornecedor', detail.beneficiary], ['Centro', detail.unit]] as [string, any][]).filter(([, value]) => value).map(([name, value]) => <div key={name} className="flex justify-between gap-4 py-3"><dt className="text-zinc-500">{name}</dt><dd className="text-right font-medium">{value}</dd></div>)}</dl>
        {detail.notes && <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-zinc-50 p-4 text-[15px]">{detail.notes}</p>}
        {detail.attachments?.map((path: string, at: number) => <button key={path} type="button" onClick={() => p.attachment(path)} className="mr-2 mt-3 h-11 rounded-full bg-zinc-100 px-4 text-sm font-semibold">Anexo {at + 1}</button>)}
        <button type="button" onClick={() => void check(detail.id, !isChecked(detail))} className={`mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl font-semibold ${isChecked(detail) ? 'bg-emerald-50 text-emerald-800' : 'bg-[#121214] text-white'}`}><Check size={19}/>{isChecked(detail) ? 'Conferida' : 'Marcar como conferida'}</button>
        {detail.status === 'previsto' && <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => { setDetailId(null); p.edit(detail); }} className="h-12 rounded-2xl bg-zinc-100 font-semibold">Editar</button><button type="button" onClick={() => { setDetailId(null); p.remove(detail); }} className="h-12 rounded-2xl bg-red-50 font-semibold text-red-700">Excluir</button></div>}
      </>}
    </Sheet>
    <Sheet open={menu} onClose={() => setMenu(false)} title={p.cards[index]?.name || 'Cartão'}><div className="grid gap-2">{actions.map(([name, run]) => <button key={name} type="button" onClick={() => { setMenu(false); run(); }} className="h-14 rounded-2xl bg-zinc-50 px-4 text-left font-semibold">{name}</button>)}</div></Sheet>
  </Stage>;
}
