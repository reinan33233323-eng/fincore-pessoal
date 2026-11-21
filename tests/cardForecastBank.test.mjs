import test from 'node:test';import assert from 'node:assert/strict';
import {cardForecastBankEntries} from '../src/lib/cardForecastBank.ts';
import {buildBankForecast} from '../src/lib/bankForecast.ts';
import {buildCashFlow} from '../src/lib/cashFlow.ts';
import {cardPaymentEntries} from '../src/lib/credit.ts';
const banks=[{id:'itau',name:'Itáu'},{id:'cora',name:'Cora'}];
const cards=[{id:'nu',name:'Nubank',closing_day:15,due_day:23},{id:'inter',name:'Inter',include_in_balance:false}];
const entry=(id,amount,status='previsto',extra={})=>({id,amount,status,kind:'despesa',date:'2026-12-23',creditCardId:'nu',invoiceMonth:'2026-12',bankId:null,...extra});
const opening={id:'opening',kind:'receita',status:'realizado',amount:6878.49,bankId:'itau',date:'2026-11-01'};
test('Nubank forecast belongs to Itaú while actual payments, explicit banks and control cards stay intact',()=>{
 const rows=[entry('open',3911.4),entry('paid',20,'realizado',{bankId:'cora',paidDate:'2026-11-20'}),entry('other',30,'previsto',{bankId:'cora'}),entry('control',999,'previsto',{creditCardId:'inter'})];
 const result=cardForecastBankEntries(rows,banks,cards);
 assert.equal(result[0].bankId,'itau');assert.equal(rows[0].bankId,null);assert.equal(result[1],rows[1]);assert.equal(result[2],rows[2]);assert.equal(result[3],rows[3]);
 assert.equal(cardForecastBankEntries(rows,[banks[1]],cards),rows);
 assert.deepEqual(cardForecastBankEntries(result,banks,cards),result);
});
test('personal Itaú projection subtracts Nubank and equals the bank-filtered cash ledger',()=>{
 const rows=[opening,entry('invoice',3911.4)];
 const summary=buildBankForecast(rows,banks,cards,'2026-12','2026-11-21');
 assert.equal(summary.accounts[0].closing,2967.09);assert.equal(summary.accounts[0].actual,6878.49);assert.equal(summary.unassigned,null);assert.equal(summary.total.closing,2967.09);
 const cash=buildCashFlow(cardForecastBankEntries(rows,banks,cards).filter(e=>e.bankId==='itau'),['itau','cora'],cards,'2026-12',1,'2026-11-21');
 assert.equal(cash.months[0].closing,summary.accounts[0].closing);
});
test('partial Nubank payments reduce only the remaining invoice forecast and full settlement charges once',()=>{
 const partial={id:'p',card_id:'nu',invoice_month:'2026-12',bank_id:'itau',amount:100,paid_date:'2026-11-20',settled_bank:null,settled_date:null};
 const rows=[{...opening,amount:1000},entry('purchase',300),...cardPaymentEntries([partial],cards)];
 const forecast=buildBankForecast(rows,banks,cards,'2026-12','2026-11-21');
 assert.equal(forecast.accounts[0].actual,900);assert.equal(forecast.accounts[0].expense,200);assert.equal(forecast.accounts[0].closing,700);assert.equal(forecast.unassigned,null);
 const full=[{...opening,amount:1000},entry('purchase',300,'realizado',{bankId:'itau',paidDate:'2026-11-21'}),...cardPaymentEntries([{...partial,settled_bank:'itau',settled_date:'2026-11-21'}],cards)];
 const paid=buildBankForecast(full,banks,cards,'2026-12','2026-11-21');
 assert.equal(paid.accounts[0].actual,700);assert.equal(paid.accounts[0].closing,700);assert.equal(paid.accounts[0].expense,0);
});
