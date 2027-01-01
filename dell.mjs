// Use the original Admin's document interface with one revision per Dell transaction.
const meta = Object.freeze({fromCache:false,hasPendingWrites:false});
const stamp = Symbol('server time');
export const serverTimestamp = () => stamp;
export class Timestamp {
  constructor(ms) {
    const n=typeof ms==='string' ? Date.parse(ms) : ms;
    if(!Number.isFinite(n)) throw Error('Unexpected date from Dell');
    this.seconds=Math.floor(n/1000);
    this.nanoseconds=Math.round((n-this.seconds*1000)*1e6);
  }
  toMillis(){return this.seconds*1000+this.nanoseconds/1e6}
  toDate(){return new Date(this.toMillis())}
  valueOf(){return this.toMillis()}
}
export const collection=(db,...names)=>({db,path:names.join('/'),id:names.at(-1)});
export function doc(base,...names){
  const parent=base.db?base:collection(base,...names.slice(0,-1));
  const id=names.at(-1)??crypto.randomUUID();
  return {db:parent.db,parent,id,path:parent.path+'/'+id};
}
export const query=(source,...tests)=>({...source,tests});
export const orderBy=key=>row=>Object.hasOwn(row,key);
export const where=(key,op,value)=>row=>{
  if(!Object.hasOwn(row,key))return false;
  const x=row[key];
  switch(op){
    case '>':return x>value;
    case '>=':return x>=value;
    case '<':return x<value;
    case '==':return x===value;
    case '!=':return x!==value;
    default:throw Error('Unsupported filter');
  }
};
function snapshot(ref,rows){
  if(ref.parent){
    const row=rows.get(ref.path);
    return {id:ref.id,ref,metadata:meta,exists:()=>!!row,data:()=>row};
  }
  const docs=[];
  for(const [path,row] of rows){
    const cut=path.lastIndexOf('/');
    if(path.slice(0,cut)===ref.path && (ref.tests||[]).every(test=>test(row)))
      docs.push(snapshot(doc(ref,path.slice(cut+1)),rows));
  }
  return {docs,metadata:meta,forEach:f=>docs.forEach(f),docChanges:()=>docs};
}
export function readOnlyDatabase(entries){
  const rows=new Map(entries);
  return {
    read:ref=>snapshot(ref,rows),
    refresh:async()=>{},
    watch({ref,next,fail}){
      let active=true;
      Promise.resolve().then(()=>active&&next(snapshot(ref,rows))).catch(fail);
      return ()=>{active=false};
    },
    async transact(){throw Error('Offline · Read only')}
  };
}
export function connect(auth,url){
  const listeners=new Set();
  let observer;
  function notify(){
    if(observer&&revision!==null){
      try{observer(rows,revision)}catch{console.warn('Offline copy unavailable')}
    }
  }
  function observeCopy(fn){observer=fn;notify()}
  let rows=new Map(), revision=null, pending, timer;
  async function request(path,body){
    if(auth.staff)return auth.staff({action:path.slice(1),...body});
    const user=auth.currentUser;
    if(!user)throw Error('Sign in again.');
    const res=await fetch(url+path,{
      method:body?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',
      headers:{Authorization:'Bearer '+await user.getIdToken(),...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(25000)
    });
    if(user!==auth.currentUser)throw Error('Account changed.');
    if(res.status===409)throw Error('Records changed on another device. Reopen the record and try again.');
    if(!res.ok)throw Object.assign(Error('Dell unavailable. Check the connection and reload.'),{status:res.status});
    return res.json();
  }
  function publish(l){
    const snap=snapshot(l.ref,rows);
    const value=JSON.stringify(l.ref.parent?snap.data():snap.docs.map(d=>[d.id,d.data()]));
    if(l.ready && l.value===value)return;
    const previous=l.value;
    l.ready=true;l.value=value;
    if(!l.ref.parent && previous!==undefined && !snap.docs.length)
      snap.docChanges=()=>[{type:'removed'}];
    Promise.resolve().then(()=>listeners.has(l)&&l.next(snap)).catch(l.fail);
  }
  function receive(data){
    if(!Number.isSafeInteger(data.revision)||!Array.isArray(data.rows))throw Error('Invalid Dell response.');
    if(revision!==null && data.revision<=revision)return;
    const copy=new Map();
    for(const {path,fields,times} of data.rows){
      for(const key of times)if(fields[key]!=null)fields[key]=new Timestamp(fields[key]);
      copy.set(path,fields);
    }
    rows=copy;revision=data.revision;
    listeners.forEach(publish);notify();
  }
  function refresh(){
    if(!pending)pending=(async()=>{
      if(revision===null||(await request('/revision')).revision!==revision)receive(await request('/snapshot'));
    })().finally(()=>{pending=null});
    return pending;
  }
  function watch(l){
    listeners.add(l);
    if(revision!==null)publish(l);
    else refresh().catch(l.fail);
    if(!timer)timer=setInterval(()=>{
      if(!document.hidden)refresh().then(()=>window.dispatchEvent(new Event('iris-sync-ok')),()=>window.dispatchEvent(new Event('iris-sync-failed')));
    },15000);
    return ()=>{listeners.delete(l);if(!listeners.size){clearInterval(timer);timer=null}};
  }
  // Keep simultaneous saves in this tab in order. Cross-device conflicts
  // still go through the Dell's revision check and require a fresh edit.
  let queue=Promise.resolve();
  function transact(fn){
    const task=queue.then(()=>commit(fn));
    queue=task.catch(()=>{});
    return task;
  }
  async function commit(fn){
    if(revision===null)await refresh();
    const version=revision, base=rows, changes=[];
    function change(ref,mode,values={}){
      const fields={},times=[];
      for(const [k,v] of Object.entries(values)){
        if(v===stamp){times.push(k);fields[k]=null}
        else {if(v===undefined)throw Error('Missing value');fields[k]=v}
      }
      changes.push({path:ref.path,mode,fields,times});
    }
    const result=await fn({
      get:async ref=>snapshot(ref,base),
      set:(ref,fields,opts)=>change(ref,opts?.merge?'merge':'set',fields),
      update:(ref,fields)=>change(ref,'update',fields),delete:ref=>change(ref,'delete')
    });
    if(changes.length){
      try{receive(await request('/apply',{revision:version,changes}))}
      catch(e){await refresh().catch(()=>{});throw e}
    }
    return result;
  }
  return {watch,transact,refresh,observeCopy,read:ref=>snapshot(ref,rows)};
}
export function onSnapshot(ref,...callbacks){
  if(typeof callbacks[0]!=='function')callbacks.shift();
  const [next,fail=console.error]=callbacks;
  return ref.db.watch({ref,next,fail});
}
export const runTransaction=(db,fn)=>db.transact(fn);
export const setDoc=(ref,data,opts)=>ref.db.transact(tx=>tx.set(ref,data,opts));
export const updateDoc=(ref,data)=>ref.db.transact(tx=>tx.update(ref,data));
export const deleteDoc=ref=>ref.db.transact(tx=>tx.delete(ref));
export async function addDoc(source,data){
  const ref=doc(source);await setDoc(ref,data);return ref;
}
export function writeBatch(db){
  const ops=[];
  return {set:(...a)=>ops.push(tx=>tx.set(...a)),update:(...a)=>ops.push(tx=>tx.update(...a)),
    delete:ref=>ops.push(tx=>tx.delete(ref)),commit:()=>db.transact(tx=>ops.forEach(f=>f(tx)))};
}
export async function getDocsFromServer(ref){await ref.db.refresh();return ref.db.read(ref)}
export async function getCountFromServer(ref){
  const {docs}=await getDocsFromServer(ref);
  return {data:()=>({count:docs.length})};
}
