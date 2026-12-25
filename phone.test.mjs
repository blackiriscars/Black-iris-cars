import assert from 'node:assert/strict';
import {plan,check} from './phone-worker.mjs';
import {eventsFor} from './phone.mjs';
Date.now=()=>Date.parse('2026-06-01T00:00Z');
const events=eventsFor([{id:'A',carName:'Clio 5 12345',clientName:'private',start:'2026-06-02T09:45',end:'2026-06-02T11:00'},
  {id:'B',returned:true,start:'2026-06-02T10:00'}],
  [{id:'C',description:'Oil change Clio 5 confidential',dueDate:'2026-06-03T12:00'}]);
assert.equal(events.length,3);
assert.doesNotMatch(JSON.stringify(events),/12345|confidential|private/);
const at=t=>new Date('2026-06-02T'+t+'Z');
assert.equal(plan(at('07:59'),[]).length,0);
assert.match(plan(at('08:00'),events)[0][1],/Pickup.*Clio 5\n.*Return.*\n.*Maintenance/);
assert.match(plan(at('08:00'),events)[1][1],/Pickup soon/);
assert.match(plan(at('08:30'),events)[1][1],/Pickup now/);
assert.match(plan(at('10:01'),events).at(-1)[1],/Return overdue/);
assert.equal(plan(new Date('2026-03-01T08:00Z'),[]).length,0);
assert.equal(plan(new Date('2026-03-01T09:00Z'),[]).length,1);
let sent=0;
global.fetch=async()=>{sent++;return Response.json({id:'receipt'})};
const store={schedule:{enabled:true,events,topic:'mock'}};
const kv={get:k=>store[k],put:(k,v)=>store[k]=JSON.parse(v)};
await check(kv,at('08:00'));
await check(kv,at('08:05'));
assert.equal(sent,1);
store.schedule.enabled=false;
await check(kv,at('08:30'));
assert.equal(sent,1);
console.log('Phone reminder tests passed');
