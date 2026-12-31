const test=require('node:test');
const assert=require('node:assert/strict');
test('The dashboard builds the phone schedule directly from current records',async()=>{
  const {eventsFor}=await import('./phone.mjs');
  const schedule=eventsFor([{id:'A',start:'2099-01-01T12:30',carName:'Clio 5 12345',clientName:'Sam',location:'Rabat'}],[]);
  assert.deepEqual(schedule,[['A','Pickup','2099-01-01T12:30','Clio 5 12345 · Sam · Rabat']]);
});
