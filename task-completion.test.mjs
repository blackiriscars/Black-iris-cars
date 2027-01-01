import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {connect} from './dell.mjs?v=roles3';
import {completeTask} from './task-completion.mjs';

function fixture(overrides={}){
 const tasks=new Map([['a',{dueDate:'2027-01-31T11:00',description:'Check',status:'pending',recurrence:'monthly',...overrides}]]);
 let revision=0;
 const state={tasks,loseReply:false,device:()=>connect({staff:async p=>{
  if(p.action==='apply'){
   if(p.revision!==revision)throw Error('Revision conflict');
   for(const change of p.changes){
    const id=change.path.split('/')[1];
    assert.match(id,/^[a-zA-Z0-9_-]{1,90}$/);
    tasks.set(id,{...tasks.get(id),...change.fields});
   }
   revision++;
   if(state.loseReply){state.loseReply=false;throw Error('Lost reply')}
  }
  return {revision,rows:[...tasks].map(([id,fields])=>({path:'service_memos/'+id,fields:{...fields},times:[]}))};
 }},'')};
 state.db=state.device();
 state.next=async()=>{
  const pending=[...tasks].filter(([,task])=>task.status==='pending');
  assert.equal(pending.length,1);
  await completeTask(state.db,'service_memos',pending[0][0]);
  return [...tasks.values()].find(task=>task.status==='pending');
 };
 return state;
}

test('Monthly tasks return to the original day after short months',async()=>{
 for(const [year,last] of [[2027,28],[2028,29]]){
  for(const day of [28,29,30,31]){
   const f=fixture({dueDate:year+'-01-'+day+'T11:00'});
   for(const [m,n] of [['02',Math.min(day,last)],['03',day],['04',Math.min(day,30)],['05',day]]){
    assert.equal((await f.next()).dueDate,year+'-'+m+'-'+n+'T11:00');
   }
  }
 }
});
test('Monthly maintenance preserves duration, limits, and date edits',async()=>{
 const f=fixture({until:'2027-01-31T13:00',repeatLimit:3});
 assert.equal((await f.next()).until,'2027-02-28T13:00');
 const id=[...f.tasks.keys()][1];
 f.tasks.get(id).dueDate='2027-02-24T11:00';
 f.tasks.get(id).until='2027-02-24T13:00';
 f.db=f.device();
 assert.equal((await f.next()).dueDate,'2027-03-24T11:00');
 assert.equal(await f.next(),undefined);
 assert.equal(f.tasks.size,3);
});
test('One-time, weekly and yearly schedules retain their behavior',async()=>{
 for(const [recurrence,expected] of [['none',undefined],['weekly','2027-02-07T11:00'],['yearly','2028-01-31T11:00']]){
  const f=fixture({recurrence});assert.equal((await f.next())?.dueDate,expected);
 }
});
test('Two queued completions create one successor',async()=>{
 const f=fixture();
 assert.deepEqual(await Promise.all([f.next(),f.next()]).then(()=>[...f.tasks.values()].map(t=>t.status)),['done','pending']);
});
test('Two devices racing, then retrying, create one successor',async()=>{
 const f=fixture(),other=f.device();
 await Promise.all([f.db.refresh(),other.refresh()]);
 const results=await Promise.allSettled([f.db,other].map(db=>completeTask(db,'service_memos','a')));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 for(const db of [f.db,other])assert.equal(await completeTask(db,'service_memos','a'),false);
 assert.equal(f.tasks.size,2);
});
test('Retry after a lost response cannot duplicate a task',async()=>{
 const f=fixture();f.loseReply=true;
 await assert.rejects(f.next(),/Lost reply/);
 assert.equal(await completeTask(f.db,'service_memos','a'),false);
 assert.equal(f.tasks.size,2);
});
test('The completion button locks immediately and unlocks after an error',async()=>{
 const page=readFileSync('admin.html','utf8');
 const code=page.slice(page.indexOf('const completingTasks ='),page.indexOf('window.deleteService ='));
 let reject,calls=0;
 const ctx={window:{},db:{},serviceCollection:'service_memos',allServices:[{id:'a'}],
  mayTask:()=>true,requireConnection(){},confirm:()=>true,alert(){},
  completeTask(){calls++;return new Promise((_,r)=>{reject=r})}};
 runInNewContext(code,ctx);
 const button={},run=ctx.window.markServiceDone;
 const attempt=run('a',button);
 assert.equal(button.disabled,true);
 await run('a',button);assert.equal(calls,1);
 reject(Error('Offline'));await attempt;
 assert.equal(button.disabled,false);
});
