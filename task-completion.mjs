import {doc,runTransaction,serverTimestamp} from './dell.mjs?v=roles3';

// Task records have a fixed schema on the Dell. Only shortened monthly
// occurrences need a day hint. A manually changed date resets that hint.
function nextDate(task,id) {
  const current=new Date(task.dueDate);
  if(!Number.isFinite(+current))throw Error('Check the task date.');
  const next=new Date(current);
  let anchor;
  if(task.recurrence==='monthly'){
    const saved=/^m(29|30|31)-(\d{4}-\d{2}-\d{2})-/.exec(id);
    anchor=saved && saved[2]===task.dueDate.slice(0,10) ? Number(saved[1]) : current.getDate();
    next.setMonth(current.getMonth()+1,1);
    const last=new Date(next.getFullYear(),next.getMonth()+1,0).getDate();
    next.setDate(Math.min(anchor,last));
  }else if(task.recurrence==='weekly')next.setDate(next.getDate()+7);
  else if(task.recurrence==='yearly')next.setFullYear(next.getFullYear()+1);
  else throw Error('Check the repeat schedule.');
  return {current,next,anchor};
}

const local=d=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
async function successor(task,id,count) {
  const {current,next,anchor}=nextDate(task,id);
  const dueDate=local(next);
  const prefix=anchor>next.getDate()?'m'+anchor+'-'+dueDate.slice(0,10)+'-':'repeat-';
  // All devices generate the same successor key for this occurrence.
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
  const key=prefix+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  const fields={
    vehicle:task.vehicle||'',until:task.until?local(new Date(+next+(new Date(task.until)-current))):'',
    description:task.description,type:task.type||'general',recurrence:task.recurrence,
    dueDate,cost:task.cost??0,repeatLimit:task.repeatLimit??null,repeatCount:count+1,
    status:'pending',createdAt:serverTimestamp()
  };
  return {key,fields};
}

export async function completeTask(db,collectionName,id){
  const ref=doc(db,collectionName,id);
  // Read inside the Dell queue. The server checks the revision and commits
  // the completion and the next occurrence together, or rejects both.
  return runTransaction(db,async tx=>{
    const task=(await tx.get(ref)).data();
    if(!task||task.status==='done')return false;
    const count=Number(task.repeatCount)||1;
    if(task.recurrence && task.recurrence!=='none' && (!task.repeatLimit||count<task.repeatLimit)){
      const {key,fields}=await successor(task,id,count);
      const followup=doc(db,collectionName,key);
      if(!(await tx.get(followup)).exists())tx.set(followup,fields);
    }
    tx.update(ref,{status:'done',completedAt:serverTimestamp()});
    return true;
  });
}
