import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {readOnlyDatabase} from './dell.mjs';
import {dashboardRows as project} from './offline-store.mjs';
const rows=new Map([
 ['admin_bookings/a',{start:'2030-01-01T10:00',end:'2030-01-02T11:00',clientName:'Sample',carName:'Car',privateBox:'secret',bookingNotes:'secret',contactPhone:'secret'}],
 ['service_memos/a',{description:'Service',status:'pending',dueDate:'2030-01-04T09:00'}],
 ['bank_transfers/a',{title:'Transfer',amount:100}],
 ['blacklist_v1/a',{cin:'secret'}],['_fleet_notifications/phone',{enabled:true}]
]);
test('Offline projections honor the last view permissions and omit private fields',()=>{
 assert.deepEqual(project(rows,{},'2030-01-01'),[]);
 const owner=project(rows,null,'2030-01-01');
 assert.deepEqual(owner.map(([path])=>path),['admin_bookings/a','service_memos/a','bank_transfers/a']);
 assert.doesNotMatch(JSON.stringify(owner),/secret/);
 const daily=project(rows,{today:['view']},'2030-01-01');
 assert.equal(daily.length,1);
 assert.doesNotMatch(JSON.stringify(daily),/Sample|Service|Transfer/);
 assert.deepEqual(project(rows,{today:['view']},'2030-01-10'),[]);
 assert.deepEqual(project(rows,{service:['view'],bank:['add']}).map(([path])=>path),['service_memos/a']);
});
test('Keep roster codes, never allow transactions or change plate eligibility',async()=>{
 const path='admin_settings/sample/vehicles/original';
 const entries=project([[path,{codes:['12345'],secret:'excluded'}]],{planning:['view']},'2030-01-01');
 assert.deepEqual(entries,[[path,{codes:['12345']}]]);
 await assert.rejects(readOnlyDatabase(entries).transact(()=>assert.fail()),/Read only/);
 const tools=readFileSync('admin-tools.js','utf8');
 assert.doesNotMatch(tools,/Only cars with a registered plate/);
 assert.match(tools,/!busy.has\(id\) && plate\(id\)/);
});
test('Offline navigation uses a static viewer without caching API data',async()=>{
 const handlers={},cache=new Map();
 const self={location:{origin:'https://example.invalid'},addEventListener:(k,f)=>handlers[k]=f,skipWaiting(){}};
 let down=false;
 runInNewContext(readFileSync('admin-sw.js','utf8'),{self,URL,Response,AbortSignal,
  fetch:async path=>{if(down)throw Error('offline');return new Response(path==='/admin.html'?readFileSync('admin.html','utf8'):'live')},
  caches:{open:async()=>({put:(k,r)=>cache.set(k,r),match:k=>cache.get(k)?.clone()})}});
 let task;handlers.install({waitUntil:p=>task=p});await task;
 const page=async path=>{let result;handlers.fetch({request:{mode:'navigate',method:'GET',url:self.location.origin+path},respondWith:p=>result=p});return (await result)?.text()};
 assert.equal(await page('/admin.html'),'live');
 assert.match(await page('/admin.html?offline=1'),/data-offline>/);
 down=true;
 assert.match(await page('/admin.html'),/id="nav-plan"/);
 assert.equal(await page('/snapshot'),undefined);
 assert.ok(cache.has('/admin.html'));
 assert.ok(cache.has('/offline-admin.mjs?v=2'));
 assert.ok(!cache.has('/snapshot'));
 for(const url of cache.keys())if(url.startsWith('/'))readFileSync('.'+url.split('?')[0]);
});
