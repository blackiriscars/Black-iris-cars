const {createHash}=require('node:crypto');
const topic = process.env.NTFY_TOPIC || "black-iris-secure-09"; 
function plan(now, bookings, services) {
  const day = now.toLocaleDateString('sv-SE');
  const morning = now.getHours() >= 9 && now.getHours() < 12;
  const alerts = new Map();
  function add(id, kind, value, label, maintenance=false) {
    if (!value) return;
    const date = new Date(value);
    if (!Number.isFinite(+date)) return;
    const mins = (date-now)/60000;
    const time = date.toTimeString().slice(0,5);
    const dateKey = date.toLocaleDateString('sv-SE');
    const detail = process.env.NTFY_TOPIC ? String(label||'').slice(0,120) : 'Check Admin';
    function emit(stage, title) {
      const key = createHash('sha256').update(JSON.stringify([id,kind,value,stage,stage==='daily'?day:''])).digest('hex');
      alerts.set(key, {key, message:title+' '+kind+' '+dateKey+' '+time+' — '+detail});
    }
    if (mins > -40 && mins <= 50) {
      emit(mins<0?'past':mins<=15?'now':'soon',mins<0?(kind==='Departure'?'Check departure':'Overdue'):mins<=15?'Now':'Soon');
    } else if (morning && mins>50 && (maintenance?mins<=2880:dateKey===day)) emit('daily','Daily');
  }
  for(const [id,b] of bookings) {
    if(b.returned) continue;
    add(id,'Departure',b.start,b.carName);
    add(id,'Return',b.end,b.carName);
  }
  for(const [id,s] of services) if(s.status!=='done') add(id,'Maintenance',s.dueDate,s.description,true);
  return [...alerts.values()];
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
async function run(){
  const admin=require('firebase-admin');
  const serviceAccount=JSON.parse(process.env.FIREBASE_KEY);
  admin.initializeApp({credential:admin.credential.cert(serviceAccount)});
  const db=admin.firestore();
  const rows=async query=>(await query.get()).docs.map(d=>[d.id,d.data()]);
  const bookings=await rows(db.collection('admin_bookings').where('returned','==',false));
  const services=await rows(db.collection('service_memos').where('status','!=','done'));
  const now=new Date();
  const ref=db.collection('_fleet_notifications').doc('receipts');
  const receipts=(await ref.get()).data()||{};
  for(const k of Object.keys(receipts)) if(receipts[k]<Date.now()-4*86400000) delete receipts[k];
  let failures=0, sent=0;
  for(const {key,message} of plan(now,bookings,services)){
    if(receipts[key]) continue;
    try { await send(message); }
    catch(e){console.error(/^ntfy HTTP \d+$/.test(e.message)?e.message:'Delivery unconfirmed');failures++;continue;}
    receipts[key]=Date.now();
    await ref.set(receipts);
    sent++;
  }
  console.log('Fleet check complete. Confirmed deliveries:',sent);
  if(failures) process.exitCode=1;
}
module.exports={plan,send};
if(require.main===module) run().catch(e=>{console.error('Fleet check failed',Number.isInteger(e.code)?e.code:e.name);process.exitCode=1});
