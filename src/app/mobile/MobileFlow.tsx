import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FlaskConical, X } from 'lucide-react';
import BankLogo from '../BankLogo';
import { cardForecastBankEntries } from '../../lib/cardForecastBank';
import { buildCashFlow, cashMovementRows } from '../../lib/cashFlow';
import type { BankReference } from '../../lib/finance';
import { addMonthsClamped } from '../../lib/seriesDates';
import { CurrencyInput, labelMonth, parseMoney } from '../shared';
import { BalanceChart, Rolling, Sheet, dayName, haptic, spring, useValues } from './ui';
import { Stage, TopBar, type Shell } from './shell';

type Trial = { kind: 'despesa' | 'receita'; amount: number; day: number; monthly: boolean; from: string };
const short = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

export default function MobileFlow({ shell, entries, references, banks, cards, today }: { shell: Shell; entries: any[]; references: BankReference[]; banks: { id: string; name: string }[]; cards: any[]; today: string }) {
  const { money, short: brief } = useValues();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth), [account, setAccount] = useState('all'), [active, setActive] = useState<number | null>(null);
  const [trial, setTrial] = useState<Trial | null>(null), [open, setOpen] = useState(false), [amount, setAmount] = useState(''), [kind, setKind] = useState<Trial['kind']>('despesa'), [monthly, setMonthly] = useState(false), [day, setDay] = useState(Number(today.slice(8)));
  const rail = useRef<HTMLDivElement>(null);
  const start = addMonthsClamped(`${thisMonth}-01`, -2).slice(0, 7);
  const bases = useMemo(() => references.filter(row => account === 'all' || row.bank_id === account), [references, account]);
  const rows = useMemo(() => cardForecastBankEntries(entries, banks, cards).filter((entry: any) => account === 'all' || entry.bankId === account), [entries, banks, cards, account]);
  const ids = useMemo(() => banks.map(bank => bank.id), [banks]);
  const base = useMemo(() => buildCashFlow(rows as any, ids, cards, start, 15, today, bases), [rows, ids, cards, start, today, bases]);
  const flow = useMemo(() => {
    if (!trial) return base;
    const extra = Array.from({ length: trial.monthly ? 15 : 1 }, (_, index) => {
      const first = addMonthsClamped(`${trial.from}-01`, index), last = new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0).getDate();
      return { id: `teste-${index}`, kind: trial.kind, status: 'previsto', amount: trial.amount, date: `${first.slice(0, 7)}-${String(Math.min(trial.day, last)).padStart(2, '0')}`, description: 'Simulação', bankId: account === 'all' ? null : account };
    });
    return buildCashFlow([...(rows as any), ...extra], ids, cards, start, 15, today, bases);
  }, [base, trial, rows, ids, cards, start, today, bases, account]);
  const current = flow.months.find(item => item.month === month) ?? flow.months[2];
  const original = base.months.find(item => item.month === current.month)!;
  const points = useMemo(() => current.days.map(item => ({ date: item.date, value: item.closing })), [current]);
  const compare = useMemo(() => trial ? original.days.map(item => ({ date: item.date, value: item.closing })) : undefined, [trial, original]);
  const chosen = active === null ? null : current.days[active];
  const ahead = flow.months.filter(item => item.month >= thisMonth).flatMap(item => item.days).filter(item => item.date >= today);
  const lowest = ahead.reduce((least, item) => item.closing < least.closing ? item : least, ahead[0]);
  const movements = useMemo(() => cashMovementRows(current, false), [current]);
  const [older, setOlder] = useState(false);
  const busy = current.days.filter(item => item.movements.length), gone = current.month === thisMonth ? busy.filter(item => item.date < today) : [];
  const days = chosen ? [chosen] : older || gone.length === busy.length ? busy : busy.filter(item => !gone.includes(item));
  const top = Math.max(...flow.months.map(item => Math.abs(item.closing)), 1);
  const choose = (value: string) => { haptic(); setMonth(value); setActive(null); };
  useEffect(() => { const item = rail.current?.querySelector<HTMLElement>('[aria-pressed=true]'); if (item && rail.current) rail.current.scrollTo({ left: item.offsetLeft - rail.current.clientWidth / 2 + item.clientWidth / 2, behavior: 'smooth' }); }, [current.month]);
  const past = current.month < thisMonth;
  const income = current.income + current.pendingIncome, expense = current.expense + current.pendingExpense;
  return <Stage top={<>
    <TopBar title="Fluxo de caixa" shell={shell}/>
    <div className="flex gap-2 overflow-x-auto px-4 pt-4 [scrollbar-width:none]" role="group" aria-label="Conta do fluxo">
      {[{ id: 'all', name: 'Tudo junto' }, ...banks].map(bank => <button key={bank.id} type="button" aria-pressed={account === bank.id} onClick={() => { haptic(); setAccount(bank.id); }} className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${bank.id !== 'all' ? 'pl-1.5' : ''} ${account === bank.id ? 'bg-white text-[#121214]' : 'bg-white/10 text-white/75'}`}>{bank.id !== 'all' && <BankLogo name={bank.name} className="h-7 w-7 rounded-full text-[11px]"/>}{bank.name}</button>)}
    </div>
    <div className="px-5 pt-6" aria-live="polite">
      <p className="text-sm text-white/60">{chosen ? `Saldo em ${dayName(chosen.date, today).toLowerCase()}` : `${past ? 'Fechou' : 'Deve fechar'} ${labelMonth(new Date(`${current.month}-01T12:00:00`)).toLowerCase()} com`}</p>
      <p className={`mt-1 text-[2.9rem] font-semibold leading-none tracking-[-0.055em] ${(chosen?.closing ?? current.closing) < 0 ? 'text-red-400' : ''}`}><Rolling value={chosen?.closing ?? current.closing}/></p>
      {trial && !chosen && <p className="mt-2 text-sm text-white/60">Sem a simulação: {money(original.closing)}</p>}
    </div>
    <div className="mt-5 px-4"><BalanceChart points={points} compare={compare} today={today} active={active} onActive={setActive} sticky height={156}/></div>
    <div ref={rail} className="mt-5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Meses">
      {flow.months.map(item => { const on = item.month === current.month; return <button key={item.month} type="button" aria-pressed={on} aria-label={`${labelMonth(new Date(`${item.month}-01T12:00:00`))}: ${money(item.closing)}`} onClick={() => choose(item.month)} className="relative flex w-[60px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2.5 pt-3">
        {on && <motion.span layoutId="fc-flow-month" transition={spring} className="absolute inset-0 rounded-2xl bg-white/[0.12]"/>}
        <span className="relative flex h-11 items-end"><motion.span className={`block w-6 rounded-md ${item.closing < 0 ? 'bg-red-400' : on ? 'bg-emerald-400' : 'bg-white/25'}`} animate={{ height: Math.max(6, Math.abs(item.closing) / top * 44) }} transition={spring}/></span>
        <span className={`relative text-xs font-semibold capitalize ${on ? '' : 'text-white/60'}`}>{short(item.month)}</span><span className="relative text-[10.5px] text-white/55">{brief(item.closing)}</span>
      </button>; })}
    </div>
  </>}>
    <div className="grid grid-cols-2 gap-2.5 px-4 pt-5">
      <div className="rounded-3xl bg-white p-4"><span className="text-sm text-zinc-500">Entradas</span><b className="mt-0.5 block text-xl font-semibold tracking-[-0.04em] text-emerald-600">{money(income)}</b></div>
      <div className="rounded-3xl bg-white p-4"><span className="text-sm text-zinc-500">Saídas</span><b className="mt-0.5 block text-xl font-semibold tracking-[-0.04em] text-red-600">{money(expense)}</b></div>
      <button type="button" onClick={() => { const target = lowest.date.slice(0, 7); setMonth(target); setActive(Number(lowest.date.slice(8)) - 1); haptic(); }} className={`col-span-2 flex items-center justify-between gap-3 rounded-3xl p-4 text-left ${lowest.closing < 0 ? 'bg-red-600 text-white' : 'bg-white'}`}><span><b className="block text-[15px] font-semibold">{lowest.closing < 0 ? 'Vai faltar dinheiro' : 'Dia mais apertado'}</b><span className={`text-sm ${lowest.closing < 0 ? 'text-white/85' : 'text-zinc-500'}`}>{lowest.date.split('-').reverse().join('/')}, nos próximos 12 meses</span></span><b className="shrink-0 text-lg font-semibold tracking-[-0.03em]">{money(lowest.closing)}</b></button>
      {trial ? <div className="col-span-2 flex items-center gap-3 rounded-3xl bg-[#121214] p-4 text-white"><FlaskConical size={20} className="shrink-0 text-emerald-300"/><button type="button" onClick={() => setOpen(true)} className="min-w-0 flex-1 text-left"><b className="block text-[15px] font-semibold">Simulando {trial.kind === 'despesa' ? 'gasto' : 'entrada'} de {money(trial.amount)}</b><span className="text-sm text-white/65">{trial.monthly ? 'Todo mês' : 'Uma vez'}, dia {trial.day}. Nada foi salvo.</span></button><button type="button" aria-label="Encerrar simulação" onClick={() => setTrial(null)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10"><X size={18}/></button></div>
        : <button type="button" onClick={() => setOpen(true)} className="col-span-2 flex items-center gap-3 rounded-3xl bg-[#121214] p-4 text-left text-white"><FlaskConical size={20} className="shrink-0 text-emerald-300"/><span><b className="block text-[15px] font-semibold">E se eu gastar mais?</b><span className="text-sm text-white/65">Teste um valor e veja o saldo mudar, sem salvar nada.</span></span></button>}
    </div>
    <section className="px-4 pt-7">
      <div className="mb-2 flex min-h-11 items-center justify-between px-1"><h2 className="text-lg font-semibold tracking-[-0.03em]">{chosen ? dayName(chosen.date, today) : 'Dia a dia'}</h2>{chosen && <button type="button" onClick={() => setActive(null)} className="h-11 rounded-full px-3 text-sm font-semibold text-zinc-600">Ver o mês todo</button>}</div>
      {!chosen && gone.length > 0 && gone.length < busy.length && <button type="button" onClick={() => { haptic(); setOlder(!older); }} className="mb-2.5 h-12 w-full rounded-2xl bg-zinc-200/70 text-sm font-semibold">{older ? 'Mostrar só de hoje em diante' : `Ver os ${gone.length} dias que já passaram`}</button>}
      <AnimatePresence mode="popLayout" initial={false}>{days.map(item => <motion.div key={item.date} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="mb-2.5 rounded-3xl bg-white p-4">
        {!chosen && <button type="button" onClick={() => { haptic(); setActive(Number(item.date.slice(8)) - 1); }} className="mb-2 flex w-full items-baseline justify-between gap-3 text-left"><b className="text-sm font-semibold">{dayName(item.date, today)}</b><span className={`text-[13px] ${item.closing < 0 ? 'font-semibold text-red-600' : 'text-zinc-500'}`}>Saldo {money(item.closing)}</span></button>}
        {!item.movements.length && <p className="py-3 text-zinc-500">Nenhuma movimentação neste dia.</p>}
        {movements.filter(row => row.date === item.date).map(row => <div key={row.key} className="flex items-center gap-3 py-2"><span aria-hidden className={`h-9 w-1.5 rounded-full ${row.description === 'Simulação' ? 'bg-[#121214]' : row.kind === 'receita' ? 'bg-emerald-500' : 'bg-red-400'}`}/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-medium">{row.description}</b><span className="text-[13px] text-zinc-500">{row.adjustment ? 'Ajuste de saldo' : row.status === 'realizado' ? row.kind === 'receita' ? 'Recebido' : 'Pago' : row.overdue ? 'Vencido' : 'Previsto'}</span></span><b className={`shrink-0 text-[15px] font-semibold ${row.kind === 'receita' ? 'text-emerald-600' : ''}`}>{row.kind === 'receita' ? '+' : '−'}{money(row.amount)}</b></div>)}
      </motion.div>)}</AnimatePresence>
      {!days.length && <p className="rounded-3xl bg-white p-5 text-zinc-500">Nenhuma movimentação neste mês.</p>}
    </section>
    <Sheet open={open} onClose={() => setOpen(false)} title="Simular" subtitle={`A partir de ${labelMonth(new Date(`${current.month < thisMonth ? thisMonth : current.month}-01T12:00:00`)).toLowerCase()}. Nada é salvo.`}>
      <form onSubmit={event => { event.preventDefault(); const value = parseMoney(amount); if (!Number.isFinite(value) || value <= 0) return; haptic(12); const from = current.month < thisMonth ? thisMonth : current.month; setMonth(from); setActive(null); setTrial({ kind, amount: value, day, monthly, from }); setOpen(false); }}>
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1">{([['despesa', 'Gasto'], ['receita', 'Entrada']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={`h-11 rounded-xl text-sm font-semibold ${kind === id ? 'bg-white shadow-sm' : 'text-zinc-500'}`}>{name}</button>)}</div>
        <label className="mt-5 block text-sm font-semibold">Valor<CurrencyInput value={amount} onChange={setAmount} className="!py-4 !pl-12 !text-2xl !font-semibold"/></label>
        <label className="mt-5 block text-sm font-semibold"><span className="flex justify-between">Dia do mês<span>{day}</span></span><input type="range" min={1} max={31} value={day} onChange={event => { haptic(4); setDay(Number(event.target.value)); }} className="mt-3 h-8 w-full accent-[#121214]"/></label>
        <label className="mt-3 flex min-h-12 items-center justify-between text-[15px] font-semibold">Repetir todo mês<input type="checkbox" checked={monthly} onChange={event => setMonthly(event.target.checked)} className="h-6 w-6 accent-[#121214]"/></label>
        <button disabled={!amount} className="mt-5 h-14 w-full rounded-2xl bg-[#121214] font-semibold text-white disabled:opacity-40">Ver no gráfico</button>
      </form>
    </Sheet>
  </Stage>;
}
