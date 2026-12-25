async function reconcile(db){
  const {eventsFor}=await import('./phone.mjs');
  const started=Date.now();
  const [bookings,tasks]=await Promise.all([
    db.collection('admin_bookings').select('start','end','carName','returned','vehicle','clientName','location').get(),
    db.collection('service_memos').select('dueDate','description','status','vehicle','vehicleName').get()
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
  console.log('Phone schedule checked. Delivery is handled by the app scheduler.');
}

async function run(){
  const admin=require('firebase-admin');
  const serviceAccount=JSON.parse(process.env.FIREBASE_KEY);
  admin.initializeApp({credential:admin.credential.cert(serviceAccount)});
  const db=admin.firestore();
  const phone=await db.collection('_fleet_notifications').doc('phone').get();
  if(phone.data()?.enabled===true) await reconcile(db);
}
module.exports={reconcile};
if(require.main===module) run().catch(e=>{console.error('Fleet check failed',Number.isInteger(e.code)?e.code:e.name);process.exitCode=1});
