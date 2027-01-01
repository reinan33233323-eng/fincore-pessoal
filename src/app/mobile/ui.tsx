// Peças do visual do celular: folha inferior, gestos, gráfico tocável e valores ocultáveis.
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, RefreshCw, ReceiptText, CreditCard as CardIcon } from 'lucide-react';
import { tagColor } from '../../lib/entryTags';
import { fmt, labelMonth } from '../shared';

export const INK = 'bg-[#121214] text-white';
export const spring = { type: 'spring', duration: 0.42, bounce: 0.16 } as const;
export const haptic = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* sem vibração neste aparelho */ } };

const phoneQuery = '(max-width: 767px)';
export function useMobile() {
  return useSyncExternalStore(
    change => { const media = window.matchMedia(phoneQuery); media.addEventListener('change', change); return () => media.removeEventListener('change', change); },
    () => window.matchMedia(phoneQuery).matches, () => false);
}

// Valores ocultos: preferência deste aparelho.
const hideKey = 'fincore-pessoal.ocultar-valores';
let hidden = (() => { try { return localStorage.getItem(hideKey) === '1'; } catch { return false; } })();
const watchers = new Set<() => void>();
const toggleHidden = () => { hidden = !hidden; try { localStorage.setItem(hideKey, hidden ? '1' : '0'); } catch { /* sem armazenamento */ } watchers.forEach(run => run()); haptic(); };
export function useValues() {
  const off = useSyncExternalStore(run => { watchers.add(run); return () => { watchers.delete(run); }; }, () => hidden, () => false);
  return { off, money: (value: number) => off ? 'R$ ••••' : fmt(value), short: (value: number) => off ? '••••' : Math.round(value).toLocaleString('pt-BR') };
}
export function EyeButton() {
  const { off } = useValues();
  return <button type="button" onClick={toggleHidden} aria-label={off ? 'Mostrar valores' : 'Ocultar valores'} aria-pressed={off} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">{off ? <EyeOff size={18}/> : <Eye size={18}/>}</button>;
}

/** Número que corre até o novo valor. */
export function Rolling({ value, className = '' }: { value: number; className?: string }) {
  const { money } = useValues();
  const number = useMotionValue(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const run = animate(number, value, { duration: 0.35, ease: [0.23, 1, 0.32, 1], onUpdate: setShown });
    return () => run.stop();
  }, [value, number]);
  return <span className={className}>{money(Math.round(shown * 100) / 100)}</span>;
}

export function Sheet({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode }) {
  const drag = useDragControls();
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); before?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return createPortal(<AnimatePresence>{open && <div className="fixed inset-0 z-[45] flex items-end">
    <motion.div aria-hidden onClick={onClose} className="absolute inset-0 bg-zinc-950/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}/>
    <motion.section ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.03, bottom: 0.9 }}
      onDragEnd={(_, info) => { if (info.offset.y > 110 || info.velocity.y > 600) { haptic(); onClose(); } }}
      initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', duration: 0.45, bounce: 0.08 }}
      className="relative flex max-h-[88dvh] w-full flex-col rounded-t-[2rem] bg-white text-[#191918] outline-none">
      <header onPointerDown={event => drag.start(event)} className="shrink-0 cursor-grab touch-none px-6 pb-3 pt-3">
        <span aria-hidden className="mx-auto mb-4 block h-1.5 w-11 rounded-full bg-zinc-200"/>
        <h2 id={id} className="text-xl font-semibold tracking-[-0.03em]">{title}</h2>
        {subtitle && <div className="mt-1 text-sm text-zinc-500">{subtitle}</div>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">{children}</div>
    </motion.section>
  </div>}</AnimatePresence>, document.body);
}

type Action = { label: string; Icon: any; run: () => void; tone: string };
let closeOpenRow: (() => void) | null = null;
/** Arrastar para a direita executa a ação principal; para a esquerda mostra as outras. */
export function SwipeRow({ main, more = [], onTap, label, children, side, tint = '' }: { main?: Action; more?: Action[]; onTap: () => void; label: string; children: ReactNode; side?: ReactNode; tint?: string }) {
  const x = useMotionValue(0);
  const width = more.length * 72;
  const moved = useRef(false), armed = useRef(false);
  const grow = useTransform(x, [0, 84], [0.6, 1]);
  const close = () => { void animate(x, 0, spring); };
  useEffect(() => () => { if (closeOpenRow === close) closeOpenRow = null; });
  return <div className="relative overflow-hidden rounded-2xl">
    {main && <motion.span aria-hidden style={{ opacity: useTransform(x, [0, 20], [0, 1]) }} className={`absolute inset-0 flex items-center gap-2 pl-5 text-sm font-semibold text-white ${main.tone}`}><motion.span style={{ scale: grow }}><main.Icon size={22}/></motion.span>{main.label}</motion.span>}
    {more.length > 0 && <motion.div style={{ visibility: useTransform(x, value => value < -4 ? 'visible' : 'hidden') as any }} className="absolute inset-y-0 right-0 flex">
      {more.map(({ label: text, Icon, run, tone }) => <button key={text} type="button" onClick={() => { close(); run(); }} className={`flex w-[72px] flex-col items-center justify-center gap-1 text-[11px] font-semibold text-white ${tone}`}><Icon size={19}/>{text}</button>)}
    </motion.div>}
    <motion.div style={{ x }} drag="x" dragDirectionLock dragConstraints={{ left: -width, right: main ? 120 : 0 }} dragElastic={0.06} dragMomentum={false}
      onDragStart={() => { moved.current = true; if (closeOpenRow && closeOpenRow !== close) closeOpenRow(); }}
      onDrag={() => { const ready = x.get() > 84; if (ready !== armed.current) { armed.current = ready; if (ready) haptic(14); } }}
      onDragEnd={() => {
        const at = x.get(); armed.current = false;
        if (main && at > 84) { close(); main.run(); }
        else if (width && at < -width / 2) { void animate(x, -width, spring); closeOpenRow = close; }
        else close();
        setTimeout(() => { moved.current = false; }, 60);
      }}
      className="relative bg-white"><div className={`flex items-center transition-colors duration-200 ${tint} ${side ? 'pr-1' : ''}`}>
      <button type="button" aria-label={label} onClick={() => { if (moved.current) return; if (x.get() < -4) { close(); return; } onTap(); }} className={`block min-w-0 flex-1 text-left active:!scale-100 ${tint ? '' : 'active:bg-zinc-50'}`}>{children}</button>{side}</div>
    </motion.div>
  </div>;
}

export function CatIcon({ entry, categories, size = 44 }: { entry: any; categories: any[]; size?: number }) {
  const cat = categories.find(c => c.name === entry.category && c.kind === entry.kind && c.unit === entry.unit) ?? categories.find(c => c.name === entry.category && c.kind === entry.kind);
  const invoice = entry.creditCardId && /^Fatura /.test(entry.description || '');
  return <span className="flex shrink-0 items-center justify-center overflow-hidden rounded-[15px] text-white" style={{ width: size, height: size, fontSize: size * 0.46, backgroundColor: invoice ? '#820AD1' : cat?.color || (entry.kind === 'receita' ? '#65bd81' : '#a1a1aa') }}>
    {invoice ? <CardIcon size={size * 0.44}/> : cat?.icon?.startsWith('data:') ? <img src={cat.icon} alt="" className="h-full w-full object-cover"/> : cat?.icon || <ReceiptText size={size * 0.42}/>}
  </span>;
}
export const Dots = ({ tags }: { tags?: string[] }) => tags?.length ? <>{tags.map(tag => <span key={tag} className="inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-[11px] font-bold leading-4" style={{ backgroundColor: tagColor(tag).background, color: tagColor(tag).text }}>{tag}</span>)}</> : null;

/** Botões de tag que já mostram o valor de cada uma. */
export function TagBar({ items, selected, onChange }: { items: { tag: string; value: number }[]; selected: string[]; onChange: (tags: string[]) => void }) {
  const { short } = useValues();
  return <div className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar por tags">
    {items.map(({ tag, value }) => {
      const on = selected.includes(tag), color = tag ? tagColor(tag) : { background: '#52525b', text: '#fff' };
      return <button key={tag} type="button" aria-pressed={on} onClick={() => { haptic(); onChange(on ? selected.filter(name => name !== tag) : [...selected, tag]); }}
        className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${on ? '' : 'bg-white text-zinc-700 ring-1 ring-zinc-200'}`} style={on ? { backgroundColor: color.background, color: color.text } : undefined}>
        {!on && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color.background }}/>}{tag || 'Sem tag'}<span className={on ? '' : 'text-zinc-500'}>{short(value)}</span>
      </button>;
    })}
  </div>;
}

/** Mês com setas; tocar no nome abre o ano inteiro. */
export function MonthPill({ value, move, onDark = true }: { value: Date; move: (offset: number) => void; onDark?: boolean }) {
  const [open, setOpen] = useState(false), [year, setYear] = useState(value.getFullYear());
  const side = `flex h-10 w-10 items-center justify-center rounded-full ${onDark ? 'bg-white/10' : 'bg-zinc-100'}`;
  return <>
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label="Mês anterior" className={side} onClick={() => { haptic(); move(-1); }}><ChevronLeft size={18}/></button>
      <button type="button" onClick={() => { setYear(value.getFullYear()); setOpen(true); }} aria-label={`${labelMonth(value)}. Escolher outro mês`} className="h-10 min-w-0 flex-1 truncate whitespace-nowrap px-1 text-[15px] font-semibold">
        <motion.span key={labelMonth(value)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="inline-block">{labelMonth(value)}</motion.span>
      </button>
      <button type="button" aria-label="Próximo mês" className={side} onClick={() => { haptic(); move(1); }}><ChevronRight size={18}/></button>
    </div>
    <Sheet open={open} onClose={() => setOpen(false)} title="Escolher mês">
      <div className="mb-4 flex items-center justify-between"><button type="button" aria-label="Ano anterior" className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100" onClick={() => setYear(year - 1)}><ChevronLeft size={18}/></button><b className="text-lg font-semibold">{year}</b><button type="button" aria-label="Próximo ano" className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100" onClick={() => setYear(year + 1)}><ChevronRight size={18}/></button></div>
      <div className="grid grid-cols-3 gap-2">{Array.from({ length: 12 }, (_, index) => {
        const on = index === value.getMonth() && year === value.getFullYear();
        const name = new Date(year, index, 1).toLocaleDateString('pt-BR', { month: 'long' });
        return <button key={index} type="button" aria-pressed={on} onClick={() => { haptic(); move((year - value.getFullYear()) * 12 + index - value.getMonth()); setOpen(false); }} className={`h-14 rounded-2xl text-sm font-semibold first-letter:uppercase ${on ? 'bg-[#121214] text-white' : 'bg-zinc-100'}`}>{name}</button>;
      })}</div>
    </Sheet>
  </>;
}

type Point = { date: string; value: number };
/** Saldo dia a dia. Passe o dedo para ler cada dia. */
export function BalanceChart({ points, today, active, onActive, sticky = false, height = 132, compare }: { points: Point[]; today: string; active: number | null; onActive: (index: number | null) => void; sticky?: boolean; height?: number; compare?: Point[] }) {
  const id = useId().replace(/:/g, '');
  const { money } = useValues();
  const down = useRef(false), last = useRef(-1);
  const all = [...points, ...(compare || [])].map(point => point.value);
  const low = Math.min(...all), high = Math.max(...all), pad = (high - low || 100) * 0.12;
  const min = low - pad, max = high + pad;
  const px = (index: number) => points.length < 2 ? 0 : index / (points.length - 1) * 100;
  const py = (value: number) => height - (value - min) / (max - min) * height;
  const path = (list: Point[]) => list.map((point, index) => {
    if (!index) return `M${px(0)},${py(point.value)}`;
    const middle = (px(index - 1) + px(index)) / 2;
    return `C${middle},${py(list[index - 1].value)} ${middle},${py(point.value)} ${px(index)},${py(point.value)}`;
  }).join('');
  const line = useMemo(() => path(points), [points, min, max]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = points.findIndex(point => point.date === today);
  const cut = now >= 0 ? px(now) : points[0]?.date > today ? 0 : 100;
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.max(0, Math.min(points.length - 1, Math.round((event.clientX - box.left) / box.width * (points.length - 1))));
    if (index !== last.current) { last.current = index; haptic(4); onActive(index); }
  };
  const end = () => { down.current = false; last.current = -1; if (!sticky) onActive(null); };
  const shown = active ?? (now >= 0 ? now : null);
  const color = low < 0 ? '#fb7185' : '#34d399';
  if (!points.length) return null;
  return <div className="px-1">
    <div role="slider" tabIndex={0} aria-label="Saldo dia a dia. Arraste para ver cada dia" aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={(shown ?? 0) + 1} aria-valuetext={shown === null ? '' : `${points[shown].date.split('-').reverse().join('/')}: ${money(points[shown].value)}`}
      onKeyDown={event => { const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0; if (step) { event.preventDefault(); onActive(Math.max(0, Math.min(points.length - 1, (shown ?? 0) + step))); } }}
      onPointerDown={event => { down.current = true; try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* toque sintético */ } pick(event); }} onPointerMove={event => { if (down.current) pick(event); }} onPointerUp={end} onPointerCancel={end}
      className="relative touch-pan-y select-none outline-none" style={{ height }}>
      <svg aria-hidden viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".38"/><stop offset="1" stopColor={color} stopOpacity="0"/></linearGradient>
          <clipPath id={`${id}a`}><rect x="0" y={-20} width={cut} height={height + 40}/></clipPath><clipPath id={`${id}b`}><rect x={cut} y={-20} width={100 - cut} height={height + 40}/></clipPath>
        </defs>
        {min < 0 && max > 0 && <line x1="0" x2="100" y1={py(0)} y2={py(0)} stroke="#fff" strokeOpacity=".28" strokeDasharray="2 4" vectorEffect="non-scaling-stroke"/>}
        {compare && <path d={path(compare)} fill="none" stroke="#fff" strokeOpacity=".32" strokeWidth="2" strokeDasharray="2 5" vectorEffect="non-scaling-stroke"/>}
        <path d={`${line}L100,${height}L0,${height}Z`} fill={`url(#${id}f)`}/>
        <path d={line} clipPath={`url(#${id}a)`} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
        <path d={line} clipPath={`url(#${id}b)`} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" vectorEffect="non-scaling-stroke"/>
      </svg>
      {shown !== null && <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-white/25" style={{ left: `${px(shown)}%` }}><span className="absolute -left-[7px] h-[15px] w-[15px] rounded-full border-[3px] border-[#121214] bg-white" style={{ top: py(points[shown].value) - 7.5 }}/></span>}
    </div>
    <div aria-hidden className="mt-2 flex justify-between text-[11px] text-white/45">{[0, .25, .5, .75, 1].map(part => <span key={part}>{points[Math.round(part * (points.length - 1))].date.slice(8)}</span>)}</div>
  </div>;
}

/** Puxar a tela para baixo atualiza os dados. */
export function PullArea({ onRefresh, busy, children, className = '' }: { onRefresh: () => void; busy: boolean; children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null), start = useRef<number | null>(null), ready = useRef(false);
  const pull = useMotionValue(0);
  const turn = useTransform(pull, [0, 80], [0, 270]);
  const see = useTransform(pull, [0, 30, 80], [0, 0.4, 1]);
  useEffect(() => { void animate(pull, busy && pull.get() > 20 ? 54 : 0, spring); }, [busy, pull]);
  return <div ref={box} className={`relative ${className}`}
    onTouchStart={event => { start.current = box.current!.scrollTop <= 0 && !(event.target as HTMLElement).closest('[role=slider]') ? event.touches[0].clientY : null; ready.current = false; }}
    onTouchMove={event => { if (start.current === null) return; const by = event.touches[0].clientY - start.current; if (box.current!.scrollTop > 0) { start.current = null; pull.set(0); return; } if (by > 0) { pull.set(Math.min(80, by * 0.45)); const now = pull.get() > 62; if (now && !ready.current) haptic(12); ready.current = now; } }}
    onTouchEnd={() => { if (start.current !== null && ready.current) onRefresh(); else void animate(pull, 0, spring); start.current = null; }}>
    <motion.span aria-hidden style={{ opacity: see, y: pull }} className="pointer-events-none absolute left-1/2 top-[env(safe-area-inset-top)] z-20 -ml-5 -mt-11 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#121214] shadow-lg"><motion.span style={{ rotate: turn }}><RefreshCw size={17} className={busy ? 'animate-spin' : ''}/></motion.span></motion.span>
    {children}
  </div>;
}

export const Block = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => <section className="px-4 pt-7"><div className="mb-3 flex items-center justify-between gap-3 px-1"><h2 className="text-lg font-semibold tracking-[-0.03em]">{title}</h2>{aside}</div>{children}</section>;
export const dayName = (date: string, today: string) => {
  if (date === today) return 'Hoje';
  const parsed = new Date(`${date}T12:00:00`), gap = Math.round((parsed.getTime() - new Date(`${today}T12:00:00`).getTime()) / 864e5);
  if (gap === -1) return 'Ontem';
  if (gap === 1) return 'Amanhã';
  const text = parsed.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
  return text[0].toUpperCase() + text.slice(1);
};
