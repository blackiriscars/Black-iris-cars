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
  const cutoff = Date.now() - 120000;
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
  // Recover abandoned edits only after a fresh read, never on a failed query.
  await db.prepare('DELETE FROM fleet_edits WHERE started < ?').bind(cutoff).run();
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
    await refresh(env.DB);
  },
  async fetch(request,env) {
    const {pathname:path,searchParams}=new URL(request.url);
    const reply=status=>new Response(null,{status,headers});
    const editing=path==='/sync' || path==='/begin';
    if (editing && request.method==='OPTIONS') return new Response(null,{headers:{
      ...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization'
    }});
    if (editing && request.method==='POST') {
      if (!await authorized(request)) return reply(403);
      const edit=searchParams.get('edit');
      if (!/^[0-9a-f-]{36}$/.test(edit || '')) return reply(400);
      if (path==='/begin') {
        await env.DB.prepare('INSERT OR REPLACE INTO fleet_edits(edit,started) VALUES(?,?)').bind(edit,Date.now()).run();
      } else {
        await refresh(env.DB);
        await env.DB.prepare('DELETE FROM fleet_edits WHERE edit=?').bind(edit).run();
      }
      return reply(204);
    }
    if (path!=='/cars' || request.method!=='GET') return reply(404);
    const row=await env.DB.prepare('SELECT version,cars FROM fleet WHERE id=1 AND NOT EXISTS (SELECT 1 FROM fleet_edits)').first();
    if (!row || !(Date.parse(row.version)>Date.now()-35*60000)) return reply(503);
    return new Response(row.cars,{headers:{...headers,'Content-Type':'application/json'}});
  }
};
