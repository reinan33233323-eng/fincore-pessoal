import type { BankForecast as Forecast } from '../lib/bankForecast';
import BankLogo from './BankLogo';
import { fmt, labelMonth } from './shared';

export default function BankForecast({ forecast, compact = false, account = 'all' }: { forecast: Forecast; compact?: boolean; account?: string }) {
 const rows = [...forecast.accounts, ...(forecast.unassigned ? [forecast.unassigned] : [])]
  .filter(row => account === 'all' || (row.id || 'unassigned') === account);
 const total = account === 'all' ? forecast.total : rows[0];
 if (!total) return null;
 const [year, month] = forecast.month.split('-').map(Number);
 const monthEnd = new Date(year, month, 0, 12);
 const shortDate = (date: Date) => date.toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit'});
 const past = forecast.month < forecast.today.slice(0,7);
 const periodName = labelMonth(monthEnd);
 const actualLabel = 'Saldo em ' + shortDate(new Date(forecast.today + 'T12:00:00'));
 const endLabel = (past ? 'Fechado em ' : 'Previsto em ') + shortDate(monthEnd);
 const value = (row: typeof total) => past ? row.pending.balance : row.closing;
 const tone = (amount: number) => amount < 0 ? 'text-red-700' : 'text-emerald-700';
 const pendingLabel = 'Após pendências';
 const explanation = 'Saldo de hoje mais o que falta receber e menos o que falta pagar com vencimento em ' + periodName.toLocaleLowerCase('pt-BR') + '.';
 if (compact) return <section aria-label="Resumo dos saldos por conta" className="min-w-0 w-full text-xs sm:max-w-md">
  <p className="mb-1 text-[11px] font-medium text-zinc-600">Saldos por conta · {periodName}</p>
  <div className="overflow-x-auto"><table className="w-full text-right tabular-nums">
   <thead className="border-b border-zinc-200/70 text-[11px] text-zinc-500"><tr>
    <th scope="col" className="py-1 text-left font-normal">Conta</th>
    {past && <th scope="col" className="px-1 font-normal">{endLabel}</th>}
    <th scope="col" className="px-1 font-normal">{actualLabel}</th>
    <th scope="col" className="pl-1 font-normal">{past ? pendingLabel : endLabel}</th>
   </tr></thead>
   <tbody>{rows.map(row=><tr key={row.id || 'unassigned'}>
    <th scope="row" className="py-1.5 pr-1 text-left font-normal"><span className="flex items-center gap-1.5"><BankLogo name={row.id ? row.name : undefined} className="h-5 w-5 shrink-0 rounded-full text-[8px]"/>{row.name}</span></th>
    {past && <td className="whitespace-nowrap px-1">{fmt(row.closing)}</td>}
    <td className="whitespace-nowrap px-1">{row.id ? fmt(row.actual) : '—'}</td>
    <td className={'whitespace-nowrap pl-1 font-semibold '+tone(value(row))}>{fmt(value(row))}</td>
   </tr>)}</tbody>
   {account==='all' && <tfoot className="border-t border-zinc-200/70 font-semibold"><tr><th scope="row" className="pt-1.5 text-left">Total</th>
    {past && <td className="px-1 pt-1.5">{fmt(total.closing)}</td>}<td className="px-1 pt-1.5">{fmt(total.actual)}</td>
    <td className={'pl-1 pt-1.5 '+tone(value(total))}>{fmt(value(total))}</td></tr></tfoot>}
  </table></div>
  {past && <p className="mt-1 text-[11px] text-zinc-500">{explanation}</p>}
 </section>;
 return <section aria-label="Previsão por conta até o fim do mês" className="fc-card my-4 p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="fc-h">Quanto vou ter em cada conta?</h3>
   <p className="fc-sub mt-1">{past ? explanation : 'Previsão até o fim de '+periodName+', com entradas e saídas de cada conta.'}</p></div>
   <div className="text-right"><span className="block text-xs text-zinc-500">{past ? pendingLabel : 'Total previsto'}</span><b className={'text-xl font-semibold '+tone(value(total))}>{fmt(value(total))}</b></div></div>
  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row => {
   const details: [string,number][] = past ? [[actualLabel,row.actual],['A receber no mês',row.pending.receive],['A pagar no mês',-row.pending.pay]]
    : [['Saldo inicial do mês',row.opening],['Entradas do mês',row.income],['Saídas do mês',-row.expense],['Ajustes de saldo',row.adjustment]];
   if (!past && row.referenceChange) details.push(['Base de saldo no período',row.referenceChange]);
   return <div key={row.id || 'unassigned'} className={'rounded-2xl p-4 ring-1 '+(row.id?'bg-zinc-50 ring-zinc-200/70':'bg-amber-50 ring-amber-200')}>
    <div className="flex items-center gap-2"><BankLogo name={row.id ? row.name : undefined} className="h-7 w-7 rounded-lg text-xs"/><b className="text-sm font-medium">{row.name}</b></div>
    <p className="mt-3 text-[11px] text-zinc-500">{past ? pendingLabel : endLabel}</p><b className={'block text-lg font-semibold '+tone(value(row))}>{fmt(value(row))}</b>
    <div className="mt-2 flex justify-between gap-2 text-xs"><span className="text-zinc-500">{past ? endLabel : actualLabel}</span><span>{fmt(past ? row.closing : row.actual)}</span></div>
    <details className="mt-3 text-xs"><summary className="cursor-pointer font-medium text-zinc-600">Como chegou nesse valor</summary><dl className="mt-2 space-y-1.5">{details.map(([label,amount])=><div key={label} className="flex justify-between gap-2"><dt className="text-zinc-500">{label}</dt><dd>{fmt(amount || 0)}</dd></div>)}</dl></details>
   </div>;
  })}</div>
  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-100 pt-3 text-sm"><span className="text-zinc-500">{actualLabel} · {account==='all'?'Todas as contas':total.name}</span><b>{fmt(total.actual)}</b></div>
  {!past && <p className="mt-2 text-xs text-zinc-500">As faturas Nubank em aberto são previstas no Itaú. Valores vencidos ainda em aberto entram na previsão de hoje.</p>}
  {forecast.unassigned && account==='all' && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">O total geral inclui os valores sem conta definida.</p>}
 </section>;
}
