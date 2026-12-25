const origin = 'https://www.blackiriscars.com';
const project = 'black-iris-fleet-9c64e';
const owner = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
const decode = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));

async function authorized(request) {
  try {
    const [head,body,sig,extra] = request.headers.get('Authorization').slice(7).split('.');
    const parse = v => JSON.parse(new TextDecoder().decode(decode(v)));
    const h=parse(head), p=parse(body), now=Date.now()/1000;
    if(extra!==undefined || h.alg!=='RS256' || p.sub!==owner || p.aud!==project ||
       p.iss!=='https://securetoken.google.com/'+project || !(p.exp>now && p.iat<=now+60)) return false;
    const {keys}=await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')).json();
    const jwk=keys.find(k=>k.kid===h.kid);
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(sig),new TextEncoder().encode(head+'.'+body));
  } catch {return false}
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
  if(!res.ok || !(await res.json()).id) throw Error('Phone delivery unconfirmed');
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
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
    const reply=(data,status=200)=>Response.json(data,{status,headers});
    if(req.headers.get('Origin')!==origin) return reply({},403);
    if(req.method==='OPTIONS') return reply({});
    if(req.method!=='POST'||!await authorized(req)) return reply({},403);
    try {
      const {action,events,topic}=await req.json();
      const state=await kv.get('schedule','json');
      if(action==='status') return reply({topic:state?.topic,enabled:!!state?.enabled,updated:state?.updated});
      if(!/^iris-[a-f0-9]{32}$/.test(topic)) return reply({},400);
      if(action==='test') await send(topic,'Test received. Your Black Iris phone connection works.');
      else if(action==='off' && state?.topic===topic) await kv.delete('schedule');
      else if(action==='sync' && Array.isArray(events) && events.length<=5000 &&
        events.every(e=>Array.isArray(e)&&e.length===4&&e.every(v=>typeof v==='string'&&v.length<=90))) {
        await kv.put('schedule',JSON.stringify({topic,events,enabled:true,updated:Date.now()}));
      } else return reply({},400);
      return reply({ok:true});
    } catch {return reply({},503)}
  }
};
