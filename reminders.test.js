const assert=require('node:assert/strict');
const {plan,send}=require('./daily-check');
const booking=[['A',{start:'2026-06-02T13:00',end:'2026-06-05T12:00'}]];
const at=t=>new Date('2026-06-02T'+t);
const morning=plan(at('09:10'),booking,[]);
assert.equal(morning.length,1);
assert.deepEqual(plan(at('09:45'),booking,[]),morning);
assert.equal(plan(at('12:55'),booking,[])[0].message.startsWith('Pickup now'),true);
assert.equal(plan(at('12:55'),[['A',{...booking[0][1],returned:true}]],[]).length,0);
assert.equal(plan(at('12:55'),[],[['task',{dueDate:'2026-06-02T13:00'}]]).length,1);
const fleet=[
 ['P',{carName:'Clio 5 12345',start:'2026-06-02T10:00',end:'2026-06-04T14:00'}],
 ['R',{carName:'P208',start:'2026-06-01T10:00',end:'2026-06-02T12:30'}]
];
const jobs=[['S',{dueDate:'2026-06-02T16:00',description:'Vidange Clio 5 confidential'}]];
const summary=plan(at('09:00'),fleet,jobs);
assert.equal(summary.length,1);
assert.equal(summary[0].key,plan(at('11:59'),[],[])[0].key);
assert.match(summary[0].message,/10:00 — Clio 5/);
assert.match(summary[0].message,/12:30 — Peugeot 208/);
assert.match(summary[0].message,/Oil change — Clio 5/);
assert.doesNotMatch(summary[0].message,/12345|confidential/);
assert.equal(plan(at('08:59'),[],[]).length,0);
assert.equal(plan(at('12:00'),[],[]).length,0);
assert.equal(plan(at('09:10'),fleet,jobs).length,2);
assert.equal(plan(at('09:10'),fleet,jobs)[1].message,'Pickup soon — 2026-06-02 10:00 — Clio 5');
assert.match(plan(at('12:30'),fleet,jobs)[0].message,/Return now/);
assert.match(plan(at('12:31'),fleet,jobs)[0].message,/Return overdue/);
assert.match(plan(at('16:01'),fleet,jobs)[0].message,/Maintenance overdue/);
assert.equal(plan(at('16:40'),fleet,jobs).length,0);
assert.equal(plan(at('09:00'),[],[['S',{...jobs[0][1],status:'done'}]])[0].message.includes('Oil change'),false);
assert.ok(Buffer.byteLength(plan(at('09:00'),Array(100).fill(fleet[0]),jobs)[0].message)<4096);
const delayed=plan(at('16:40'),fleet,jobs,+at('12:05'));
assert.deepEqual(delayed.map(x=>x.message.split(' — ')[0]),['Return overdue','Maintenance overdue']);
assert.equal(delayed[0].key,plan(at('12:31'),fleet,jobs)[0].key);
assert.equal(plan(at('17:10'),fleet,jobs,+at('16:40')).length,0);
assert.equal(plan(at('13:00'),[],[],+at('08:00'))[0].key,summary[0].key);
assert.equal(plan(at('17:10'),fleet,jobs,+at('09:05')).length,4);
(async()=>{
 await assert.rejects(send('test',async()=>({ok:false,status:429})),/429/);
 await assert.rejects(send('test',async()=>({ok:true,json:async()=>({})})),/receipt/);
 await send('test',async()=>({ok:true,json:async()=>({event:'message',id:'test'})}));
 console.log('Reminder checks passed');
})()
