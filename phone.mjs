const url='https://iris-phone-reminders.gamihanas0.workers.dev/';
function detail(value,limit) {
  const text=String(value||'').replace(/[\s\u0000-\u001f]+/g,' ').trim();
  return text.length>limit?Array.from(text).slice(0,limit-1).join('')+'…':text;
}

export function eventsFor(bookings,services) {
  const rows=[];
  const vehicles=new Map();
  for(const b of bookings){
    if(b.vehicle && b.carName && (!vehicles.has(b.vehicle)||b.start>vehicles.get(b.vehicle).start))
      vehicles.set(b.vehicle,b);
  }
  function add(id,kind,value,label){
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value))return;
    const when=value.slice(0,16);
    if(Date.parse(when+'Z')<Date.now()-86400000)return;
    rows.push([id,kind,when,label]);
  }
  for(const b of bookings) if(!b.returned){
    const label=[detail(b.carName,42),detail(b.clientName,36),detail(b.location,48)].filter(Boolean).join(' · ');
    add(b.id,'Pickup',b.start,label||'See booking');
    add(b.id,'Return',b.end,label||'See booking');
  }
  for(const t of services) if(t.status!=='done'){
    const car=t.vehicleName||vehicles.get(t.vehicle)?.carName;
    const label=[detail(car,42),detail(t.description,96)].filter(Boolean).join(' · ');
    add(t.id,'Maintenance',t.dueDate,label||'See task');
  }
  return rows.sort((a,b)=>a[2].localeCompare(b[2])||a[0].localeCompare(b[0]));
}

export function phoneAlerts(user,ref,{onSnapshot,setDoc}){
  const el=id=>document.getElementById(id);
  const dialog=el('phoneDialog'), status=el('phoneStatus');
  let enabled=false,ready=false,last='',timer,busy=false;
  let attempts=0, syncedAt=0, issue='', configured=false;
  const data={};
  const renderPush=appNotifications(dialog,request,()=>enabled);
  const online=()=>navigator.onLine!==false;
  const complete=()=>ready && data.bookings && data.services;
  const rows=()=>eventsFor(data.bookings,data.services);
  const dirty=()=>complete() && JSON.stringify(rows())!==last;

  function render(){
    renderPush();
    el('phoneEnable').disabled=!complete()||busy||!online();
    el('phoneEnable').textContent=enabled?'Sync now':'Enable schedule sync';
    el('phoneMode').textContent=enabled?'Schedule · Every 5 minutes':configured?'Schedule sync is off':'Checking settings…';
    const saved='The last synced schedule stays in the cloud.';
    let message;
    if(!online())message='This device is offline. '+(enabled?saved+' Updates resume when connected.':'Reconnect to manage phone alerts.');
    else if(!ready)message='Waiting for the Dell. '+(enabled?saved:'');
    else if(!enabled)message='Enable schedule sync to set up app alerts.';
    else if(!complete())message='Waiting for booking and task changes to reach the Dell. '+saved;
    else if(issue)message=issue+' Retrying automatically. '+saved;
    else if(dirty())message='Updating the cloud schedule…';
    else message='Schedule synced. This device can go offline.';
    el('phoneConnection').textContent=message;
    el('phoneLast').textContent=syncedAt && enabled?'Last confirmed sync · '+new Date(syncedAt).toLocaleString('en-GB',{timeZone:'Africa/Casablanca',dateStyle:'medium',timeStyle:'short'})+' (Morocco)':'';
  }

  async function request(action,events,retry=true,subscription){
    const token=await user.getIdToken(!retry);
    const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action,events,subscription}),signal:AbortSignal.timeout(25000),keepalive:action==='sync' && JSON.stringify(events).length<12000});
    if(r.status===403 && retry)return request(action,events,false,subscription);
    const result=await r.json();
    if(!r.ok||!result.ok){
      const messages={
        inactive:'Sync your cloud schedule first and retry in a minute.',
        device:'This push service is unsupported. Use your iPhone Home Screen app.',
        delivery:'App test was not confirmed ('+(result.code||'connection failed')+'). Reopen and retry.',
        auth:'Session rejected. Sign out and sign in with the admin account.',
        firebase:'Firebase verification temporarily unavailable.',
      };
      throw Object.assign(Error(),{display:messages[result.error]||'Phone service error '+r.status+'.'});
    }
    return result;
  }

  async function sync(automatic=false){
    if(busy||!ready||!online()||!complete())return;
    clearTimeout(timer);
    busy=true;render();
    if(!automatic)status.textContent='Connecting…';
    try{
      const events=rows();
      const result=await request('sync',events);
      if(!enabled && !automatic)await setDoc(ref,{enabled:true},{merge:true});
      last=JSON.stringify(events);
      syncedAt=result.updated||Date.now();
      issue='';attempts=0;
      if(!automatic)status.textContent='Cloud schedule saved.';
    }catch(error){
      const reason=error.display||'Could not confirm the update.';
      if(enabled){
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
    if (!attempts) { void sync(true); return; }
    const delay=Math.min(120000,3000*2**Math.min(attempts-1,6));
    timer=setTimeout(()=>sync(true),delay);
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
    else if(enabled && dirty())sync(true);
  });
  el('phoneEnable').onclick=()=>sync();
  render();
  onSnapshot(ref,{includeMetadataChanges:true},snap=>{
    const config=snap.data()||{};
    ready=!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites;
    if(ready){
      if(!configured||enabled!==!!config.enabled){
        last='';issue='';
      }
      enabled=config.enabled===true;
      configured=true;
    }
    render();schedule();
  },()=>{ready=false;render();status.textContent='Could not read settings. Check the Dell connection.'});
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
    if(!isEnabled())return 'Enable schedule sync first.';
    if(!supported)return active?'Black Iris delivery is active on your registered device.':'Open the Home Screen app on iOS 16.4 or later to set up alerts.';
    if(Notification.permission==='denied')return 'Allow notifications for Black Iris in iPhone Settings, then reopen the app.';
    if(here)return 'This device receives reminders directly.';
    return active?'Another device is active. Confirm a test to replace it.':'Allow notifications and confirm the Black Iris test to start reminders.';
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
    if(here){note.textContent='Test sent. This device is already active.';return}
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
    if(!window.confirm('Pause all Black Iris notifications?'))return;
    await request('appOff');
    active=here=false;pending=null;
    note.textContent='App alerts paused. Send a test to reconnect.';
  });
  return render;
}
