import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingAmounts,applyRow,emptyTotals,validTotals,createLedger} from './money.mjs';

const booking={
  clientName:'Private client',start:'2025-01-31T10:00',end:'2025-02-02T10:05',
  price:'300',amountReceived:'150',extraAmount:20
};
test('A partial day, extras, advance and later settlement match the detailed report',()=>{
  const all=bookingAmounts(booking);
  assert.deepEqual([all.fullDays,all.displayTotal,all.displayReceived,all.displayRest],[3,920,150,770]);
  const jan=bookingAmounts(booking,'2025-01-01','2025-01-31');
  assert.deepEqual([jan.displayTotal,jan.displayReceived,jan.displayRest],[150,150,0]);
  const feb=bookingAmounts(booking,'2025-02-01','2025-02-28');
  assert.deepEqual([feb.displayTotal,feb.displayReceived,feb.displayRest],[770,0,770]);
  const paid={...booking,restPaid:true,restPaidAt:{toDate:()=>new Date('2025-03-01T12:00Z')}};
  assert.equal(bookingAmounts(paid,'2025-02-01','2025-02-28'),null);
  assert.equal(bookingAmounts(paid,'2025-03-01','2025-03-31').displayReceived,770);
  assert.equal(bookingAmounts(paid).displayReceived,920);
  assert.equal(bookingAmounts({...paid,end:paid.start}).fullDays,1);
});
test('Edits, refunds, payments and deletions preserve all seven totals without storing clients',()=>{
  const t=emptyTotals();
  applyRow(t,'bookings',booking);
  applyRow(t,'expenses',{amount:45,date:'2024-06-01'});
  applyRow(t,'transfers',{amount:'80',date:'2025-01-01'});
  applyRow(t,'bookings',booking,-1);
  const edited={...booking,extraAmount:-10,restPaid:true};
  applyRow(t,'bookings',edited);
  assert.ok(validTotals(t));
  assert.deepEqual([t.revenue,t.received,t.rest,t.expenses,t.transfers,t.received-t.expenses,
    t.received-t.expenses-t.transfers],[890,890,0,45,80,845,765]);
  assert.doesNotMatch(JSON.stringify(t),/Private client/);
  applyRow(t,'bookings',edited,-1);
  assert.equal(t.revenue,0);
  assert.equal(t.bookingsCount,0);
});
test('A full calculation cannot overwrite a newer payment',async()=>{
  const sources={bookings:{path:'admin_bookings'},expenses:{path:'general_expenses'},transfers:{path:'bank_transfers'}};
  const ref={};
  let value={revision:2};
  const tx={get:async()=>({data:()=>value}),set:(target,doc)=>{assert.equal(target,ref);value=doc}};
  const ledger=createLedger({sources,ref,api:{
    runTransaction:(_,fn)=>fn(tx),serverTimestamp:()=>1,
    getDocsFromServer:source=>source===sources.bookings?[{data:()=>booking}]:[]
  }});
  assert.equal(await ledger.rebuild({revision:1}),false);
  assert.equal(value.revision,2);
  assert.equal(await ledger.rebuild(value),true);
  assert.equal(value.rest,770);
  await ledger.record(tx,{parent:sources.bookings},booking,{...booking,restPaid:true});
  assert.equal(value.received,920);
  assert.equal(value.revision,4);
});
