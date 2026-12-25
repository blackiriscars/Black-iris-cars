import assert from 'node:assert/strict';
import {plan,check} from './phone-worker.mjs';
import {eventsFor} from './phone.mjs';
Date.now=()=>Date.parse('2026-06-01T00:00Z');
const events=eventsFor([{id:'A',carName:'Clio 5 12345',clientName:'private',start:'2026-06-02T09:45',end:'2026-06-02T11:00'},
  {id:'B',returned:true,start:'2026-06-02T10:00'}],
  [{id:'C',description:'Oil change Clio 5 confidential',dueDate:'2026-06-03T12:00'}]);
assert.equal(events.length,3);
assert.doesNotMatch(JSON.stringify(events),/12345|confidential|private/);
const at=t=>new Date('2026-06-02T'+t+'Z');
assert.equal(plan(at('07:59'),[]).length,0);
assert.match(plan(at('08:00'),events)[0][1],/Pickup.*Clio 5\n.*Return.*\n.*Maintenance/);
assert.match(plan(at('08:00'),events)[1][1],/Pickup soon/);
assert.match(plan(at('08:30'),events)[1][1],/Pickup now/);
assert.match(plan(at('10:01'),events).at(-1)[1],/Return overdue/);
assert.equal(plan(new Date('2026-03-01T08:00Z'),[]).length,0);
assert.equal(plan(new Date('2026-03-01T09:00Z'),[]).length,1);
let sent=0;
global.fetch=async()=>{sent++;return Response.json({id:'receipt'})};
const store={schedule:{enabled:true,events,topic:'mock'}};
const kv={get:k=>store[k],put:(k,v)=>store[k]=JSON.parse(v)};
await check(kv,at('08:00'));
await check(kv,at('08:05'));
assert.equal(sent,1);
store.schedule.enabled=false;
await check(kv,at('08:30'));
assert.equal(sent,1);
console.log('Phone reminder tests passed');

// Exercise both browser origins and the Firebase-to-ntfy handoff with mock services.
const worker=(await import('./phone-worker.mjs')).default;
const uid='ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
const project='black-iris-fleet-9c64e';
const now=Math.floor(Date.now()/1000);
const claims={sub:uid,aud:project,iss:'https://securetoken.google.com/'+project,iat:now,exp:now+3600};
const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const pair=await crypto.subtle.generateKey({...alg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test',use:'sig'};
const enc=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function issue(data){
  const raw=enc({alg:'RS256',kid:'test'})+'.'+enc(data);
  const sig=await crypto.subtle.sign(alg,pair.privateKey,new TextEncoder().encode(raw));
  return raw+'.'+Buffer.from(sig).toString('base64url');
}
let token,calls=0,lookups=0;
global.fetch=async url=>{
  if(typeof url==='string' && url.startsWith('https://www.googleapis.com/')){
    lookups++;
    return Response.json({keys:[jwk]},{headers:{'Cache-Control':'public, max-age=3600'}});
  }
  assert.ok(url instanceof Request);
  assert.equal(url.redirect,'manual');
  assert.equal(url.method,'POST');
  assert.ok(url.url.startsWith('https://ntfy.sh/iris-'));
  calls++;
  return Response.json({id:'test'});
};
for(const origin of ['https://www.blackiriscars.com','https://blackiriscars.com']){
  const run=method=>worker.fetch(new Request('https://example.test/',{method,
    headers:{Origin:origin,Authorization:'Bearer '+token},
    body:method==='POST'?JSON.stringify({action:'test',topic:'iris-'+'a'.repeat(32)}):undefined}),{ALERTS:kv});
  assert.equal((await run('OPTIONS')).headers.get('Access-Control-Allow-Origin'),origin);
  token=await issue({...claims,sub:'other'});
  assert.equal((await run('POST')).status,403);
  token=await issue({...claims,exp:now-1});
  assert.equal((await run('POST')).status,403);
  token=await issue(claims);
  assert.equal((await run('POST')).status,200);
}
assert.equal(calls,2);
assert.equal(lookups,1);
console.log('Phone access tests passed');

for(const status of [302,429,503]){
  global.fetch=async()=>new Response(null,{status});
  await assert.rejects(check(kvForRetry(),at('08:00')),err=>err.httpStatus===status);
}
function kvForRetry(){
  return {get:key=>key==='schedule'?{enabled:true,events,topic:'mock'}:null,
    put:()=>assert.fail('Failed deliveries must not be marked sent')};
}

// A GitHub repair may update an existing schedule only, with a dedicated identity.
const repo='blackiriscars/Black-iris-cars';
const endpoint='https://iris-phone-reminders.gamihanas0.workers.dev/reconcile';
const identity={iat:now,exp:now+180,iss:'https://token.actions.githubusercontent.com',
  aud:endpoint,repository_id:'1086076998',repository:repo,ref:'refs/heads/main',
  workflow_ref:repo+'/.github/workflows/fleet-reminders.yml@refs/heads/main',event_name:'schedule'};
global.fetch=async url=>{
  assert.equal(url,'https://token.actions.githubusercontent.com/.well-known/jwks');
  return Response.json({keys:[jwk]});
};
async function repair(changes={},started=Date.now()){
  const jwt=await issue({...identity,...changes});
  return worker.fetch(new Request(endpoint,{method:'POST',headers:{Authorization:'Bearer '+jwt},
    body:JSON.stringify({started,events,topic:'different',enabled:true})}),{ALERTS:kv});
}
assert.equal((await repair({ref:'refs/heads/not-main'})).status,403);
assert.equal((await repair({workflow_ref:'other'})).status,403);
assert.equal((await repair({aud:'other'})).status,403);
assert.equal((await (await repair()).json()).skipped,true);
store.schedule={enabled:true,topic:'mock',updated:Date.now()-5000,events:[]};
assert.equal((await (await repair({},Date.now()-10000)).json()).skipped,true);
assert.equal(store.backup,undefined);
assert.equal((await repair()).status,200);
assert.deepEqual(store.backup.events,events);
assert.equal(store.schedule.topic,'mock');
delete store.receipts;
let alerts=[];
global.fetch=async r=>{alerts.push(await r.text());return Response.json({id:'mock'})};
await check(kv,at('08:00'));
assert.match(alerts[0],/Clio 5/);
delete store.receipts;
store.schedule.updated=Date.now()+100;
await check(kv,at('08:00'));
assert.doesNotMatch(alerts[1],/Clio 5/);
console.log('Schedule repair tests passed');

// Exercise direct delivery with disposable keys, without contacting a real device.
const ec={name:'ECDSA',namedCurve:'P-256'};
const vapid=await crypto.subtle.generateKey(ec,true,['sign','verify']);
const rawKey=async k=>Buffer.from(await crypto.subtle.exportKey('raw',k)).toString('base64url');
const secret=JSON.stringify({publicKey:await rawKey(vapid.publicKey),
  privateKey:(await crypto.subtle.exportKey('jwk',vapid.privateKey)).d,subject:'mailto:test@example.org'});
const recipient=await crypto.subtle.generateKey({...ec,name:'ECDH'},true,['deriveBits']);
const subscription={endpoint:'https://web.push.apple.com/test',
  keys:{p256dh:await rawKey(recipient.publicKey),auth:Buffer.alloc(16).toString('base64url')}};
const appToken=await issue(claims);
const appRequest=(action,device=subscription)=>worker.fetch(new Request('https://example.org/',{
  method:'POST',headers:{Origin:'https://www.blackiriscars.com',Authorization:'Bearer '+appToken},
  body:JSON.stringify({action,subscription:device})}),{ALERTS:kv,IRIS_VAPID:secret});
const deliveries=[];
let result=201;
global.fetch=async request=>{
  if(request.url.startsWith('https://ntfy.sh/')){
    deliveries.push('ntfy');
    return Response.json({id:'mock'});
  }
  assert.equal(request.url,subscription.endpoint);
  assert.equal(request.headers.get('Content-Encoding'),'aes128gcm');
  assert.match(request.headers.get('Authorization'),/^vapid /);
  assert.equal((await request.arrayBuffer()).byteLength,4096);
  deliveries.push('app');
  return new Response(null,{status:result});
};
kv.delete=async key=>delete store[key];
assert.equal((await appRequest('appTest',{...subscription,endpoint:'https://example.com/test'})).status,400);
assert.equal((await appRequest('appTest')).status,200);
assert.equal(store['app-device'],undefined);
assert.equal((await appRequest('appEnable')).status,200);
assert.equal((await (await appRequest('appStatus')).json()).here,true);
delete store.receipts;
await check(kv,at('08:00'),secret);
await check(kv,at('08:05'),secret);
assert.deepEqual(deliveries,['app','app']);
result=410;
delete store.receipts;
await check(kv,at('08:00'),secret);
assert.equal(store['app-device'],undefined);
assert.deepEqual(deliveries,['app','app','app','ntfy']);
console.log('App delivery, deduplication and expired subscription fallback passed');
