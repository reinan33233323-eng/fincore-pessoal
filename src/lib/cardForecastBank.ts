import {defaultBankId} from './recurrence.ts';

/** Personal preference: open Nubank invoices are paid from Itaú. Never rewrite actual payments. */
export function cardForecastBankEntries<T extends {status:string;bankId?:string|null;creditCardId?:string|null}>(entries:T[],banks:{id:string;name:string}[],cards:{id:string;name:string;include_in_balance?:boolean}[]):T[]{
 const itau=defaultBankId(banks);
 if(!itau)return entries;
 const nubank=new Set(cards.filter(c=>c.include_in_balance!==false&&/\bnu\s*bank\b/i.test(c.name)).map(c=>c.id));
 return entries.map(e=>e.status==='previsto'&&!e.bankId&&nubank.has(e.creditCardId||'')?{...e,bankId:itau}:e);
}
