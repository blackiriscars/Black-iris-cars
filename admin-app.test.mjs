import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const app=JSON.parse(readFileSync('admin.webmanifest','utf8'));
assert.equal(app.start_url,'/admin.html');
assert.equal(app.display,'standalone');
assert.equal(app.scope,app.start_url);
for(const icon of app.icons){
  const data=readFileSync('.'+icon.src);
  assert.equal(icon.sizes,data.readUInt32BE(16)+'x'+data.readUInt32BE(20));
}

const origin='https://www.blackiriscars.com';
let intercept;
const self={location:{origin},addEventListener(type,fn){if(type==='fetch')intercept=fn}};
runInNewContext(readFileSync('admin-sw.js','utf8'),{
  self,URL,Response,fetch:async()=>{throw new Error('offline')}
});
function navigate(url,method='GET',mode='navigate'){
  let response;
  intercept({request:{url,method,mode},respondWith(value){response=value}});
  return response;
}
for(const path of ['/index.html','/available_cars.html','/admin-tools.js','/admin.html-other']){
  assert.equal(navigate(origin+path),undefined);
}
assert.equal(navigate('https://example.org/admin.html'),undefined);
assert.equal(navigate(origin+app.start_url,'POST'),undefined);
assert.equal(navigate(origin+app.start_url,'GET','cors'),undefined);
const offline=await navigate(origin+app.start_url);
assert.equal(offline.headers.get('cache-control'),'no-store');
assert.match(await offline.text(),/Waiting for a connection/);
console.log('Admin app manifest, icons, scope and offline launch passed.');

const handlers={};
const notices=[];
const appWorker={
  location:{origin},addEventListener:(name,handler)=>handlers[name]=handler,
  registration:{showNotification:async(title,options)=>notices.push({title,...options})},
  clients:{matchAll:async()=>[],openWindow:async path=>path}
};
runInNewContext(readFileSync('admin-sw.js','utf8'),{self:appWorker,URL,Response});
let task;
const waitUntil=promise=>{task=promise};
handlers.push({data:{text:()=>'Pickup soon'},waitUntil});
await task;
assert.equal(notices[0].title,'Black Iris Cars');
assert.equal(notices[0].body,'Pickup soon');
assert.equal(notices[0].icon,'/apple-touch-icon.png');
handlers.notificationclick({notification:{close(){}},waitUntil});
assert.equal(await task,'/admin.html');
appWorker.clients.matchAll=async()=>[{url:origin+'/admin.html',focus:async()=>true}];
handlers.notificationclick({notification:{close(){}},waitUntil});
assert.equal(await task,true);
console.log('Notification display and navigation passed');
