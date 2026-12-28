const project = 'black-iris-fleet-9c64e';
const owner = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
const fields = 'name imageUrl img category type fuelType fuel price seats transmission description desc fleetDiscounts sortOrder'.split(' ');
const headers = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};

function decode(v) {
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k,x])=>[k,decode(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('nullValue' in v) return null;
  return Object.values(v)[0];
}

export async function refresh(db) {
  const response = await fetch('https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents:runQuery',{
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({structuredQuery:{
      from:[{collectionId:'cars'}],
      select:{fields:fields.map(fieldPath=>({fieldPath}))},
      orderBy:[{field:{fieldPath:'sortOrder'},direction:'ASCENDING'}]
    }})
  });
  if (!response.ok) throw Error('Fleet unavailable');
  const rows = await response.json();
  if (!rows.length || rows.some(r=>r.error || !r.readTime)) throw Error('Incomplete fleet');
  const cars = rows.filter(r=>r.document).map(({document:d})=>({
    id:d.name.split('/').pop(),
    data:Object.fromEntries(fields.filter(k=>d.fields[k]).map(k=>[k,decode(d.fields[k])]))
  }));
  // An older, slower request must never overwrite a newer snapshot.
  const version = rows.at(-1).readTime.replace(/(?:\.(\d+))?Z$/,(_,f='')=>'.'+f.padEnd(9,'0')+'Z');
  await db.prepare('INSERT INTO fleet(id,version,cars) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET version=excluded.version,cars=excluded.cars WHERE excluded.version>fleet.version')
    .bind(version,JSON.stringify(cars)).run();
}

const bytes = s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const parse = s=>JSON.parse(new TextDecoder().decode(bytes(s)));
async function authorized(request) {
  try {
    const [a,b,c] = request.headers.get('Authorization').match(/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/).slice(1);
    const h=parse(a), p=parse(b), now=Date.now()/1000;
    if (h.alg!=='RS256'||p.aud!==project||p.iss!=='https://securetoken.google.com/'+project||
        p.sub!==owner||!(p.exp>now)||!(p.iat<=now+30)) return false;
    const {keys}=await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')).json();
    const key=await crypto.subtle.importKey('jwk',keys.find(k=>k.kid===h.kid),
      {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(c),new TextEncoder().encode(a+'.'+b));
  } catch { return false; }
}

export default {
  async scheduled(event,env) {
    // No scheduled Firestore reads until the first authenticated admin sync.
    const active=await env.DB.prepare('SELECT id FROM fleet WHERE id=1 AND active=1').first();
    if (active) await refresh(env.DB);
  },
  async fetch(request,env) {
    const path=new URL(request.url).pathname;
    const reply=status=>new Response(null,{status,headers});
    if (path==='/sync' && request.method==='OPTIONS') return new Response(null,{headers:{
      ...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization'
    }});
    if (path==='/sync' && request.method==='POST') {
      if (!await authorized(request)) return reply(403);
      await refresh(env.DB);
      await env.DB.prepare('UPDATE fleet SET active=1 WHERE id=1 AND active=0').run();
      return reply(204);
    }
    if (path!=='/cars' || request.method!=='GET') return reply(404);
    const row=await env.DB.prepare('SELECT version,cars FROM fleet WHERE id=1').first();
    if (!row || !(Date.parse(row.version)>Date.now()-35*60000)) return reply(503);
    return new Response(row.cars,{headers:{...headers,'Content-Type':'application/json'}});
  }
};
