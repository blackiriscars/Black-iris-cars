const {createHash}=require('node:crypto');
const topic = process.env.NTFY_TOPIC || "black-iris-secure-09"; 
// Only known model and task names go to the shared channel.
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
function plan(now, bookings, services, lastCheck=+now) {
  const since=Math.max(lastCheck,+now-86400000);
  const noon=new Date(now).setHours(12,0,0,0);
  const local=d=>d.toLocaleDateString('sv-SE');
  const day=local(now);
  const morning=now.getHours()>=9 && (now.getHours()<12 || since<noon);
  const sections={Departure:[],Return:[],Maintenance:[]};
  const alerts=[];
  function add(id,kind,value,label) {
    if(!value) return;
    const date=new Date(value);
    if(!Number.isFinite(+date)) return;
    const mins=(date-now)/60000;
    const time=date.toTimeString().slice(0,5);
    const dateKey=local(date);
    const service=kind==='Maintenance';
    const detail=service?task(label):model(label);
    if(morning && (service ? mins>=0 && mins<=2880 : dateKey===day)){
      sections[kind].push((service?dateKey+' ':'')+time+' — '+detail);
    }
    // Recover missed events after a delayed scheduled run, using the same past receipt.
    if(mins>50 || (mins<=-40 && +date<since)) return;
    const index=mins<0?2:mins<=15?1:0;
    const stage=['soon','now','past'][index];
    const title={
      Departure:['Pickup soon','Pickup now','Check pickup'],
      Return:['Return soon','Return now','Return overdue'],
      Maintenance:['Maintenance soon','Maintenance now','Maintenance overdue']
    }[kind][index];
    const key=createHash('sha256').update(JSON.stringify([id,kind,value,stage,''])).digest('hex');
    alerts.push({key,message:title+' — '+dateKey+' '+time+' — '+detail});
  }
  for(const [id,b] of bookings){
    if(b.returned) continue;
    add(id,'Departure',b.start,b.carName);
    add(id,'Return',b.end,b.carName);
  }
  for(const [id,s] of services) if(s.status!=='done')add(id,'Maintenance',s.dueDate,s.description);
  if(morning){
    function group(title,rows){
      const lines=rows.sort().slice(0,12);
      if(rows.length>12)lines.push('+'+(rows.length-12)+' more — Check Admin');
      return title+' ('+rows.length+')\n'+(lines.join('\n')||'None');
    }
    const message=['☀️ BLACK IRIS — Daily Summary • '+day,
      group('🚗 Pickups',sections.Departure),
      group('🔑 Returns',sections.Return),
      group('🔧 Maintenance within 48h',sections.Maintenance),
      '✅ Have a great day!'].join('\n\n');
    alerts.unshift({key:'daily-'+day,message});
  }
  return alerts;
}
async function send(message, post=fetch) {
  const headers = {Title:'Black Iris Fleet',Priority:'high',Tags:'car'};
  if(process.env.NTFY_TOKEN && process.env.NTFY_TOPIC) headers.Authorization='Bearer '+process.env.NTFY_TOKEN;
  const response=await post('https://ntfy.sh/'+encodeURIComponent(topic),{
    method:'POST',headers,body:message,redirect:'error',signal:AbortSignal.timeout(15000)
  });
  if(!response.ok) throw Error('ntfy HTTP '+response.status);
  const receipt=await response.json();
  if(!receipt.id || receipt.event!=='message') throw Error('Missing ntfy receipt');
}
async function reconcile(db){
  const {eventsFor}=await import('./phone.mjs');
  const started=Date.now();
  const [bookings,tasks]=await Promise.all([
    db.collection('admin_bookings').select('start','end','carName','returned').get(),
    db.collection('service_memos').select('dueDate','description','status').get()
  ]);
  const rows=snap=>snap.docs.map(d=>({...d.data(),id:d.id}));
  const events=eventsFor(rows(bookings),rows(tasks));
  const endpoint='https://iris-phone-reminders.gamihanas0.workers.dev/reconcile';
  const url=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
  url.searchParams.set('audience',endpoint);
  const identity=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
  if(!identity.ok)throw Error('GitHub identity unavailable');
  const {value}=await identity.json();
  const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+value,'Content-Type':'application/json'},
    body:JSON.stringify({events,started})});
  if(!res.ok){console.error('Schedule repair failed:',res.status);throw Error('Schedule repair failed')}
  console.log('Phone schedule checked. No duplicate reminders sent.');
}

async function run(){
  const admin=require('firebase-admin');
  const serviceAccount=JSON.parse(process.env.FIREBASE_KEY);
  admin.initializeApp({credential:admin.credential.cert(serviceAccount)});
  const db=admin.firestore();
  const phone=await db.collection('_fleet_notifications').doc('phone').get();
  if(phone.data()?.enabled===true) {
    await reconcile(db);
    return;
  }
  const rows=async query=>(await query.get()).docs.map(d=>[d.id,d.data()]);
  const bookings=await rows(db.collection('admin_bookings').where('returned','==',false));
  const services=await rows(db.collection('service_memos').where('status','!=','done'));
  const now=new Date();
  const ref=db.collection('_fleet_notifications').doc('receipts');
  const receipts=(await ref.get()).data()||{};
  for(const k of Object.keys(receipts)) if(receipts[k]<Date.now()-4*86400000) delete receipts[k];
  let failures=0, sent=0;
  for(const {key,message} of plan(now,bookings,services,receipts.lastCheck)){
    if(receipts[key]) continue;
    try { await send(message); }
    catch(e){console.error(/^ntfy HTTP \d+$/.test(e.message)?e.message:'Delivery unconfirmed');failures++;continue;}
    receipts[key]=Date.now();
    await ref.set(receipts);
    sent++;
  }
  console.log('Fleet check complete. Confirmed deliveries:',sent);
  if(failures) process.exitCode=1;
  else await ref.set({...receipts,lastCheck:+now});
}
module.exports={plan,send};
if(require.main===module) run().catch(e=>{console.error('Fleet check failed',Number.isInteger(e.code)?e.code:e.name);process.exitCode=1});
