// Persist only the current staff sign-in. Permissions always come from the Dell.
// Conditional deletion prevents a stale tab from clearing a newer sign-in.
const lifetime = 8 * 60 * 60 * 1000;
function stored(change) {
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('iris-staff',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('login');
    open.onerror=open.onblocked=()=>reject(Error('Device storage unavailable'));
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('login','readwrite');
      const store=tx.objectStore('login'), read=store.get('current');
      let value;
      read.onsuccess=()=>{
        const old=read.result;
        value=change(old);
        if(value!==old){
          if(value)store.put(value,'current');
          else store.delete('current');
        }
      };
      tx.oncomplete=()=>{db.close();resolve(value)};
      tx.onabort=()=>{db.close();reject(Error('Device storage unavailable'))};
    };
  }).catch(()=>null);
}
export const remember=token=>stored(()=>({token,until:Date.now()+lifetime}));
export const forget=token=>stored(old=>!token||old?.token===token?undefined:old);
export async function resume(request){
  const saved=await stored(old=>old?.until>Date.now()?old:undefined);
  if(!saved?.token)return null;
  try{
    const account=await request('/staff',{action:'check'},'Staff '+saved.token);
    if(!account?.id||!account.permissions)throw Error('Cannot confirm staff access.');
    const current=await stored(old=>old);
    if(current?.token!==saved.token)return null;
    return {...account,token:saved.token};
  }catch(error){
    if(error.status!==401)throw error;
    await forget(saved.token);
    return null;
  }
}
