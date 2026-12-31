import assert from 'node:assert/strict';
import {plan,check} from './phone-worker.mjs';
import {eventsFor} from './phone.mjs';
Date.now=()=>Date.parse('2026-06-01T00:00Z');
const events=eventsFor([{id:'A',carName:'Clio 5 12345',clientName:'Sam',location:'Rabat',vehicle:'v1',privateBox:'hidden',start:'2026-06-02T09:45',end:'2026-06-02T11:00'},
  {id:'B',returned:true,start:'2026-06-02T10:00'}],
  [{id:'C',vehicle:'v1',description:'Oil change',dueDate:'2026-06-03T12:00'}]);
assert.equal(events.length,3);
assert.doesNotMatch(JSON.stringify(events),/hidden/);
assert.equal(events[0][3],'Clio 5 12345 · Sam · Rabat');
assert.equal(events[2][3],'Clio 5 12345 · Oil change');
const at=t=>new Date('2026-06-02T'+t+'Z');
assert.equal(plan(at('07:59'),[]).length,0);
assert.match(plan(at('08:00'),events)[0][1],/Pickup.*Sam.*Rabat\n.*Return.*\n.*Maintenance tomorrow/);
assert.match(plan(at('08:00'),events)[1][1],/Pickup in 45 min/);
assert.match(plan(at('08:30'),events)[1][1],/Pickup in 15 min/);
assert.match(plan(at('10:01'),events).at(-1)[1],/Return overdue/);
assert.equal(plan(new Date('2026-03-01T08:00Z'),[]).length,0);
assert.equal(plan(new Date('2026-03-01T09:00Z'),[]).length,1);
const tasks=eventsFor([],[
  {id:'open',description:'Replace tires',dueDate:'2026-06-13T19:00'},
  {id:'done',description:'Paid',dueDate:'2026-06-13T12:00',status:'done'}
]);
assert.equal(tasks.length,1);
for(let d=2;d<=14;d++){
  const summary=plan(new Date(Date.UTC(2026,5,d,8)),tasks)[0][1];
  assert.equal(summary.includes('Replace tires'),d>=3 && d<=13);
  if(d===3)assert.match(summary,/10 days.*13\/06 19:00/);
}
assert.doesNotMatch(plan(at('08:00'),[['early','Maintenance','2026-06-02T08:59','Past task']])[0][1],/Past task/);
const store={schedule:{enabled:false,events}};
const kv={get:k=>store[k],put:(k,v)=>store[k]=JSON.parse(v)};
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
let token,lookups=0;
global.fetch=async url=>{
  if(typeof url==='string' && url.startsWith('https://www.googleapis.com/')){
    lookups++;
    return Response.json({keys:[jwk]},{headers:{'Cache-Control':'public, max-age=3600'}});
  }
  throw Error('Unexpected network request');
};
for(const origin of ['https://www.blackiriscars.com','https://blackiriscars.com']){
  const run=method=>worker.fetch(new Request('https://example.test/',{method,
    headers:{Origin:origin,Authorization:'Bearer '+token},
    body:method==='POST'?JSON.stringify({action:'appStatus'}):undefined}),{ALERTS:kv});
  assert.equal((await run('OPTIONS')).headers.get('Access-Control-Allow-Origin'),origin);
  token=await issue({...claims,sub:'other'});
  assert.equal((await run('POST')).status,403);
  token=await issue({...claims,exp:now-1});
  assert.equal((await run('POST')).status,403);
  token=await issue(claims);
  assert.equal((await run('POST')).status,200);
}

assert.equal(lookups,1);
console.log('Phone access tests passed');

assert.equal((await worker.fetch(new Request('https://example.test/reconcile',{method:'POST'}),{ALERTS:kv})).status,404);
store.schedule={enabled:true,updated:Date.now(),events};
store.backup={started:Date.now()+10000,events:[]};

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
delete store.receipts;
result=503;
await assert.rejects(check(kv,at('08:00'),secret),err=>err.httpStatus===503);
assert.equal(store.receipts,undefined);
assert.ok(store['app-device']);
result=410;
await check(kv,at('08:05'),secret);
assert.equal(store['app-device'],undefined);
await check(kv,at('08:10'),secret);
assert.deepEqual(deliveries,['app','app','app','app']);
console.log('App delivery, deduplication, retry and expired subscription passed');
