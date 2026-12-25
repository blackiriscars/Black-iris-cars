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
  let enabled=false, ready=false, tested=false, last='', timer, busy=false;
  const data={};
  function render(){
    el('phoneTopic').textContent=topic;
    el('phoneTest').disabled=!ready||busy;
    el('phoneEnable').disabled=!ready||busy||(!tested&&!enabled)||!data.bookings||!data.services;
    el('phoneEnable').textContent=enabled?'Sync now':'I received the test · Enable alerts';
    el('phoneOff').hidden=!enabled;
    el('phoneOff').disabled=busy;
    el('phoneMode').textContent=enabled?'Active · Every 5 minutes':'Setup · GitHub reminders still active';
  }
  async function request(action,events){
    const token=await user.getIdToken();
    const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({action,topic,events}),signal:AbortSignal.timeout(25000)});
    if(!r.ok) throw Error('Phone service '+r.status);
  }
  async function run(action){
    if(busy||!ready)return;
    busy=true;render();
    status.textContent='Connecting…';
    try{
      if(action==='test'){
        await request('test');
        tested=true;
        status.textContent='ntfy accepted the test. Check your iPhone before enabling.';
      }else if(action==='off'){
        await request('off');
        await setDoc(ref,{enabled:false,topic});
        enabled=false;tested=false;last='';
        status.textContent='Switched back to GitHub reminders.';
      }else{
        const events=eventsFor(data.bookings,data.services);
        await request('sync',events);
        if(!enabled) await setDoc(ref,{enabled:true,topic});
        enabled=true;
        last=JSON.stringify(events);
        status.textContent='Synced '+events.length+' events at '+new Date().toLocaleTimeString();
        el('phoneWarning').hidden=true;
      }
    }catch{
      status.textContent='Could not confirm the change. Check your connection and retry.';
      if(enabled||action==='sync')el('phoneWarning').hidden=false;
    }finally{
      busy=false;render();schedule();
    }
  }
  function schedule(){
    clearTimeout(timer);
    if(!enabled||busy||!data.bookings||!data.services)return;
    if(JSON.stringify(eventsFor(data.bookings,data.services))!==last)
      timer=setTimeout(()=>run('sync'),el('phoneWarning').hidden?1200:60000);
  }
  el('phoneOpen').onclick=()=>{render();dialog.showModal()};
  el('phoneTest').onclick=()=>run('test');
  el('phoneEnable').onclick=()=>run('sync');
  el('phoneOff').onclick=()=>run('off');
  el('phoneCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(topic);status.textContent='Topic copied.'}
    catch{status.textContent='Select and copy the topic above.'}
  };
  onSnapshot(ref,snap=>{
    const config=snap.data()||{};
    if(config.topic) topic=config.topic;
    enabled=config.enabled===true;
    ready=true;render();schedule();
  },()=>{status.textContent='Could not read settings. Check Firestore access.'});
  return (key,rows)=>{data[key]=rows;render();schedule()};
}
