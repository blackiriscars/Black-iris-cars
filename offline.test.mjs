import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {project} from './offline-store.mjs';
const rows=new Map([
 ['admin_bookings/a',{start:'2030-01-01T10:00',end:'2030-01-02T11:00',clientName:'Sample',carName:'Car',privateBox:'secret',bookingNotes:'secret',contactPhone:'secret'}],
 ['service_memos/a',{description:'Service',status:'pending',dueDate:'2030-01-04T09:00'}],
 ['bank_transfers/a',{title:'Transfer',amount:100}],
 ['blacklist_v1/a',{cin:'secret'}],['_fleet_notifications/phone',{enabled:true}]
]);
test('Offline projections honor the last view permissions and omit private fields',()=>{
 assert.deepEqual(project(rows,{},'2030-01-01'),{});
 const owner=project(rows,null,'2030-01-01');
 assert.deepEqual(Object.keys(owner),['bookings','service','bank']);
 assert.doesNotMatch(JSON.stringify(owner),/secret/);
 const daily=project(rows,{today:['view']},'2030-01-01');
 assert.equal(daily.planning.length,1);
 assert.doesNotMatch(JSON.stringify(daily),/Sample|Service|Transfer/);
 assert.deepEqual(project(rows,{today:['view']},'2030-01-10'),{});
 assert.deepEqual(Object.keys(project(rows,{service:['view'],bank:['add']})),['service']);
});
test('Offline navigation uses a static viewer without caching API data',async()=>{
 const handlers={},cache=new Map();
 const self={location:{origin:'https://example.invalid'},addEventListener:(k,f)=>handlers[k]=f,skipWaiting(){}};
 let down=false;
 runInNewContext(readFileSync('admin-sw.js','utf8'),{self,URL,Response,AbortSignal,
  fetch:async path=>{if(down)throw Error('offline');return new Response(path==='/admin-offline.html'?'viewer':'live')},
  caches:{open:async()=>({put:(k,r)=>cache.set(k,r),match:k=>cache.get(k)?.clone()})}});
 let task;handlers.install({waitUntil:p=>task=p});await task;
 const page=async path=>{let result;handlers.fetch({request:{mode:'navigate',method:'GET',url:self.location.origin+path},respondWith:p=>result=p});return (await result)?.text()};
 assert.equal(await page('/admin.html'),'live');
 assert.equal(await page('/admin.html?offline=1'),'viewer');
 down=true;
 assert.equal(await page('/admin.html'),'viewer');
 assert.equal(await page('/snapshot'),undefined);
 assert.deepEqual([...cache.keys()],['/admin-offline.html']);
});
