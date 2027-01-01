// One snapshot per device. Never save a raw response, credentials or private notes.
const marker='iris-offline-active-v1';
let active;
const fields=(row,names)=>Object.fromEntries(names.split(' ').filter(k=>['string','number','boolean'].includes(typeof row[k])).map(k=>[k,row[k]]));
export function project(rows,rights,day){
 const can=k=>rights===null||rights?.[k]?.includes('view');
 const groups={};
 const names=new Map();
 for(const [path,v] of rows){
  if(/^admin_settings\/[^/]+\/vehicles\/[^/]+$/.test(path)){
   const title=[v.label,v.plate].filter(Boolean).join(' · ');
   if(title)names.set(path.split('/').pop(),title);
  }
 }
 function add(key,v){(groups[key]??=[]).push(v)}
 for(const [path,row] of rows){
  const type=path.split('/')[0],vehicle=names.get(row.vehicle)||row.carName||'';
  if(type==='admin_bookings'){
   if(can('bookings'))add('bookings',{...fields(row,'clientName contractNumber start end location agent price amountReceived returned actualEnd'),vehicle});
   else if(can('planning')||(can('today')&&row.start?.slice(0,10)<=day&&row.end?.slice(0,10)>=day))
    add('planning',{...fields(row,'start end returned actualEnd'),vehicle});
  }else if(type==='service_memos'){
   if(can('service'))add('service',{...fields(row,'description dueDate until status type recurrence cost'),vehicle});
   else if(can('planning')&&row.until&&row.status!=='done')add('planning',{start:row.dueDate,end:row.until,vehicle,maintenance:true});
  }else if(type==='general_expenses'&&can('expenses'))add('expenses',{...fields(row,'title date amount'),vehicle});
  else if(type==='bank_transfers'&&can('bank'))add('bank',fields(row,'title date amount'));
  else if(type==='cars'&&can('inventory'))add('inventory',fields(row,'name category price transmission seats status'));
  else if(path.includes('/vehicles/')&&can('vehicles')&&!row.removed&&(row.label||row.plate))add('vehicles',fields(row,'label plate'));
 }
 return groups;
}
function write(key,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('black-iris-view',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('copy');
  req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'));
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('copy','readwrite');
   tx.oncomplete=()=>{db.close();resolve()};
   tx.onabort=()=>{db.close();reject(Error('Storage unavailable'))};
   try{
    const store=tx.objectStore('copy');
    if(value){
     if(localStorage.getItem(marker)===key)store.put(value,key);
    }else if(key)store.delete(key);
    else if(!localStorage.getItem(marker))store.clear();
   }catch{tx.abort()}
  };
 });
}
export async function clearCopy(identity){
 const old=localStorageSafe();
 if(identity&&old&&!old.startsWith(identity+':'))return;
 active=null;
 try{localStorage.removeItem(marker)}catch{}
 await write(old,null).catch(()=>{});
}
function localStorageSafe(){try{return localStorage.getItem(marker)}catch{return null}}
export async function selectCopy(identity){
 let key=localStorageSafe();
 if(!key?.startsWith(identity+':')){
  await clearCopy();
  try{key=identity+':'+crypto.randomUUID();localStorage.setItem(marker,key)}catch{return}
 }
 active=key;
}
export function watchCopy(db,permissions,lang,status){
 const key=active;
 if(!key){status(false);return}
 db.observeCopy((rows,revision)=>{
  if(key!==active||key!==localStorageSafe())return;
  const now=new Date();
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Casablanca'}).format(now);
  const data={at:now.toISOString(),revision,groups:project(rows,permissions,day),lang:lang()};
  write(key,data).then(()=>status(true)).catch(()=>status(false));
 });
}
export function hasCopy(){return Boolean(localStorageSafe())}
