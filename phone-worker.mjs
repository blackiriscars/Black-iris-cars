const origins = new Set(['https://www.blackiriscars.com','https://blackiriscars.com']);
const project = 'black-iris-fleet-9c64e';
const owner = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
// Firebase validates the ID token. Only the original owner's account may use the service.
const lookup='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyDo3yc_pj5vavuWDzOfm5QX1KURnqcF0vs';
async function authorized(request) {
  const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(request.headers.get('Authorization')||'');
  if(!match)return false;
  const idToken=match[1];
  const res=await fetch(lookup,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({idToken}),signal:AbortSignal.timeout(10000)});
  const data=await res.json();
  if(!res.ok){
    if(['INVALID_ID_TOKEN','TOKEN_EXPIRED','USER_NOT_FOUND','USER_DISABLED'].includes(data.error?.message))return false;
    throw Error('Firebase unavailable');
  }
  const user=data.users?.[0];
  if(!user||user.disabled||user.localId!==owner)return false;
  const payload=idToken.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  const claims=JSON.parse(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')));
  return claims.aud===project && claims.iss==='https://securetoken.google.com/'+project && claims.sub===owner;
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
  const res=await fetch('https://ntfy.sh/'+topic,{method:'POST',redirect:'error',
    headers:{Title:'Black Iris Fleet',Priority:'high',Tags:'car'},body:message,signal:AbortSignal.timeout(12000)});
  if(!res.ok || !(await res.json()).id) throw Object.assign(Error('Phone delivery unconfirmed'),{httpStatus:res.status});
}

export async function check(kv,now) {
  const state=await kv.get('schedule','json');
  if(!state?.enabled) return;
  const pending=plan(now,state.events);
  if(!pending.length) return;
  const receipts=await kv.get('receipts','json')||{};
  for(const k of Object.keys(receipts)) if(receipts[k]<+now-3*86400000) delete receipts[k];
  const fresh=pending.filter(([key])=>!receipts[key]);
  if(!fresh.length) return;
  const lines=fresh.map(x=>x[1]).join('\n');
  await send(state.topic,lines.length>1100?lines.slice(0,1050)+'\nMore in the admin panel':lines);
  for(const [key] of fresh) receipts[key]=+now;
  await kv.put('receipts',JSON.stringify(receipts));
}

export default {
  async scheduled(_,env) {await check(env.ALERTS,new Date())},
  async fetch(req,{ALERTS:kv}) {
    const origin=req.headers.get('Origin');
    if(!origins.has(origin)) return new Response(null,{status:403});
    const headers={'Vary':'Origin','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
    const reply=(data,status=200)=>Response.json(data,{status,headers});
    if(req.method==='OPTIONS') return reply({});
    if(req.method!=='POST') return reply({},405);
    try {
      if(!await authorized(req)) return reply({error:'auth'},403);
    } catch {return reply({error:'firebase'},503)}
    try {
      const {action,events,topic}=await req.json();
      if(action==='test' && /^iris-[a-f0-9]{32}$/.test(topic)){
        try {await send(topic,'Black Iris phone alerts · Test notification');}
        catch(e){return reply({error:'ntfy',code:e.httpStatus||0},502)}
        return reply({ok:true});
      }
      const state=await kv.get('schedule','json');
      if(action==='status') return reply({topic:state?.topic,enabled:!!state?.enabled,updated:state?.updated});
      if(!/^iris-[a-f0-9]{32}$/.test(topic)) return reply({},400);
      if(action==='off' && state?.topic===topic) await kv.delete('schedule');
      else if(action==='sync' && Array.isArray(events) && events.length<=5000 &&
        events.every(e=>Array.isArray(e)&&e.length===4&&e.every(v=>typeof v==='string'&&v.length<=90))) {
        await kv.put('schedule',JSON.stringify({topic,events,enabled:true,updated:Date.now()}));
      } else return reply({},400);
      return reply({ok:true});
    } catch {return reply({},503)}
  }
};
