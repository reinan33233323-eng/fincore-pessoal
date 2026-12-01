import type {BankForecast as Forecast} from '../lib/bankForecast';
import BankLogo from './BankLogo';
import {fmt,labelMonth} from './shared';

export default function BankForecast({forecast,compact=false}:{forecast:Forecast;compact?:boolean}){
 const rows=[...forecast.accounts,...(forecast.unassigned?[forecast.unassigned]:[])];
 const tone=(value:number)=>value<0?'text-red-700':'text-emerald-700';
 const [year,month]=forecast.month.split('-').map(Number);
 const monthEnd=new Date(year,month,0,12);
 const shortDate=(date:Date)=>date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
 const past=forecast.month<forecast.today.slice(0,7);
 const endLabel=(past?'Fechamento em ':'Previsto em ')+shortDate(monthEnd);
 const actualLabel='Saldo em '+shortDate(new Date(forecast.today+'T12:00:00'));
 if(compact)return <section aria-label="Resumo dos saldos por conta" className="w-full text-xs sm:max-w-sm">
  <p className="mb-1 text-[11px] font-medium text-zinc-600">Saldos por conta · {labelMonth(monthEnd)}</p>
  <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 sm:gap-x-4 border-b border-zinc-200/70 pb-2 text-[11px] text-zinc-500"><span>Conta</span><span className="w-20 sm:w-24 text-right">{actualLabel}</span><span className="w-20 sm:w-24 text-right">{endLabel}</span></div>
  {rows.map(row=><div key={row.id||'unassigned'} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 sm:gap-x-4 py-1.5"><span className="flex min-w-0 items-center gap-2"><BankLogo name={row.id?row.name:undefined} className="h-5 w-5 shrink-0 rounded-full text-[8px]"/><span className="truncate">{row.name}</span></span><span className="w-20 sm:w-24 text-right tabular-nums">{row.id?fmt(row.actual):'—'}</span><b className={`w-20 sm:w-24 text-right font-semibold tabular-nums ${tone(row.closing)}`}>{fmt(row.closing)}</b></div>)}
  <div className="mt-1 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 sm:gap-x-4 border-t border-zinc-200/70 pt-2 font-semibold"><span>Total</span><span className="w-20 sm:w-24 text-right tabular-nums">{fmt(forecast.total.actual)}</span><span className={`w-20 sm:w-24 text-right tabular-nums ${tone(forecast.total.closing)}`}>{fmt(forecast.total.closing)}</span></div>
 </section>;
 return <section aria-label="Previsão por conta até o fim do mês" className="fc-card my-4 p-4 sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="fc-h">Quanto vou ter em cada conta?</h3><p className="fc-sub mt-1">{past?'Fechamento':'Previsão'} de {labelMonth(monthEnd)}, com entradas e saídas de cada conta.</p></div><div className="text-right"><span className="block text-xs text-zinc-500">{past?'Fechamento total':'Total geral previsto'}</span><b className={`text-xl font-semibold ${tone(forecast.total.closing)}`}>{fmt(forecast.total.closing)}</b></div></div>
  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(row=><div key={row.id||'unassigned'} className={`rounded-2xl p-4 ring-1 ${row.id?'bg-zinc-50 ring-zinc-200/70':'bg-amber-50 ring-amber-200'}`}><div className="flex items-center gap-2"><BankLogo name={row.id?row.name:undefined} className="h-7 w-7 rounded-lg text-xs"/><b className="text-sm font-medium">{row.name}</b></div><p className="mt-3 text-[11px] text-zinc-500">{endLabel}</p><b className={`block text-lg font-semibold ${tone(row.closing)}`}>{fmt(row.closing)}</b><div className="mt-2 flex justify-between gap-2 text-xs"><span className="text-zinc-500">{actualLabel}</span><span>{fmt(row.actual)}</span></div><details className="mt-3 text-xs"><summary className="cursor-pointer font-medium text-zinc-600">Como chegou nesse valor</summary><dl className="mt-2 space-y-1.5">{[['Saldo inicial do mês',row.opening],['Entradas do mês',row.income],['Saídas do mês',row.expense===0?0:-row.expense],['Ajustes de saldo',row.adjustment]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><dt className="text-zinc-500">{label}</dt><dd>{fmt(Number(value))}</dd></div>)}</dl></details></div>)}</div>
  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-zinc-100 pt-3 text-sm"><span className="text-zinc-500">Saldo atual de todas as contas</span><b>{fmt(forecast.total.actual)}</b></div>
  <p className="mt-2 text-xs text-zinc-500">O fechamento soma as entradas e os ajustes ao saldo inicial e desconta as saídas. Faturas Nubank em aberto são previstas no Itaú. A baixa entra na data informada. Valores vencidos ainda em aberto entram na previsão de hoje. A previsão considera o mês completo, independente dos filtros da lista.</p>
  {forecast.unassigned&&<p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">O total geral inclui valores sem conta definida, exibidos separadamente. Informe a conta nos lançamentos para saber em qual banco eles vão entrar ou sair; faturas em aberto também precisam dessa definição.</p>}
 </section>;
}
