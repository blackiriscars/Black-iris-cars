import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync('admin.html','utf8');
const code=html.slice(html.indexOf('const savedStartup='),html.indexOf('// Keep a retry'));
function startup(key='owner:copy',search=''){
 const paths=[];
 let tick;
 const api=runInNewContext(code+';savedStartup',{
  window:{},localStorage:{getItem:()=>key},document:{getElementById:()=>({classList:{contains:()=>true}})},
  URLSearchParams,location:{search,replace:path=>paths.push(path)},navigator:{serviceWorker:{controller:{}}},
  setTimeout(fn,ms){assert.ok([500,1500].includes(ms));queueMicrotask(fn)},clearTimeout(){tick=null}
 });
 return {api,paths,timeout:()=>tick?.(),switch:()=>key='staff-2:other'};
}
test('automatic owner and employee fallback once on outage after failed requests',()=>{
 assert.doesNotMatch(html,/viewSaved|openCopy|earlyOffline|View saved records/);
 for(const failure of [new TypeError(),{status:503},{status:504}]){
  const x=startup('staff-1:copy');
  x.api.expect('staff-1:');
  if(failure)x.api.fallback(failure);
  x.timeout();
  assert.deepEqual(x.paths,['./admin.html?offline=1']);
 }
 const owner=startup();
 owner.timeout();
 assert.equal(owner.paths.length,0);
});
test('no redirect after rejection, successful load, account change or first visit',()=>{
 for(const status of [401,403,429]){
  const x=startup();
  x.api.fallback({status});x.timeout();assert.deepEqual(x.paths,[]);
 }
 const ok=startup(),changed=startup(),wrong=startup();
 ok.api.stop();changed.switch();wrong.api.expect('staff-');
 for(const x of [ok,changed,wrong,startup(null),startup('owner:copy','?open=contracts')]){
  x.timeout();assert.deepEqual(x.paths,[]);
 }
});

test('slow startup stays live and two transient failures recover without reopening',async()=>{
 const x=startup();
 let count=0;
 assert.equal(await x.api.load(async()=>{
  if(++count<3)throw Object.assign(Error(),{status:503});
  return 'live';
 }),'live');
 assert.equal(count,3);
 assert.deepEqual(x.paths,[]);
});
test('refused access never retries and a sustained outage falls back once',async()=>{
 for(const status of [401,403,503]){
  const x=startup();
  let count=0;
  await x.api.load(async()=>{count++;throw Object.assign(Error(),{status})}).catch(x.api.fallback);
  assert.equal(count,status===503?3:1);
  assert.equal(x.paths.length,status===503?1:0);
 }
});
