// One snapshot per device. Never save a raw response, credentials or private notes.
const marker='iris-offline-active-v1';
let active;
const fields=(row,names)=>Object.fromEntries(names.split(' ').filter(k=>['string','number','boolean'].includes(typeof row[k])).map(k=>[k,row[k]]));
// Reuse Admin's document readers. Never persist unrestricted Dell rows.
export function dashboardRows(rows,rights,day){
 const can=k=>rights===null||rights?.[k]?.includes('view');
 const saved=[];
 for(const [path,row] of rows){
  const type=path.split('/')[0];
  let keys;
  if(type==='admin_bookings'){
   if(can('bookings'))keys='clientName contractNumber start end location agent price amountReceived returned actualEnd vehicle carName extraAmount restPaid restPaidAt';
   else if(can('planning')||can('compare')||(can('today')&&row.start?.slice(0,10)<=day&&row.end?.slice(0,10)>=day))
    keys='start end returned actualEnd vehicle carName';
  }else if(type==='service_memos'){
   if(can('service'))keys='description dueDate until status type recurrence cost vehicle vehicleName';
   else if(can('planning')&&row.until&&row.status!=='done')keys='dueDate until status vehicle';
  }else if(type==='bank_transfers'&&can('bank'))keys='title date amount';
  else if(type==='general_expenses'&&can('expenses'))keys='title date amount vehicle';
  else if(type==='cars'&&can('inventory'))keys='name category price transmission seats status sortOrder fuelType imageUrl fleetDiscounts description';
  else if(/^admin_settings\/[^/]+\/vehicles\/[^/]+$/.test(path)&&
     ['vehicles','today','planning','bookings','service','expenses','compare'].some(can))keys='label plate removed codes';
  else if(/^admin_settings\/[^/]+\/finance\/allTime$/.test(path)&&can('finance'))
   keys='revenue received rest expenses transfers bookingsCount expensesCount transfersCount';
  if(!keys)continue;
  const data=fields(row,keys);
  if(path.endsWith('/vehicles/original')&&Array.isArray(row.codes)&&row.codes.every(v=>typeof v==='string'&&/^\d{5}$/.test(v)))data.codes=row.codes.slice();
  if(type==='admin_bookings'&&can('bookings')&&Number.isFinite(row.restPaidAt?.seconds))data.restPaidAt={seconds:row.restPaidAt.seconds};
  if(type==='cars'&&Array.isArray(row.fleetDiscounts))data.fleetDiscounts=row.fleetDiscounts.map(d=>fields(d,'days percent'));
  saved.push([path,data]);
 }
 return saved;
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
  const data={at:now.toISOString(),revision,permissions,rows:dashboardRows(rows,permissions,day),lang:lang()};
  write(key,data).then(()=>status(true)).catch(()=>status(false));
 });
}
export function hasCopy(){return Boolean(localStorageSafe())}
