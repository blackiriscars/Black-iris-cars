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

// Compatibility for an admin tab opened before the zero-read release.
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

// Only the fields used in the public catalogue may leave the Worker.
function catalogue(cars) {
  if (!Array.isArray(cars)) throw new Error('Expected cars');
  const ids=new Set();
  return cars.map(({id,data})=>{
    if (typeof id!=='string'||!id||ids.has(id)||!Object.hasOwn(data,'sortOrder')) throw new Error('Invalid listing');
    ids.add(id);
    const row={};
    for (const key of fields) {
      if (!Object.hasOwn(data,key)) continue;
      const value=data[key];
      if (key==='fleetDiscounts' && Array.isArray(value)) {
        row[key]=value.map(({days,percent})=>({days:Number(days),percent:Number(percent)}));
      } else if (value===null || ['string','number','boolean'].includes(typeof value)) {
        row[key]=value;
      } else throw new Error('Unexpected field');
    }
    return {id,data:row};
  }).sort((a,b)=>a.data.sortOrder-b.data.sortOrder || (a.id<b.id?-1:1));
}

export default {
  async fetch(request,env) {
    const {pathname:path,searchParams}=new URL(request.url);
    const reply=status=>new Response(null,{status,headers});
    const editing=['/publish','/begin','/sync'].includes(path);
    if (editing && request.method==='OPTIONS') return new Response(null,{headers:{
      ...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization, Content-Type'
    }});
    if (editing && request.method==='POST') {
      if (!await authorized(request)) return reply(403);
      if (path==='/publish') {
        const raw=await request.text();
        if (raw.length>1500000) return reply(413);
        let base,cars;
        try {
          const body=JSON.parse(raw);
          base=body.base;
          if (typeof base!=='string' || !base) return reply(400);
          cars=JSON.stringify(catalogue(body.cars));
        } catch { return reply(400); }
        // A late request may only replace the version the admin just compared.
        const version=new Date().toISOString()+'-'+crypto.randomUUID();
        const result=await env.DB.prepare('UPDATE fleet SET version=?,cars=? WHERE id=1 AND version=?')
          .bind(version,cars,base).run();
        return reply(result.meta.changes===1 ? 204 : 409);
      }
      // Previous versions of admin.html send only a change notice.
      const edit=searchParams.get('edit');
      if (!/^[0-9a-f-]{36}$/.test(edit || '')) return reply(400);
      if (path==='/sync') await refresh(env.DB);
      return reply(204);
    }
    if (path!=='/cars' || request.method!=='GET') return reply(404);
    const row=await env.DB.prepare('SELECT version,cars FROM fleet WHERE id=1').first();
    if (!row) return reply(503);
    return new Response(row.cars,{headers:{...headers,'Content-Type':'application/json',
      'Access-Control-Expose-Headers':'X-Fleet-Version','X-Fleet-Version':row.version}});
  }
};
