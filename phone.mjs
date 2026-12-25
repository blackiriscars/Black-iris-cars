const url='https://iris-phone-reminders.gamihanas0.workers.dev/';
function model(value) {
  const match=String(value||'').match(/\b(?:Clio(?: [45])?|Sandero|Logan|P208|208|i10|i20|Duster|Tucson|Captur|Sportage|Picanto|Kangoo|Megane|Golf|Corolla|Yaris)\b/i);
  if(!match) return 'Check Admin';
  const m=match[0].toLowerCase();
  if(/^p?208$/.test(m)) return 'Peugeot 208';
  if(/^i[12]0$/.test(m)) return 'Hyundai '+m;
  return m[0].toUpperCase()+m.slice(1);
}
function task(value) {
  const type=/vidange|oil change/i.test(value)?'Oil change':
    /pneu|tire|tyre/i.test(value)?'Tires':
    /frein|brake/i.test(value)?'Brakes':'Maintenance';
  return type+' — '+model(value);
}

export function eventsFor(bookings,services) {
  const rows=[];
  function add(id,kind,value,label){
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value))return;
    const when=value.slice(0,16);
    if(Date.parse(when+'Z')<Date.now()-86400000)return;
    rows.push([id,kind,when,label]);
  }
  for(const b of bookings) if(!b.returned){
    add(b.id,'Pickup',b.start,model(b.carName));
    add(b.id,'Return',b.end,model(b.carName));
  }
  for(const t of services) if(t.status!=='done')add(t.id,'Maintenance',t.dueDate,task(t.description));
  return rows.sort((a,b)=>a[2].localeCompare(b[2])||a[0].localeCompare(b[0]));
}

export function phoneAlerts(user,ref,{onSnapshot,setDoc}){
  const el=id=>document.getElementById(id);
  const dialog=el('phoneDialog'), status=el('phoneStatus');
  let topic='iris-'+crypto.randomUUID().replaceAll('-','');
  let enabled=false,ready=false,tested=false,last='',timer,busy=false;
  let attempts=0, syncedAt=0, issue='', configured=false;
  const data={};
  const renderPush=appNotifications(dialog,request,()=>enabled);
  const online=()=>navigator.onLine!==false;
  const complete=()=>ready && data.bookings && data.services;
  const rows=()=>eventsFor(data.bookings,data.services);
  const dirty=()=>complete() && JSON.stringify(rows())!==last;

  function render(){
    renderPush();
    el('phoneTopic').textContent=topic;
    el('phoneTest').disabled=!ready||busy||!online();
    el('phoneEnable').disabled=!complete()||busy||!online()||(!tested&&!enabled);
    el('phoneEnable').textContent=enabled?'Sync now':'I received the test · Enable alerts';
    el('phoneOff').hidden=!enabled;
    el('phoneOff').disabled=!ready||busy||!online();
    el('phoneMode').textContent=enabled?'Cloud reminders · Every 5 minutes':configured?'Setup · GitHub reminders still active':'Checking settings…';
    const saved='Saved reminders continue in the cloud.';
    let message;
    if(!online())message='This device is offline. '+(enabled?saved+' Updates resume when connected.':'Reconnect to manage phone alerts.');
    else if(!ready)message='Waiting for Firebase. '+(enabled?saved:'');
    else if(!enabled)message='Subscribe in ntfy and test before switching on cloud reminders.';
    else if(!complete())message='Waiting for booking and task changes to reach Firebase. '+saved;
    else if(issue)message=issue+' Retrying automatically. '+saved;
    else if(dirty())message='Updating the cloud schedule…';
    else message='Schedule synced. This device can go offline.';
    el('phoneConnection').textContent=message;
    el('phoneLast').textContent=syncedAt && enabled?'Last confirmed sync · '+new Date(syncedAt).toLocaleString('en-GB',{timeZone:'Africa/Casablanca',dateStyle:'medium',timeStyle:'short'})+' (Morocco)':'';
  }

  async function request(action,events,retry=true,subscription){
    const token=await user.getIdToken(!retry);
    const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action,topic,events,subscription}),signal:AbortSignal.timeout(25000),keepalive:action==='sync' && JSON.stringify(events).length<12000});
    if(r.status===403 && retry)return request(action,events,false,subscription);
    const result=await r.json();
    if(!r.ok||!result.ok){
      const messages={
        inactive:'Sync your cloud schedule first and retry in a minute.',
        device:'This push service is unsupported. Use your iPhone Home Screen app.',
        delivery:'App test was not confirmed ('+(result.code||'connection failed')+'). Reopen and retry.',
        auth:'Session rejected. Sign out and sign in with the admin account.',
        firebase:'Firebase verification temporarily unavailable.',
        ntfy:'ntfy did not confirm the test ('+(result.code||'connection failed')+').'
      };
      throw Object.assign(Error(),{display:messages[result.error]||'Phone service error '+r.status+'.'});
    }
    return result;
  }

  async function run(action,automatic=false){
    if(busy||!ready||!online()||(action==='sync'&&!complete()))return;
    clearTimeout(timer);
    busy=true;render();
    if(!automatic)status.textContent='Connecting…';
    try{
      if(action==='test'){
        await request('test');
        tested=true;
        status.textContent='ntfy accepted the test. Check your iPhone.';
      }else if(action==='off'){
        await request('off');
        await setDoc(ref,{enabled:false,topic});
        enabled=false;tested=false;last='';syncedAt=0;
        status.textContent='Switched back to GitHub reminders.';
      }else{
        const events=rows();
        const result=await request('sync',events);
        if(!enabled && !automatic)await setDoc(ref,{enabled:true,topic});
        last=JSON.stringify(events);
        syncedAt=result.updated||Date.now();
        issue='';attempts=0;
        if(!automatic)status.textContent='Cloud schedule saved.';
      }
    }catch(error){
      const reason=error.display||'Could not confirm the update.';
      if(action==='sync' && enabled){
        last='';attempts++;issue=reason;
        if(!automatic)status.textContent='';
      }else status.textContent=reason+' Please try again.';
    }finally{
      busy=false;render();schedule();
    }
  }

  function schedule(){
    clearTimeout(timer);
    if(!enabled||busy||!online()||!dirty())return;
    const delay=attempts?Math.min(120000,3000*2**Math.min(attempts-1,6)):250;
    timer=setTimeout(()=>run('sync',true),delay);
  }
  function resume(){
    attempts=0;
    if(online()&&syncedAt && Date.now()-syncedAt>30*60000)last='';
    render();schedule();
  }
  window.addEventListener('online',resume);
  window.addEventListener('offline',()=>{clearTimeout(timer);render()});
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)resume();
    else if(enabled && dirty())run('sync',true);
  });
  el('phoneTest').onclick=()=>run('test');
  el('phoneEnable').onclick=()=>run('sync');
  el('phoneOff').onclick=()=>run('off');
  el('phoneCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(topic);status.textContent='Topic copied.'}
    catch{status.textContent='Select and copy the topic above.'}
  };
  render();
  onSnapshot(ref,{includeMetadataChanges:true},snap=>{
    const config=snap.data()||{};
    ready=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;
    if(ready){
      if(config.topic && config.topic!==topic){topic=config.topic;tested=false;last=''}
      if(!config.topic)setDoc(ref,{topic},{merge:true}).catch(()=>{status.textContent='Could not save the setup topic.'});
      if(!configured||enabled!==!!config.enabled){
        el('phoneSetup').open=!config.enabled;
        last='';issue='';
      }
      enabled=config.enabled===true;
      configured=true;
    }
    render();schedule();
  },()=>{ready=false;render();status.textContent='Could not read settings. Check Firestore access.'});
  return (key,values)=>{data[key]=values;render();schedule()};
}

const applicationServerKey='BCBP-Sba2MboGTsR-93IK3lYbhBPVOxy_HG5xUvU3M4qsqCzdF39VsDf_-2cVLTp251H9x1AQ_liiULV19xRXF4';
function appNotifications(dialog,request,isEnabled){
  const test=document.getElementById('pushTest');
  const confirm=document.getElementById('pushConfirm');
  const off=document.getElementById('pushOff');
  const note=document.getElementById('pushStatus');
  const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
  const supported=installed && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let registration, subscription, pending, active=false, here=false, busy=false;
  function render(){
    test.hidden=!registration||!isEnabled()||Notification.permission==='denied';
    test.textContent=pending?'Resend test':here?'Send Black Iris test':'Enable & send test';
    confirm.hidden=!pending;
    off.hidden=!active;
    for(const b of [test,confirm,off])b.disabled=busy;
  }
  function describe(){
    if(!isEnabled())return 'Turn on cloud reminders first.';
    if(!supported)return (active?'Black Iris delivery is on. ':'')+'Open the Home Screen app on iOS 16.4 or later to set up this iPhone.';
    if(Notification.permission==='denied')return 'Allow notifications for Black Iris in iPhone Settings, then reopen the app.';
    if(here)return 'This device receives reminders directly. Keep ntfy subscribed as a backup.';
    return active?'Another device is active. Confirm a test to replace it.':'Allow notifications and check for a Black Iris test. ntfy stays active until you confirm.';
  }
  async function run(fn){
    if(busy)return;
    busy=true;render();
    try{await fn()}
    catch(e){
      note.textContent=e.name==='NotAllowedError'?'Allow notifications in iPhone Settings, then reopen the app.':
        e.display||'Could not connect to app notifications. Reopen the Home Screen app and try again.';
    }finally{busy=false;render()}
  }
  const refresh=()=>run(async()=>{
    if(supported){
      registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,10000))]);
      subscription=await registration.pushManager.getSubscription();
    }
    const state=await request('appStatus',undefined,true,subscription);
    active=state.active;here=state.here;
    note.textContent=describe();
  });
  new MutationObserver(()=>{if(dialog.open&&!pending)refresh()}).observe(dialog,{attributes:true,attributeFilter:['open']});
  if(dialog.open)refresh();
  test.onclick=()=>run(async()=>{
    pending=null;
    note.textContent='Sending a test…';
    // iOS requires subscribe to run directly from the permission button tap.
    if(!subscription){
      const key=Uint8Array.from(atob(applicationServerKey.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
      subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    }
    await request('appTest',undefined,true,subscription);
    pending=subscription;
    note.textContent='Only confirm if the Black Iris test appeared on this device.';
  });
  confirm.onclick=()=>run(async()=>{
    if(!pending)return;
    await request('appEnable',undefined,true,pending);
    active=here=true;pending=null;
    note.textContent=describe();
  });
  off.onclick=()=>run(async()=>{
    await request('appOff');
    active=here=false;pending=null;
    note.textContent='Reminders now go to ntfy.';
  });
  return render;
}
