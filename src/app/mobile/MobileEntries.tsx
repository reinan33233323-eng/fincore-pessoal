import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownUp, Check, Paperclip, Pencil, RotateCcw, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import BankLogo from '../BankLogo';
import { FIXED_TAGS, matchesTags, tagTotal } from '../../lib/entryTags';
import { cashDate, entryValue } from '../../lib/finance';
import { canCheck } from '../../lib/checks';
import { CheckButton, CheckProgress, checkedRow, useChecks } from '../checks';
import { signedAttachmentUrl } from '../../lib/bridge';
import { CatIcon, Dots, MonthPill, Rolling, Sheet, SwipeRow, TagBar, dayName, haptic, useValues } from './ui';
import { Stage, TopBar, type Shell } from './shell';

const field = 'mt-1.5 block h-12 w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 text-base font-normal';
const special = (entry: any) => entry.creditCardId || entry.balanceAdjustment || entry.cardPayment;

export default function MobileEntries({ p, shell, today }: { p: any; shell: Shell; today: string }) {
  const { money, short } = useValues();
  const [tags, setTags] = useState<string[]>([]), [bank, setBank] = useState('all'), [category, setCategory] = useState('all'), [up, setUp] = useState(false);
  const [searching, setSearching] = useState(!!p.search), [filters, setFilters] = useState(false), [detail, setDetail] = useState<any>(null), [error, setError] = useState(''), [missing, setMissing] = useState(false);
  const { isChecked, check, error: checkError } = useChecks(p.entries);
  const base = useMemo(() => p.entries.filter((e: any) => (bank === 'all' || (bank === 'unassigned' ? !e.bankId : e.bankId === bank)) && (category === 'all' || e.category === category)), [p.entries, bank, category]);
  const list = useMemo(() => base.filter((e: any) => matchesTags(e, tags) && (!missing || (canCheck(e) && !isChecked(e)))).sort((a: any, b: any) => (up ? 1 : -1) * cashDate(a).localeCompare(cashDate(b))), [base, tags, up, missing, isChecked]);
  const checkable = base.filter((e: any) => canCheck(e) && matchesTags(e, tags));
  const total = tagTotal(list);
  const chips = useMemo(() => [...FIXED_TAGS.filter(tag => tag !== 'Reinan e Gisele').reverse(), 'Reinan e Gisele', ''].map(tag => ({ tag, value: tagTotal(base.filter((e: any) => matchesTags(e, [tag]))).expense })), [base]);
  const groups = useMemo(() => { const map = new Map<string, any[]>(); for (const entry of list) map.set(cashDate(entry), [...(map.get(cashDate(entry)) || []), entry]); return [...map]; }, [list]);
  const bankName = (entry: any) => entry.creditCardId ? 'Fatura do cartão' : p.banks.find((b: any) => b.id === entry.bankId)?.name || 'Sem conta';
  const act = async (run: () => any) => { setError(''); try { await run(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.'); } };
  const remove = (entry: any) => { setDetail(null); if (special(entry) || entry.seriesId || window.confirm(`Excluir o lançamento “${entry.description}”?`)) void act(() => p.remove(entry)); };
  const settle = (entry: any) => { setDetail(null); void act(() => p.settle(entry)); };
  const edit = (entry: any) => { setDetail(null); p.edit(entry); };
  const extra = Number(bank !== 'all') + Number(category !== 'all') + Number(p.unit !== 'Todos') + Number(p.contact !== 'todos') + Number(p.periodMode !== 'mes');
  const clear = () => { setMissing(false); setTags([]); setBank('all'); setCategory('all'); p.setSearch(''); p.setEntryFilter('todos'); p.setUnit('Todos'); p.setContact('todos'); p.setPeriodMode('mes'); p.setOverdueKind('todos'); setSearching(false); };
  const kinds = [['todos', 'Tudo'], ['pagar', 'A pagar'], ['pagas', 'Pagas'], ...(p.isMaster ? [['receber', 'A receber'], ['recebidas', 'Recebidas']] : []), ['atrasadas', 'Atrasadas']];
  const onlyIncome = ['receber', 'recebidas'].includes(p.entryFilter);
  const settleText = (entry: any) => entry.creditCardId ? 'Ver fatura' : entry.balanceAdjustment ? 'Editar ajuste' : entry.status === 'realizado' ? 'Editar baixa' : entry.kind === 'receita' ? 'Receber' : 'Dar baixa';
  return <Stage top={<>
    <TopBar title="Lançamentos" shell={shell}/>
    <div className="px-4 pt-5"><MonthPill value={p.month} move={offset => { p.move(offset); p.setPeriodMode('mes'); }}/></div>
    <div className="flex items-end justify-between gap-4 px-5 pt-5">
      <div><p className="text-sm text-white/60">{onlyIncome ? 'Entradas' : tags.length ? `Gastos de ${tags.map(tag => tag || 'sem tag').join(' + ')}` : 'Saídas'}</p><p className="mt-1 text-[2.5rem] font-semibold leading-none tracking-[-0.055em]"><Rolling value={onlyIncome ? total.income : total.expense}/></p></div>
      {!onlyIncome && total.income > 0 && <div className="pb-0.5 text-right"><p className="text-sm text-white/60">Entradas</p><p className="text-lg font-semibold text-emerald-300">{money(total.income)}</p></div>}
    </div>
    {!onlyIncome && total.expense > 0 && <div className="px-5 pt-4"><div aria-hidden className="h-2 overflow-hidden rounded-full bg-white/15"><motion.div className="h-full rounded-full bg-emerald-400" animate={{ width: `${total.paid / total.expense * 100}%` }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}/></div><p className="mt-2 flex justify-between text-[13px] text-white/65"><span>Pago {money(total.paid)}</span><span>Falta {money(total.open)}</span></p></div>}
  </>}>
    <div className="sticky top-0 z-10 rounded-t-[2rem] bg-[#f4f4f5]/95 pb-3 pt-4 backdrop-blur-md">
      <div className="mb-3 flex gap-2 px-4">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="Situação">{kinds.map(([id, name]) => <button key={id} type="button" aria-pressed={p.entryFilter === id} onClick={() => { haptic(); p.setEntryFilter(id); p.setOverdueKind('todos'); }} className={`h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${p.entryFilter === id ? 'bg-[#121214] text-white' : 'text-zinc-600'}`}>{name}</button>)}</div>
        <button type="button" aria-label="Buscar lançamento" aria-expanded={searching} onClick={() => { if (searching) p.setSearch(''); setSearching(!searching); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-zinc-200">{searching ? <X size={18}/> : <Search size={18}/>}</button>
        <button type="button" aria-label={`Mais filtros${extra ? `: ${extra} em uso` : ''}`} onClick={() => setFilters(true)} className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 ring-zinc-200 ${extra ? 'bg-[#121214] text-white' : 'bg-white'}`}><SlidersHorizontal size={18}/></button>
      </div>
      <AnimatePresence initial={false}>{searching && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden px-4"><input autoFocus type="search" aria-label="Buscar lançamento por nome ou tag" placeholder="Nome ou tag, em todos os meses" value={p.search} onChange={event => p.setSearch(event.target.value)} className="mb-3 h-12 w-full rounded-2xl border border-zinc-200 bg-white px-4 text-base"/></motion.div>}</AnimatePresence>
      <TagBar items={chips} selected={tags} onChange={setTags}/>
    </div>
    {(error || checkError) && <p role="alert" className="mx-4 mb-3 rounded-2xl bg-red-50 p-3.5 text-sm text-red-700">{error || checkError}</p>}
    <div className="px-4">
      <CheckProgress className="mb-4" done={checkable.filter(isChecked).length} total={checkable.length} only={missing} setOnly={value => { haptic(); setMissing(value); }}/>
      {!groups.length && <div className="rounded-3xl bg-white p-8 text-center"><b className="block font-semibold">Nada por aqui</b><p className="mt-1 text-zinc-500">Nenhum lançamento com esses filtros.</p><button type="button" onClick={clear} className="mt-4 h-11 rounded-full bg-[#121214] px-5 text-sm font-semibold text-white">Limpar filtros</button></div>}
      {groups.map(([date, rows]) => { const out = tagTotal(rows).expense; return <section key={date} className="mb-5"><div className="mb-2 flex items-baseline justify-between px-2 text-sm"><b className="font-semibold">{dayName(date, today)}{date.slice(0, 4) !== today.slice(0, 4) || p.search ? `, ${date.slice(0, 4)}` : ''}</b>{out > 0 && <span className="text-zinc-500">−{money(out)}</span>}</div>
        <div className="overflow-hidden rounded-3xl bg-white p-1">{rows.map((entry: any) => <SwipeRow key={entry.id} label={`${entry.description}, ${money(entryValue(entry))}`} onTap={() => setDetail(entry)} tint={canCheck(entry) && isChecked(entry) ? checkedRow : ''} side={canCheck(entry) ? <CheckButton name={entry.description} done={isChecked(entry)} onChange={value => { haptic(12); void check(entry.id, value); }}/> : undefined}
          main={{ label: settleText(entry), Icon: entry.status === 'realizado' ? RotateCcw : Check, run: () => settle(entry), tone: entry.status === 'realizado' ? 'bg-zinc-500' : 'bg-emerald-500' }}
          more={entry.creditCardId ? [] : [{ label: 'Editar', Icon: Pencil, run: () => edit(entry), tone: 'bg-zinc-700' }, { label: 'Excluir', Icon: Trash2, run: () => remove(entry), tone: 'bg-red-500' }]}>
          <span className="flex items-center gap-3 p-2.5"><CatIcon entry={entry} categories={p.categories}/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-medium">{entry.description}</b><span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-zinc-500">{entry.installment && <span className="shrink-0">{entry.installment}</span>}<Dots tags={entry.tags}/>{!entry.tags?.length && <span className="truncate">{entry.creditCardId ? 'Fatura do cartão' : entry.category || 'Sem categoria'}</span>}</span></span>
          <span className="shrink-0 text-right"><b className={`block text-[15px] font-semibold ${entry.kind === 'receita' ? 'text-emerald-600' : ''}`}>{entry.kind === 'receita' ? '+' : '−'}{money(entryValue(entry)).replace('R$', '').trim()}</b><span className={`text-xs ${entry.status === 'realizado' ? 'text-emerald-600' : entry.date < today ? 'text-red-600' : 'text-zinc-500'}`}>{entry.status === 'realizado' ? entry.kind === 'receita' ? 'Recebido' : 'Pago' : entry.date < today ? 'Vencido' : 'Em aberto'}</span></span></span>
        </SwipeRow>)}</div></section>; })}
      {groups.length > 0 && <p className="px-2 pb-2 text-center text-[13px] text-zinc-500">Toque no círculo para conferir. Arraste para a direita para dar baixa e para a esquerda para editar ou excluir.</p>}
    </div>
    <Sheet open={!!detail} onClose={() => setDetail(null)} title={detail?.description || ''} subtitle={detail && <span className="flex flex-wrap items-center gap-2"><Dots tags={detail.tags}/>{detail.category}</span>}>
      {detail && <>
        <p className={`text-4xl font-semibold tracking-[-0.05em] ${detail.kind === 'receita' ? 'text-emerald-600' : ''}`}>{detail.kind === 'receita' ? '+' : '−'}{money(entryValue(detail))}</p>
        <dl className="mt-5 divide-y divide-zinc-100 rounded-2xl bg-zinc-50 px-4 text-[15px]">{([['Vencimento', detail.date.split('-').reverse().join('/')], [detail.kind === 'receita' ? 'Recebido em' : 'Pago em', detail.status === 'realizado' ? cashDate(detail).split('-').reverse().join('/') : null], ['Conta', <span className="flex items-center gap-2">{detail.bankId && <BankLogo name={bankName(detail)} className="h-6 w-6 rounded-lg text-[10px]"/>}{bankName(detail)}</span>], ['Parcela', detail.installment], ['Repete', detail.recurrence === 'mensal' ? 'Todo mês' : detail.recurrence === 'semanal' ? 'Toda semana' : null], [detail.kind === 'receita' ? 'Cliente' : 'Fornecedor', detail.beneficiary], ['Centro', detail.unit], ['Juros', detail.juros ? money(detail.juros) : null], ['Desconto', detail.discount ? money(detail.discount) : null], ['Chave Pix', detail.pix]] as [string, any][]).filter(([, value]) => value).map(([name, value]) => <div key={name} className="flex justify-between gap-4 py-3"><dt className="text-zinc-500">{name}</dt><dd className="min-w-0 break-words text-right font-medium">{value}</dd></div>)}</dl>
        {detail.notes && <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-zinc-50 p-4 text-[15px]">{detail.notes}</p>}
        {detail.attachments?.map((path: string, index: number) => <button key={path} type="button" onClick={() => void act(async () => { window.open(await signedAttachmentUrl(path), '_blank', 'noopener'); })} className="mt-3 mr-2 inline-flex h-11 items-center gap-2 rounded-full bg-zinc-100 px-4 text-sm font-semibold"><Paperclip size={15}/>Anexo {index + 1}</button>)}
        {canCheck(detail) && <button type="button" onClick={() => void check(detail.id, !isChecked(detail))} className={`mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl font-semibold ${isChecked(detail) ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-800'}`}><Check size={19} strokeWidth={3}/>{isChecked(detail) ? 'Conferido' : 'Marcar como conferido'}</button>}
        <button type="button" onClick={() => settle(detail)} className="mt-2 h-14 w-full rounded-2xl bg-[#121214] font-semibold text-white">{settleText(detail)}</button>
        {!detail.creditCardId && <div className="mt-2 grid grid-cols-2 gap-2"><button type="button" onClick={() => edit(detail)} className="h-12 rounded-2xl bg-zinc-100 font-semibold">Editar</button><button type="button" onClick={() => remove(detail)} className="h-12 rounded-2xl bg-red-50 font-semibold text-red-700">Excluir</button></div>}
      </>}
    </Sheet>
    <Sheet open={filters} onClose={() => setFilters(false)} title="Filtros" subtitle={`${list.length} lançamento(s) na lista, ${short(total.expense)} em saídas`}>
      <div className="grid gap-4">
        <label className="text-sm font-semibold">Conta<select className={field} value={bank} onChange={event => setBank(event.target.value)}><option value="all">Todas as contas</option>{p.banks.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}<option value="unassigned">Sem conta definida</option></select></label>
        <label className="text-sm font-semibold">Categoria<select className={field} value={category} onChange={event => setCategory(event.target.value)}><option value="all">Todas</option>{([...new Set(p.categories.map((c: any) => c.name))] as string[]).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(name => <option key={name}>{name}</option>)}</select></label>
        <label className="text-sm font-semibold">Centro de custo<select className={field} value={p.unit} onChange={event => p.setUnit(event.target.value)}><option value="Todos">Todos</option>{p.units.map((u: any) => <option key={u.name}>{u.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Fornecedor ou cliente<select className={field} value={p.contact} onChange={event => p.setContact(event.target.value)}><option value="todos">Todos</option>{p.contacts.map((c: any) => <option key={c.key} value={c.key}>{c.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Período<select className={field} value={p.periodMode} onChange={event => { const value = event.target.value; if (value === 'custom' && !p.periodFrom && !p.periodTo) { p.setPeriodFrom(new Date(p.month.getFullYear(), p.month.getMonth(), 1).toLocaleDateString('en-CA')); p.setPeriodTo(new Date(p.month.getFullYear(), p.month.getMonth() + 1, 0).toLocaleDateString('en-CA')); } p.setPeriodMode(value); }}><option value="mes">Mês escolhido</option><option value="hoje">Hoje</option><option value="semana">Esta semana</option><option value="custom">Escolher datas</option></select></label>
        {p.periodMode === 'custom' && <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">De<input type="date" className={field} value={p.periodFrom} onChange={event => p.setPeriodFrom(event.target.value)}/></label><label className="text-sm font-semibold">Até<input type="date" className={field} value={p.periodTo} onChange={event => p.setPeriodTo(event.target.value)}/></label></div>}
        <button type="button" onClick={() => setUp(!up)} className="flex h-12 items-center justify-between rounded-2xl bg-zinc-100 px-4 text-[15px] font-semibold">{up ? 'Do mais antigo ao mais novo' : 'Do mais novo ao mais antigo'}<ArrowDownUp size={17}/></button>
        <div className="grid grid-cols-2 gap-2"><button type="button" onClick={clear} className="h-14 rounded-2xl bg-zinc-100 font-semibold">Limpar</button><button type="button" onClick={() => setFilters(false)} className="h-14 rounded-2xl bg-[#121214] font-semibold text-white">Ver lista</button></div>
      </div>
    </Sheet>
  </Stage>;
}
