import type {BankForecast as Forecast} from '../lib/bankForecast';
import BankLogo from './BankLogo';
import {fmt,labelMonth} from './shared';

export default function BankForecast({forecast}:{forecast:Forecast}){
 const rows=[...forecast.accounts,...(forecast.unassigned?[forecast.unassigned]:[])];
 const tone=(value:number)=>value<0?'text-red-700':'text-emerald-700';
 return <section aria-label="Previsão por conta até o fim do mês" className="fc-card my-4 p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="fc-h">Quanto vou ter em cada conta?</h3><p className="fc-sub mt-1">Previsão até o fim de {labelMonth(new Date(`${forecast.month}-01T12:00:00`))}, com entradas e saídas de cada conta.</p></div><div className="text-right"><span className="block text-xs text-zinc-500">Total geral previsto</span><b className={`text-xl font-semibold ${tone(forecast.total.closing)}`}>{fmt(forecast.total.closing)}</b></div></div>
  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row=><div key={row.id||'unassigned'} className={`rounded-2xl p-4 ring-1 ${row.id?'bg-zinc-50 ring-zinc-200/70':'bg-amber-50 ring-amber-200'}`}><div className="flex items-center gap-2"><BankLogo name={row.id?row.name:undefined} className="h-7 w-7 rounded-lg text-xs"/><b className="text-sm font-medium">{row.name}</b></div><p className="mt-3 text-[11px] text-zinc-500">Previsto no fim do mês</p><b className={`block text-lg font-semibold ${tone(row.closing)}`}>{fmt(row.closing)}</b><div className="mt-2 flex justify-between gap-2 text-xs"><span className="text-zinc-500">Saldo atual</span><span>{fmt(row.actual)}</span></div><details className="mt-3 text-xs"><summary className="cursor-pointer font-medium text-zinc-600">Como chegou nesse valor</summary><dl className="mt-2 space-y-1.5">{[['Saldo inicial do mês',row.opening],['Entradas do mês',row.income],['Saídas do mês',row.expense===0?0:-row.expense],['Ajustes de saldo',row.adjustment]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><dt className="text-zinc-500">{label}</dt><dd>{fmt(Number(value))}</dd></div>)}</dl></details></div>)}</div>
  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-100 pt-3 text-sm"><span className="text-zinc-500">Saldo atual de todas as contas</span><b>{fmt(forecast.total.actual)}</b></div>
  <p className="mt-2 text-xs text-zinc-500">Saldo inicial + entradas − saídas + ajustes = previsto no fim do mês. Pagamentos usam a data da baixa; valores em aberto usam o vencimento. A previsão considera o mês completo, independente dos filtros da lista.</p>
  {forecast.unassigned&&<p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">O total geral inclui valores sem conta definida, exibidos separadamente. Informe a conta nos lançamentos para saber em qual banco eles vão entrar ou sair; faturas em aberto também precisam dessa definição.</p>}
 </section>;
}
