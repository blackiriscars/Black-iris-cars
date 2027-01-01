// Loaded only by the cached copy of the real Admin shell.
import {readOnlyDatabase} from './dell.mjs?v=roles6';
import {offlineEmployee} from './access.mjs?v=12';
export const ownerUid = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
export const auth={currentUser:null};
const marker='iris-offline-active-v1';
const readKey=()=>{try{return localStorage.getItem(marker)}catch{return null}};
const key=readKey();
function load(){
 return new Promise((resolve,reject)=>{
  if(!key)return reject(Error('No saved account'));
  const req=indexedDB.open('black-iris-view',1);
  req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'));
  req.onupgradeneeded=()=>req.transaction.abort();
  req.onsuccess=()=>{
   const db=req.result;
   try{
    const get=db.transaction('copy').objectStore('copy').get(key);
    get.onsuccess=()=>resolve(get.result);
    get.onerror=()=>reject(get.error);
   }catch(error){reject(error)}finally{db.close()}
  };
 });
}
const retry=()=>location.replace('./admin.html');
export function unavailable(){
 const panel=document.getElementById('sessionCheck');
 panel.textContent='Open Admin once while connected to sync this device. ';
 const button=document.createElement('button');
 button.textContent='Retry';button.onclick=retry;panel.append(button);panel.hidden=false;
 document.getElementById('login-screen').classList.remove('restoring','hidden');
}
function check(){
 if(!key||key!==readKey()){document.body.replaceChildren();retry()}
}
window.addEventListener('storage',check);
window.addEventListener('pageshow',event=>{if(event.persisted)retry()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&key)check()});
window.addEventListener('online',retry);
history.replaceState(null,'','./admin.html');
const copy=await load().catch(()=>null);
const id=key?.split(':')[0];
const owner=id==='owner'&&copy?.permissions===null;
const staff=id?.startsWith('staff-')&&copy?.permissions&&typeof copy.permissions==='object';
if(!Array.isArray(copy?.rows)||key!==readKey()||(!owner&&!staff)){
 unavailable();
 throw Error('A current offline copy is required');
}
export const employee=owner?null:offlineEmployee(id.slice(6),copy.permissions);
export const db=readOnlyDatabase(copy.rows);
export const message=({fr:'Hors ligne · Lecture seule',ar:'غير متصل · للقراءة فقط'})[copy.lang]||'Offline · Read only';
document.title+=' · '+message;
const when=new Date(copy.at).toLocaleString(copy.lang||'en');
const notice=document.getElementById('offlineNotice');
notice.textContent=message+' · '+when;
notice.style.pointerEvents='none';
notice.hidden=false;
setTimeout(()=>{notice.hidden=true},3200);
document.getElementById('desktopTitle').title=notice.textContent;
const changes=['returned','new','cancel','deleteVehicle','planBooking','bookFree','edit','pay','unpay','phoneSettings'];
const blocked=changes.map(action=>'[data-do="'+action+'"]').concat([
 'a[href*="admin.html?open="]','[onclick*="delete"]','[onclick*="edit"]',
 '[onclick*="markServiceDone"]','[onclick*="handleLogout"]','#newVehicle','#linkGoogle','#setupFile'
]).join(',');
function prevent(event){
 event.preventDefault();
 event.stopImmediatePropagation();
 alert(message+' · '+when);
}
document.addEventListener('click',event=>{if(event.target.closest(blocked))prevent(event)},true);
document.addEventListener('submit',event=>{if(event.target.method!=='dialog')prevent(event)},true);

// A Dell outage need not produce a browser "online" event. Keep the current
// view usable while a separate page checks for a live authenticated response.
let probe,deadline,next;
function finish(){
 clearTimeout(deadline);
 probe?.remove();probe=null;
 clearTimeout(next);
 next=setTimeout(reconnect,15000);
}
function reconnect(){
 if(probe||document.hidden||!navigator.onLine||readKey()!==key)return;
 probe=document.createElement('iframe');
 probe.hidden=true;
 probe.title='Admin connection check';
 probe.src='./admin-reconnect.html';
 deadline=setTimeout(finish,35000);
 document.body.append(probe);
}
window.addEventListener('message',event=>{
 if(!probe||event.origin!==location.origin||event.source!==probe.contentWindow)return;
 if(event.data==='iris-ready'&&readKey()===key&&!document.hidden){
  // Avoid a reload loop if the revision service works but full records fail.
  try{sessionStorage.setItem('iris-reconnect-time',String(Date.now()))}catch{}
  retry();
 }else if(event.data==='iris-unavailable')finish();
});
let delay=15000;
try{delay=Math.max(delay,Math.min(120000,120000+Number(sessionStorage.getItem('iris-reconnect-time'))-Date.now()))}catch{}
next=setTimeout(reconnect,delay);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconnect()});
