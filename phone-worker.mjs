import {buildPushPayload} from './webpush-lib.mjs';
const origins = new Set(['https://www.blackiriscars.com','https://blackiriscars.com']);
const project = 'black-iris-fleet-9c64e';
const owner = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
// Validate Firebase ID tokens locally using Google's rotating public keys.
const keyUrl='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
function bytes(s) {
  const base=s.replace(/-/g,'+').replace(/_/g,'/');
  return Uint8Array.from(atob(base.padEnd(Math.ceil(base.length/4)*4,'=')),c=>c.charCodeAt(0));
}
function parse(s){return JSON.parse(new TextDecoder().decode(bytes(s)))}
function importKey(jwk){return crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify'])}
async function signingKeys(kv,refresh=false,github=false){
  const key=github?'github-keys':'firebase-keys';
  const url=github?'https://token.actions.githubusercontent.com/.well-known/jwks':keyUrl;
  const now=Date.now();
  const cache=await kv.get(key,'json');
  if(cache?.expires>now+(refresh?300000:0))return cache.keys;
  const response=await fetch(url,{headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('keys-'+response.status);
  const {keys}=await response.json();
  if(!keys?.length)throw Error('no-keys');
  await Promise.all(keys.map(importKey));
  const age=Number(response.headers.get('age')||0);
  const ttl=Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1]||300)-age;
  if(ttl<=0)throw Error('expired-keys');
  if(ttl>=60)await kv.put(key,JSON.stringify({keys,expires:now+ttl*1000}),{expirationTtl:ttl});
  return keys;
}
async function authorized(request,kv,github=false){
  const match=/^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(request.headers.get('Authorization')||'');
  if(!match)return false;
  const [,head,body,sig]=match;
  let h,p,signature;
  try {h=parse(head);p=parse(body);signature=bytes(sig)}catch{return false}
  const now=Date.now()/1000;
  if(h?.alg!=='RS256'||!h.kid||!Number.isFinite(p?.exp)||!Number.isFinite(p.iat)||p.exp<=now||p.iat>now+60)return false;
  if(github){
    const repo='blackiriscars/Black-iris-cars';
    if(p.iss!=='https://token.actions.githubusercontent.com'||p.aud!=='https://iris-phone-reminders.gamihanas0.workers.dev/reconcile'||
       p.repository_id!=='1086076998'||p.repository!==repo||p.ref!=='refs/heads/main'||
       p.workflow_ref!==repo+'/.github/workflows/fleet-reminders.yml@refs/heads/main'||
       !['schedule','push','workflow_dispatch'].includes(p.event_name)||p.iat<now-300||p.nbf>now+60)return false;
  }else if(p.aud!==project||p.iss!=='https://securetoken.google.com/'+project||p.sub!==owner)return false;
  const keys=await signingKeys(kv,false,github);
  const jwk=keys.find(k=>k.kid===h.kid && k.alg==='RS256' && k.use==='sig');
  if(!jwk)return false;
  return crypto.subtle.verify(algorithm,await importKey(jwk),signature,new TextEncoder().encode(head+'.'+body));
}

function localTime(now) {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Casablanca',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const t=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return t.year+'-'+t.month+'-'+t.day+'T'+t.hour+':'+t.minute;
}

export function plan(now,events) {
  const local=localTime(now), day=local.slice(0,10), time=local.slice(11);
  const out=[], summary=[];
  for(const [id,kind,when,label] of events) {
    const mins=(Date.parse(when+'Z')-Date.parse(local+'Z'))/60000;
    const line=when.slice(11)+' '+kind+' · '+label;
    if(kind==='Maintenance'?mins>=0 && mins<=2880:when.startsWith(day))
      summary.push(kind==='Maintenance'?when.slice(0,10)+' '+line:line);
    if(mins>50 || mins<=-40 || !Number.isFinite(mins)) continue;
    const stage=mins<0?'past':mins<=15?'now':'soon';
    const title=stage==='past'?(kind==='Pickup'?'Check pickup':kind+' overdue'):kind+' '+stage;
    out.push([id+kind+when+stage,title+' · '+when.replace('T',' ')+' · '+label]);
  }
  if(time>='09:00' && time<'12:00') {
    const list=summary.sort().slice(0,24);
    if(summary.length>24) list.push('More in the admin panel');
    out.unshift(['daily-'+day,'Daily summary · '+day+'\n'+(list.join('\n')||'No pickups, returns or upcoming maintenance.')]);
  }
  return out;
}

async function send(topic,message) {
  // Workers supports manual redirects. Reject 3xx below without forwarding the topic.
  const request=new Request('https://ntfy.sh/'+topic,{method:'POST',redirect:'manual',
    headers:{Title:'Black Iris Fleet',Priority:'high',Tags:'car'},body:message,signal:AbortSignal.timeout(12000)});
  const res=await fetch(request);
  if(!res.ok || !(await res.json().catch(()=>null))?.id) throw Object.assign(Error('Phone delivery unconfirmed'),{httpStatus:res.status});
}

function validEvents(events){
  return Array.isArray(events) && events.length<=5000 &&
    events.every(e=>Array.isArray(e)&&e.length===4&&e.every(v=>typeof v==='string'&&v.length<=90));
}

// The backup job can refresh events only. It cannot enable alerts, change the
// destination, send a test, or read the owner's schedule.
async function reconcile(req,kv){
  if(req.method!=='POST'||!await authorized(req,kv,true))return new Response(null,{status:403});
  const {events,started}=await req.json();
  if(!validEvents(events)||!Number.isFinite(started)||started>Date.now()+30000||started<Date.now()-300000)
    return new Response(null,{status:400});
  const state=await kv.get('schedule','json');
  if(!state?.enabled||state.updated>=started)return Response.json({ok:true,skipped:true});
  // Store separately so a concurrent browser write always takes precedence.
  await kv.put('backup',JSON.stringify({events,started}));
  return Response.json({ok:true});
}

// One confirmed Home Screen subscription per owner, separate from schedule updates.
function validSubscription(s){
  try {
    const url=new URL(s.endpoint);
    return ['https://web.push.apple.com','https://fcm.googleapis.com','https://updates.push.services.mozilla.com'].includes(url.origin)
      && !url.username && !url.password && url.pathname.length>1 && s.endpoint.length<4096
      && /^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh) && /^[A-Za-z0-9_-]{22}$/.test(s.keys.auth);
  }catch{return false}
}

async function sendPush(subscription,message,secret,ttl=1800){
  if(!validSubscription(subscription)||!secret)throw Error('App push unavailable');
  const payload=await buildPushPayload({data:message,options:{ttl,urgency:'high'}},subscription,JSON.parse(secret));
  const res=await fetch(new Request(subscription.endpoint,{
    ...payload,redirect:'manual',signal:AbortSignal.timeout(12000)
  }));
  if(!res.ok)throw Object.assign(Error('App delivery rejected'),{httpStatus:res.status});
}

async function appAction(action,subscription,kv,secret,reply){
  if(action==='appStatus'){
    const current=await kv.get('app-device','json');
    return reply({ok:true,active:!!current,here:!!current && current.endpoint===subscription?.endpoint});
  }
  if(action==='appOff'){
    await kv.delete('app-device');
    return reply({ok:true});
  }
  if(!validSubscription(subscription))return reply({error:'device'},400);
  const device={endpoint:subscription.endpoint,keys:{auth:subscription.keys.auth,p256dh:subscription.keys.p256dh}};
  if(action==='appTest'){
    try{await sendPush(device,'Test notification from Black Iris Cars. Return to Phone alerts to confirm.',secret,120)}
    catch(e){return reply({error:'delivery',code:e.httpStatus||0},502)}
    return reply({ok:true});
  }
  if(action==='appEnable'){
    const schedule=await kv.get('schedule','json');
    if(!schedule?.enabled)return reply({error:'inactive'},409);
    await kv.put('app-device',JSON.stringify(device));
    return reply({ok:true});
  }
  return reply({},400);
}

async function deliver(kv,topic,message,secret){
  const device=await kv.get('app-device','json');
  if(device){
    try {await sendPush(device,message,secret);return}
    catch(error){
      if([404,410].includes(error.httpStatus))await kv.delete('app-device');
    }
  }
  await send(topic,message);
}

export async function check(kv,now,secret) {
  const state=await kv.get('schedule','json');
  if(!state?.enabled) return;
  const backup=await kv.get('backup','json');
  const pending=plan(now,backup?.started>state.updated?backup.events:state.events);
  if(!pending.length) return;
  const receipts=await kv.get('receipts','json')||{};
  for(const k of Object.keys(receipts)) if(receipts[k]<+now-3*86400000) delete receipts[k];
  const fresh=pending.filter(([key])=>!receipts[key]);
  if(!fresh.length) return;
  const lines=fresh.map(x=>x[1]).join('\n');
  await deliver(kv,state.topic,lines.length>1100?lines.slice(0,1050)+'\nMore in the admin panel':lines,secret);
  for(const [key] of fresh) receipts[key]=+now;
  await kv.put('receipts',JSON.stringify(receipts));
}

export default {
  async scheduled(_,env) {
    await Promise.all([check(env.ALERTS,new Date(),env.IRIS_VAPID),signingKeys(env.ALERTS,true).catch(async error=>{
      const reason=/^(keys-\d+|no-keys|expired-keys)$/.test(error.message)?error.message:error.name;
      await env.ALERTS.put('key-refresh-error',JSON.stringify({reason,time:Date.now()}),{expirationTtl:600});
    })]);
  },
  async fetch(req,{ALERTS:kv,IRIS_VAPID}) {
    if(new URL(req.url).pathname==='/reconcile')return reconcile(req,kv);
    const origin=req.headers.get('Origin');
    if(!origins.has(origin)) return new Response(null,{status:403});
    const headers={'Vary':'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
    const reply=(data,status=200)=>Response.json(data,{status,headers});
    if(req.method==='OPTIONS') return reply({});
    if(req.method!=='POST') return reply({},405);
    try {
      if(!await authorized(req,kv)) return reply({error:'auth'},403);
    } catch {return reply({error:'firebase'},503)}
    try {
      const {action,events,topic,subscription}=await req.json();
      if(action?.startsWith('app'))return await appAction(action,subscription,kv,IRIS_VAPID,reply);
      if(action==='test' && /^iris-[a-f0-9]{32}$/.test(topic)){
        try {await send(topic,'Black Iris phone alerts · Test notification');}
        catch(e){return reply({error:'ntfy',code:e.httpStatus||0},502)}
        return reply({ok:true});
      }
      const state=await kv.get('schedule','json');
      if(action==='status') return reply({topic:state?.topic,enabled:!!state?.enabled,updated:state?.updated});
      if(!/^iris-[a-f0-9]{32}$/.test(topic)) return reply({},400);
      if(action==='off' && state?.topic===topic) await kv.delete('schedule');
      else if(action==='sync' && validEvents(events)) {
        const updated=Date.now();
        await kv.put('schedule',JSON.stringify({topic,events,enabled:true,updated}));
        return reply({ok:true,updated});
      } else return reply({},400);
      return reply({ok:true});
    } catch {return reply({},503)}
  }
};
