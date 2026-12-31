const project = 'black-iris-fleet-9c64e';
const owner = 'ruEXfn8iWaRTEqIVvRf5yeGU2jf1';
const fields = 'name imageUrl img category type fuelType fuel price seats transmission description desc fleetDiscounts sortOrder'.split(' ');
const headers = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};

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
    const {pathname:path}=new URL(request.url);
    const reply=status=>new Response(null,{status,headers});
    const editing=path==='/publish';
    if (editing && request.method==='OPTIONS') return new Response(null,{headers:{
      ...headers,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization, Content-Type'
    }});
    if (editing && request.method==='POST') {
      if (!await authorized(request)) return reply(403);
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
    if (path!=='/cars' || request.method!=='GET') return reply(404);
    const row=await env.DB.prepare('SELECT version,cars FROM fleet WHERE id=1').first();
    if (!row) return reply(503);
    return new Response(row.cars,{headers:{...headers,'Content-Type':'application/json',
      'Access-Control-Expose-Headers':'X-Fleet-Version','X-Fleet-Version':row.version}});
  }
};
