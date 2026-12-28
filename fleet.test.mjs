function fixture(){
  return Array.from({length:16},(_,i)=>({document:{name:'cars/'+i,fields:{
    sortOrder:{integerValue:String(i)},name:{stringValue:'Car '+i},privateNote:{stringValue:'omit'},
    price:{doubleValue:250},fleetDiscounts:{arrayValue:{values:[{mapValue:{fields:{days:{integerValue:'3'}}}}]}}
  }}}));
}
import api,{refresh} from './fleet.mjs';

import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE fleet(id INTEGER PRIMARY KEY,version TEXT,cars TEXT,active INTEGER DEFAULT 0)');
db.exec('CREATE TABLE fleet_edits(edit TEXT PRIMARY KEY,started INTEGER NOT NULL)');
const DB={prepare(sql){const s=db.prepare(sql);return {bind:(...args)=>({run:()=>s.run(...args)}),run:()=>s.run(),first:()=>s.get()}}};
let rows=fixture();
global.fetch=async()=>Response.json(rows);
const call=(path='cars',method='GET')=>api.fetch(new Request('https://test/'+path,{method}),{DB});
assert.equal((await call()).status,503);
assert.equal((await call('sync','POST')).status,403);
let t=Date.now();
async function update(){rows.forEach(r=>r.readTime=new Date(++t).toISOString());await refresh(DB);return (await call()).json()}
let cars=await update();
assert.equal(cars.length,16);
assert.equal(cars[0].data.privateNote,undefined);
const r=structuredClone(rows[0]);r.document.name='cars/test';r.document.fields.imageUrl={stringValue:'https://example.org/photo.jpg'};
rows.unshift(r);
assert.equal((await update())[0].data.imageUrl,'https://example.org/photo.jpg');
rows.reverse();
assert.equal((await update()).at(-1).id,'test');
rows.pop();
assert.equal((await update()).length,16);
rows=[{readTime:''}];assert.deepEqual(await update(),[]);
rows=[{error:'fail'}];await assert.rejects(refresh(DB));
console.log('worker tests OK');
const alg={name:'RSASSA-PKCS1-v1_5',modulusLength:2048,hash:'SHA-256',publicExponent:new Uint8Array([1,0,1])};
const pair=await crypto.subtle.generateKey(alg,true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const project='black-iris-fleet-9c64e';
const now=Date.now()/1000;
const token=encode({alg:'RS256',kid:'test'})+'.'+encode({sub:'ruEXfn8iWaRTEqIVvRf5yeGU2jf1',aud:project,iss:'https://securetoken.google.com/'+project,exp:now+600,iat:now-1});
const signature=await crypto.subtle.sign(alg,pair.privateKey,new TextEncoder().encode(token));
rows=fixture();
rows.forEach(r=>r.readTime=new Date(++t).toISOString());
global.fetch=async url=>Response.json(url.includes('/jwk/')?{keys:[{...jwk,kid:'test'}]}:rows);
const headers={Authorization:'Bearer '+token+'.'+Buffer.from(signature).toString('base64url')};
const edit=(action,id)=>api.fetch(new Request('https://test/'+action+'?edit='+id,{method:'POST',headers}),{DB});
const a=crypto.randomUUID(),b=crypto.randomUUID();
assert.equal((await edit('begin',a)).status,204);
assert.equal((await call()).status,503);
assert.equal((await edit('begin',b)).status,204);
assert.equal((await edit('sync',a)).status,204);
assert.equal((await call()).status,503);
assert.equal((await edit('sync',b)).status,204);
assert.equal((await (await call()).json()).length,16);
await edit('begin',a);
rows=[{error:'outage'}];
await assert.rejects(edit('sync',a));
assert.equal((await call()).status,503);
db.exec('UPDATE fleet_edits SET started=0');
rows=fixture();
rows.forEach(r=>r.readTime=new Date(++t).toISOString());
await api.scheduled({},{DB});
assert.equal((await call()).status,200);
db.exec("UPDATE fleet SET version='2000-01-01T00:00:00Z'");
assert.equal((await call()).status,503);
console.log('signed refresh, concurrency, expiry and recovery OK');
