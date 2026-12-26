import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react';
import BankLogo from '../BankLogo';
import { tagColor } from '../../lib/entryTags';
import { cashDate, entryValue } from '../../lib/finance';
import { tagMonth, type TagMonth } from '../../lib/tagMonth';
import { BalanceChart, Block, CatIcon, MonthPill, Rolling, Sheet, dayName, haptic, spring, useValues } from './ui';
import { Stage, TopBar, type Shell } from './shell';

type Props = { shell: Shell; month: Date; monthKey: string; move: (offset: number) => void; today: string; days: { date: string; closing: number }[]; actual: number; closing: number; accounts: { id: string | null; name: string; actual: number }[];
  entries: any[]; cards: any[]; categories: any[]; upcoming: any[]; spending: any[]; income: number; expense: number; invoices: { id: string; name: string; month: string; pending: number; total: number; due: string; control: boolean }[];
  settle: (entry: any) => void; go: (id: string) => void; openInvoice: (id: string, month: string) => void; drill: (title: string, rows: any[]) => void; openEntry: (entry: any) => void };
const sum = (rows: any[]) => rows.reduce((total, row) => total + Math.round(entryValue(row) * 100), 0) / 100;

export default function MobileHome(p: Props) {
  const { money } = useValues();
  const [active, setActive] = useState<number | null>(null), [owner, setOwner] = useState<TagMonth | null>(null), [allCategories, setAllCategories] = useState(false);
  const owners = useMemo(() => tagMonth(p.entries, p.cards, p.monthKey), [p.entries, p.cards, p.monthKey]);
  const ownersTotal = owners.reduce((total, item) => total + item.expense, 0);
  const groups = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const row of p.spending) if (row.kind === 'despesa') map.set(row.category, [...(map.get(row.category) || []), row]);
    return [...map].map(([name, rows]) => ({ name, rows, value: sum(rows) })).sort((a, b) => b.value - a.value);
  }, [p.spending]);
  const point = active === null ? null : p.days[active];
  const monthName = p.month.toLocaleDateString('pt-BR', { month: 'long' });
  const points = useMemo(() => p.days.map(day => ({ date: day.date, value: day.closing })), [p.days]);
  return <Stage top={<>
    <TopBar title="Início" shell={p.shell}/>
    <div className="px-5 pt-6">
      <p className="text-sm text-white/60">{point ? dayName(point.date, p.today) : 'Você tem hoje, somando as contas'}</p>
      <p className={`mt-1 text-[2.9rem] font-semibold leading-none tracking-[-0.055em] ${(point?.closing ?? p.actual) < 0 ? 'text-red-400' : ''}`}><Rolling value={point?.closing ?? p.actual}/></p>
      <div className="mt-4 flex flex-wrap gap-2">{p.accounts.map(account => <button key={account.name} type="button" onClick={() => p.go('contas')} className="flex items-center gap-2 rounded-full bg-white/10 py-1.5 pl-1.5 pr-3.5 text-sm"><BankLogo name={account.name} className="h-7 w-7 rounded-full text-[11px]"/><b className="font-semibold">{money(account.actual)}</b></button>)}</div>
    </div>
    <div className="mt-6 px-4"><BalanceChart points={points} today={p.today} active={active} onActive={setActive}/></div>
    <div className="mt-4 px-4"><MonthPill value={p.month} move={p.move}/></div>
    <button type="button" onClick={() => p.go('fluxo')} className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center justify-between rounded-2xl bg-white/10 px-4 py-3.5 text-left"><span className="text-sm text-white/70">Fim de {monthName}</span><span className="flex items-center gap-1.5"><b className={`text-lg font-semibold ${p.closing < 0 ? 'text-red-400' : 'text-emerald-300'}`}>{money(p.closing)}</b><ChevronRight size={17} className="text-white/50"/></span></button>
  </>}>
    <div className="grid grid-cols-2 gap-2.5 px-4 pt-5">
      {([['Entrou', 'receita', p.income, ArrowDownLeft, 'text-emerald-600 bg-emerald-50'], ['Gastou', 'despesa', p.expense, ArrowUpRight, 'text-red-600 bg-red-50']] as const).map(([name, kind, value, Icon, tone]) =>
        <button key={kind} type="button" onClick={() => p.drill(`${kind === 'receita' ? 'Receitas' : 'Despesas'} de ${monthName}`, p.spending.filter(row => row.kind === kind))} className="rounded-3xl bg-white p-4 text-left"><span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tone}`}><Icon size={19}/></span><span className="mt-3 block text-sm text-zinc-500">{name} em {monthName}</span><b className="mt-0.5 block text-xl font-semibold tracking-[-0.04em]">{money(value)}</b></button>)}
    </div>

    <Block title="Quanto cada um">
      <div className="rounded-3xl bg-white p-4">
        <div aria-hidden className="flex h-4 gap-1 overflow-hidden rounded-full">{owners.filter(item => item.expense > 0).map(item => <motion.span key={item.tag} layout transition={spring} className="h-full rounded-full" style={{ width: `${item.expense / (ownersTotal || 1) * 100}%`, backgroundColor: item.tag ? tagColor(item.tag).background : '#d4d4d8' }}/>)}</div>
        <div className="mt-2 divide-y divide-zinc-100">{owners.filter(item => item.tag || item.expense > 0).map(item => <button key={item.tag} type="button" onClick={() => { haptic(); setOwner(item); }} className="flex w-full items-center gap-3 py-3.5 text-left"><span aria-hidden className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: item.tag ? tagColor(item.tag).background : '#d4d4d8' }}/><span className="min-w-0 flex-1"><b className="block text-[15px] font-semibold">{item.tag || 'Sem tag'}</b><span className="text-[13px] text-zinc-500">{!item.count ? 'Nada marcado' : item.open > 0 ? `Falta pagar ${money(item.open)}` : 'Tudo pago'}</span></span><b className="text-[17px] font-semibold tracking-[-0.03em]">{money(item.expense)}</b><ChevronRight size={16} className="text-zinc-300"/></button>)}</div>
      </div>
    </Block>

    <Block title="Próximos dias">
      {!p.upcoming.length ? <p className="rounded-3xl bg-white p-5 text-zinc-500">Nada previsto para os próximos 30 dias.</p> :
      <div className="-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">{p.upcoming.map(entry => <button key={entry.id} type="button" onClick={() => { haptic(); p.settle(entry); }} className="w-40 shrink-0 snap-start scroll-ml-4 rounded-3xl bg-white p-4 text-left"><CatIcon entry={entry} categories={p.categories} size={40}/><b className="mt-3 block truncate text-[15px] font-semibold">{entry.description}</b><span className="block truncate text-[13px] text-zinc-500">{dayName(entry.date, p.today)}</span><b className={`mt-2 block text-[17px] font-semibold tracking-[-0.03em] ${entry.kind === 'receita' ? 'text-emerald-600' : ''}`}>{entry.kind === 'receita' ? '+' : ''}{money(entry.amount)}</b></button>)}</div>}
    </Block>

    <Block title="Faturas abertas">
      <div className="grid gap-2.5">{p.invoices.map(card => <button key={card.id} type="button" onClick={() => p.openInvoice(card.id, card.month)} className="flex items-center gap-3 rounded-3xl bg-white p-4 text-left"><BankLogo name={card.name} className="h-11 w-11 rounded-2xl text-lg"/><span className="min-w-0 flex-1"><b className="block text-[15px] font-semibold">{card.name}</b><span className="text-[13px] text-zinc-500">{card.control ? 'Só controle, fora do seu saldo' : `Vence em ${card.due.slice(5).split('-').reverse().join('/')}`}</span></span><b className="text-[17px] font-semibold tracking-[-0.03em]">{money(card.pending)}</b><ChevronRight size={16} className="text-zinc-300"/></button>)}</div>
    </Block>

    {groups.length > 0 && <Block title="Pra onde foi">
      <div className="rounded-3xl bg-white p-2">{groups.slice(0, allCategories ? undefined : 5).map(group => <button key={group.name} type="button" onClick={() => p.drill(group.name, group.rows)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left active:bg-zinc-50"><CatIcon entry={group.rows[0]} categories={p.categories} size={42}/><span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-3"><b className="truncate text-[15px] font-medium">{group.name}</b><b className="shrink-0 text-[15px] font-semibold">{money(group.value)}</b></span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-zinc-100"><motion.span className="block h-full origin-left rounded-full bg-[#121214]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={spring} style={{ width: `${group.value / groups[0].value * 100}%` }}/></span></span></button>)}
        {groups.length > 5 && <button type="button" onClick={() => setAllCategories(!allCategories)} className="flex h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-zinc-600">{allCategories ? 'Mostrar menos' : `Ver as ${groups.length} categorias`}<ChevronDown size={16} className={allCategories ? 'rotate-180' : ''}/></button>}
      </div>
    </Block>}

    <Sheet open={!!owner} onClose={() => setOwner(null)} title={owner?.tag || 'Sem tag'} subtitle={owner && <>{money(owner.expense)} em {monthName}, somando contas e cartão</>}>
      {owner && <>
        <div className="grid grid-cols-2 gap-2"><div className="rounded-2xl bg-emerald-50 p-3.5"><span className="text-[13px] text-emerald-800">Pago</span><b className="block text-lg font-semibold text-emerald-700">{money(owner.paid)}</b></div><div className="rounded-2xl bg-red-50 p-3.5"><span className="text-[13px] text-red-800">Falta pagar</span><b className="block text-lg font-semibold text-red-700">{money(owner.open)}</b></div></div>
        {([['Nas contas', owner.rows.filter(row => !row.creditCardId)], ['No cartão', owner.rows.filter(row => row.creditCardId)]] as const).filter(([, rows]) => rows.length).map(([name, rows]) => <div key={name} className="mt-6"><div className="mb-1 flex justify-between text-sm"><b className="font-semibold">{name}</b><span className="text-zinc-500">{money(sum(rows as any[]))}</span></div>{[...rows].sort((a, b) => entryValue(b) - entryValue(a)).map(entry => <button key={entry.id} type="button" onClick={() => { setOwner(null); p.openEntry(entry); }} className="flex w-full items-center gap-3 py-2.5 text-left"><CatIcon entry={entry} categories={p.categories} size={40}/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-medium">{entry.description}</b><span className="text-[13px] text-zinc-500">{entry.installment ? `Parcela ${entry.installment} · ` : ''}{cashDate(entry).slice(5).split('-').reverse().join('/')}{entry.status === 'realizado' ? ' · pago' : ''}</span></span><b className="font-semibold">{money(entryValue(entry))}</b></button>)}</div>)}
        {!owner.count && <p className="py-6 text-center text-zinc-500">Nenhum gasto marcado com esta tag neste mês.</p>}
      </>}
    </Sheet>
  </Stage>;
}
