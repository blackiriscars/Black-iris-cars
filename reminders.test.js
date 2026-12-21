const assert=require('node:assert/strict');
const {plan,send}=require('./daily-check');
const booking=[['A',{start:'2026-06-02T13:00',end:'2026-06-05T12:00'}]];
const at=t=>new Date('2026-06-02T'+t);
const morning=plan(at('09:10'),booking,[]);
assert.equal(morning.length,1);
assert.deepEqual(plan(at('09:45'),booking,[]),morning);
assert.equal(plan(at('12:55'),booking,[])[0].message.startsWith('Now'),true);
assert.equal(plan(at('12:55'),[['A',{...booking[0][1],returned:true}]],[]).length,0);
assert.equal(plan(at('12:55'),[],[['task',{dueDate:'2026-06-02T13:00'}]]).length,1);
(async()=>{
 await assert.rejects(send('test',async()=>({ok:false,status:429})),/429/);
 await assert.rejects(send('test',async()=>({ok:true,json:async()=>({})})),/receipt/);
 await send('test',async()=>({ok:true,json:async()=>({event:'message',id:'test'})}));
 console.log('Reminder checks passed');
})()
