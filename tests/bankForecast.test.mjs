import test from 'node:test';import assert from 'node:assert/strict';
import {buildBankForecast} from '../src/lib/bankForecast.ts';
import {buildCashFlow} from '../src/lib/cashFlow.ts';
import {cardPaymentEntries} from '../src/lib/credit.ts';
const banks=[{id:'itau',name:'Itaú'},{id:'cora',name:'Cora'}];
const cards=[{id:'card',name:'Nubank',closing_day:20,due_day:25},{id:'control',name:'Controle',closing_day:20,due_day:25,include_in_balance:false}];
const e=(id,bankId,kind,amount,date,status='previsto',extra={})=>({id,bankId,kind,amount,date,status,...extra});
const fixtures=[e('opening1','itau','receita',1000,'2026-10-01','realizado'),e('opening2','cora','receita',500,'2026-10-01','realizado'),e('income','itau','receita',600,'2026-11-25'),e('expense','cora','despesa',100,'2026-11-26'),e('advance','itau','despesa',50,'2026-12-05','realizado',{paidDate:'2026-11-10'}),e('adjustment','cora','receita',20,'2026-11-01','realizado',{balanceAdjustment:true}),e('unassigned',null,'despesa',40,'2026-11-23'),e('control','itau','despesa',999,'2026-11-23','previsto',{creditCardId:'control'})];
const build=(rows=fixtures,month='2026-11')=>buildBankForecast(rows,banks,cards,month,'2026-11-21');
test('bank projections separate actual balances, monthly movements and unassigned amounts, matching total cash',()=>{
 const result=build();const [itau,cora]=result.accounts;
 assert.equal(itau.actual,950);assert.equal(itau.closing,1550);assert.equal(itau.income,600);assert.equal(itau.expense,50);
 assert.equal(cora.actual,520);assert.equal(cora.adjustment,20);assert.equal(cora.closing,420);
 assert.equal(result.unassigned.closing,-40);assert.equal(result.total.closing,1930);
 assert.equal(result.total.closing,buildCashFlow(fixtures,banks.map(b=>b.id),cards,'2026-11',1,'2026-11-21').months[0].closing);
 assert.equal([...result.accounts,result.unassigned].reduce((s,r)=>s+Math.round(r.closing*100),0),Math.round(result.total.closing*100));
});
test('advance settlement and reversal move the correct account forecast and avoid duplicate future expense',()=>{
 const next=build(fixtures,'2026-12');assert.equal(next.accounts[0].opening,1550);assert.equal(next.accounts[0].expense,0);
 const rows=fixtures.map(r=>r.id==='income'?{...r,status:'realizado',paidDate:'2026-11-20'}:r);
 assert.equal(build(rows).accounts[0].actual,1550);assert.equal(build(rows).accounts[0].closing,1550);
 const reversed=fixtures.map(r=>r.id==='advance'?{...r,status:'previsto',paidDate:null}:r);
 assert.equal(build(reversed).accounts[0].closing,1600);assert.equal(build(reversed,'2026-12').accounts[0].closing,1550);
});
test('split card payments preserve each paying account without charging full invoice twice',()=>{
 const payments=cardPaymentEntries([{id:'partial',card_id:'card',invoice_month:'2026-11',bank_id:'itau',amount:100,paid_date:'2026-11-10',settled_bank:'cora',settled_date:'2026-11-20'}],cards);
 const rows=[...fixtures.slice(0,2),e('purchase','cora','despesa',300,'2026-11-25','realizado',{creditCardId:'card',invoiceMonth:'2026-11',paidDate:'2026-11-20'}),...payments];
 const result=build(rows);assert.equal(result.accounts[0].closing,900);assert.equal(result.accounts[1].closing,300);assert.equal(result.total.closing,1200);assert.equal(result.unassigned,null);
});
test('unassigned future invoices stay explicit and excluded cards never affect banks',()=>{
 const rows=[...fixtures.slice(0,2),e('purchase',null,'despesa',300,'2026-11-25','previsto',{creditCardId:'unconfigured',invoiceMonth:'2026-11'}),e('ignored',null,'despesa',999,'2026-11-25','previsto',{creditCardId:'control'})];
 assert.equal(build(rows).unassigned.closing,-300);assert.equal(build(rows).total.closing,1200);
 assert.equal(build(rows).accounts[0].closing,1000);
 assert.equal(buildBankForecast([],[],[],'2026-11','2026-11-21').total.closing,0);
});
