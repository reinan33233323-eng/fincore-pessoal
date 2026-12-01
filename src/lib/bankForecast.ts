import {cardForecastBankEntries} from './cardForecastBank.ts';
import {buildCashFlow} from './cashFlow.ts';

type Source=Parameters<typeof buildCashFlow>[0][number];
type Card=Parameters<typeof buildCashFlow>[2][number];
/** Partition the same cash ledger by bank, including unassigned forecasts explicitly. */
export function buildBankForecast(entries:Source[],banks:{id:string;name:string}[],cards:Card[],month:string,today:string){
 entries=cardForecastBankEntries(entries,banks,cards);
 const bankIds=banks.map(b=>b.id),known=new Set(bankIds);
 const summarize=(id:string|null,name:string,rows:Source[])=>{
  const flow=buildCashFlow(rows,bankIds,cards,month,1,today),m=flow.months[0];
  return {id,name,actual:flow.actual,opening:m.opening,income:Math.round((m.income+m.pendingIncome)*100)/100,expense:Math.round((m.expense+m.pendingExpense)*100)/100,adjustment:m.adjustment,closing:m.closing};
 };
 const accounts=banks.map(bank=>summarize(bank.id,bank.name,entries.filter(e=>e.bankId===bank.id)));
 const unassigned=summarize(null,'Sem conta definida',entries.filter(e=>!known.has(e.bankId||'')));
 const total=summarize('total','Total geral',entries);
 const hasUnassigned=buildCashFlow(entries.filter(e=>!known.has(e.bankId||'')),bankIds,cards,month,1,today).months[0].days.some(d=>d.movements.length>0)||unassigned.opening!==0;
 return {month,today,accounts,unassigned:hasUnassigned?unassigned:null,total};
}
export type BankForecast=ReturnType<typeof buildBankForecast>;
