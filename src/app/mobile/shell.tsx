// Moldura do celular: cabeçalho, barra de baixo e menu "Mais".
import { useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowDownLeft, ArrowUpRight, Bell, ChevronRight, CreditCard, Home, LayoutGrid, LogOut, Plus, ReceiptText, TrendingUp, Zap } from 'lucide-react';
import { EyeButton, INK, Sheet, dayName, haptic, spring, useValues } from './ui';

export const MOBILE_TABS = ['dashboard', 'lancamentos', 'fluxo', 'cartoes'];
const roundButton = 'relative flex h-10 w-10 items-center justify-center rounded-full bg-white/10';

export type Shell = { openMore: () => void; openAlerts: () => void; alerts: number };
export function TopBar({ title, shell, back, children }: { title: string; shell: Shell; back?: () => void; children?: ReactNode }) {
  return <div className="flex min-h-10 items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
    {back && <button type="button" aria-label="Voltar" onClick={back} className={roundButton}><ArrowLeft size={18}/></button>}
    <h1 className="min-w-0 flex-1 truncate text-[22px] font-semibold tracking-[-0.04em]">{title}</h1>
    {children}
    {!back && <EyeButton/>}
    <button type="button" aria-label={`Pendências${shell.alerts ? `: ${shell.alerts}` : ''}`} onClick={shell.openAlerts} className={roundButton}><Bell size={18}/>{shell.alerts > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold">{shell.alerts}</span>}</button>
    <button type="button" aria-label="Mais áreas" onClick={() => { haptic(); shell.openMore(); }} className={roundButton}><LayoutGrid size={18}/></button>
  </div>;
}

/** Topo escuro com a folha branca encaixada embaixo. */
export function Stage({ top, children }: { top: ReactNode; children: ReactNode }) {
  return <div className={`min-h-full ${INK}`}>
    <div className="pb-6">{top}</div>
    <div className="min-h-[60dvh] rounded-t-[2rem] bg-[#f4f4f5] pb-[calc(7.5rem+env(safe-area-inset-bottom))] text-[#191918]">{children}</div>
  </div>;
}

export function TabBar({ screen, go, quick, create, allowed }: { screen: string; go: (id: string) => void; quick: () => void; create: (kind: 'despesa' | 'receita') => void; allowed: (id: string) => boolean }) {
  const [menu, setMenu] = useState(false);
  const timer = useRef(0), held = useRef(false);
  const tabs = [{ id: 'dashboard', text: 'Início', Icon: Home }, { id: 'lancamentos', text: 'Lançamentos', Icon: ReceiptText }, { id: 'rapido', text: '', Icon: Plus }, { id: 'fluxo', text: 'Fluxo', Icon: TrendingUp }, { id: 'cartoes', text: 'Cartões', Icon: CreditCard }].filter(tab => tab.id === 'rapido' || allowed(tab.id));
  const stop = () => window.clearTimeout(timer.current);
  return <>
    <nav aria-label="Navegação principal" className="pointer-events-none fixed inset-x-0 bottom-0 z-[24] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto mx-auto flex h-[68px] max-w-md items-center rounded-[1.75rem] bg-[#121214] px-1.5 text-white shadow-[0_18px_40px_-12px_rgba(9,9,11,0.55)] ring-1 ring-white/10">
        {tabs.map(({ id, text, Icon }) => id === 'rapido'
          ? <button key={id} type="button" aria-label="Lançamento rápido. Segure para mais opções" onContextMenu={event => event.preventDefault()}
              onPointerDown={() => { held.current = false; timer.current = window.setTimeout(() => { held.current = true; haptic(18); setMenu(true); }, 380); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
              onClick={() => { if (held.current) { held.current = false; return; } haptic(); quick(); }} className="flex flex-1 touch-manipulation select-none items-center justify-center [-webkit-touch-callout:none]"><span className="flex h-[52px] w-[52px] items-center justify-center rounded-[1.15rem] bg-emerald-400 text-[#0b1f16]"><Plus size={26} strokeWidth={2.4}/></span></button>
          : <button key={id} type="button" onClick={() => { haptic(); go(id); }} aria-current={screen === id ? 'page' : undefined} className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-semibold ${screen === id ? 'text-white' : 'text-white/55'}`}>
              {screen === id && <motion.span layoutId="fc-tab" transition={spring} className="absolute inset-x-0.5 inset-y-0 rounded-[1.25rem] bg-white/[0.12]"/>}
              <Icon size={21} className="relative"/><span className="relative">{text}</span>
            </button>)}
      </div>
    </nav>
    <Sheet open={menu} onClose={() => setMenu(false)} title="O que você quer lançar?">
      <div className="grid gap-2">{([['Lançamento rápido', 'Valor, conta ou cartão e categoria', Zap, 'bg-emerald-400 text-[#0b1f16]', quick], ['Nova despesa', 'Com parcelas, repetição e anexos', ArrowUpRight, 'bg-red-500 text-white', () => create('despesa')], ['Nova receita', 'Dinheiro que entrou ou vai entrar', ArrowDownLeft, 'bg-emerald-600 text-white', () => create('receita')]] as const).map(([name, text, Icon, tone, run]) =>
        <button key={name} type="button" onClick={() => { setMenu(false); run(); }} className="flex items-center gap-4 rounded-2xl bg-zinc-50 p-3.5 text-left"><span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone}`}><Icon size={22}/></span><span className="flex-1"><b className="block font-semibold">{name}</b><span className="text-sm text-zinc-500">{text}</span></span><ChevronRight size={18} className="text-zinc-400"/></button>)}</div>
    </Sheet>
  </>;
}

export function MoreSheet({ open, onClose, items, go, user, logout }: { open: boolean; onClose: () => void; items: { id: string; text: string; Icon: any }[]; go: (id: string) => void; user: { name: string; email: string }; logout: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Mais" subtitle={user.email}>
    <div className="grid grid-cols-2 gap-2.5">{items.map(({ id, text, Icon }) => <button key={id} type="button" onClick={() => { onClose(); go(id); }} className="flex h-28 flex-col justify-between rounded-3xl bg-zinc-100 p-4 text-left"><Icon size={24}/><span className="text-[15px] font-semibold leading-tight">{text.replace('/', ' e ')}</span></button>)}</div>
    <button type="button" onClick={logout} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-red-600"><LogOut size={17}/>Sair da conta</button>
  </Sheet>;
}

export function AlertSheet({ open, onClose, rows, today, settle }: { open: boolean; onClose: () => void; rows: any[]; today: string; settle: (entry: any) => void }) {
  const { money } = useValues();
  return <Sheet open={open} onClose={onClose} title="Pendências" subtitle={rows.length ? 'Toque para dar baixa.' : undefined}>
    {!rows.length && <p className="py-8 text-center text-zinc-500">Nada vencido e nada para hoje.</p>}
    <div className="grid gap-2">{[...rows].sort((a, b) => a.date.localeCompare(b.date)).map(entry => <button key={entry.id} type="button" onClick={() => { onClose(); settle(entry); }} className="flex items-center gap-3 rounded-2xl bg-zinc-50 p-4 text-left"><span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-semibold">{entry.description}</b><span className={`text-sm ${entry.date < today ? 'text-red-600' : 'text-zinc-500'}`}>{entry.date < today ? 'Venceu ' : 'Vence '}{dayName(entry.date, today).toLowerCase()}</span></span><b className={`font-semibold ${entry.kind === 'receita' ? 'text-emerald-600' : ''}`}>{money(entry.amount)}</b></button>)}</div>
  </Sheet>;
}
