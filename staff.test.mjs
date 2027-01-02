import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {translate,languages} from './languages.mjs';
const js=readFileSync('admin-tools.js','utf8');
const html=readFileSync('admin.html','utf8');
test('Reminder clicks respect service read and edit separately',()=>{
 const handler=js.slice(js.indexOf('task: (id) =>'),js.indexOf('unmatched: () =>'));
 for(const [view,edit,result] of [[false,false,[]],[true,false,['service']],[true,true,['service','A','scroll']]]){
  const calls=[];
  runInNewContext('({'+handler+'}).task("A")',{window:{irisAllowed:()=>view,irisTaskCan:()=>edit},go:k=>calls.push(k),editService:k=>calls.push(k),$:()=>({scrollIntoView:()=>calls.push('scroll')})});
  assert.deepEqual(calls,result);
 }
});
test('Add-only staff cannot edit, complete or delete existing tasks',()=>{
 const policy=html.slice(html.indexOf('function mayTask'),html.indexOf('window.editService = function'));
 const can=runInNewContext(policy+';mayTask',{employee:{can:(_,op='view')=>op==='view'||op==='add'}});
 assert.equal(can('add'),true);
 assert.equal(can('edit'),false);
 assert.equal(can('delete'),false);
 assert.match(html,/if\(!mayTask\(editId\?'edit':'add'\)\)return/);
 for(const f of ['editService','markServiceDone','deleteService']){
  assert.ok(html.split('window.'+f+' = ')[1].split('\n')[1].includes("if(!mayTask('"+(f==='deleteService'?'delete':'edit')+"'))return"));
 }
});
test('Notification list and badge only count accessible tasks',()=>{
 const src=js.slice(js.indexOf('const taskList ='),js.indexOf('function dashboard()'));
 for(const view of [true,false]){
  const ctx={window:{irisAllowed:k=>k==='bookings'||(view&&k==='service')},loaded:new Set(['tasks']),tasks:()=>[{id:'A',description:'Check oil',dueDate:'2027-01-02T10:00'}],remindersDue:t=>t,buttons:(_,html)=>html,today:()=> '2027-01-01',ms:Date.parse,DAY:86400000,name:()=>'',linked:()=>'',esc:s=>s};
  const output=runInNewContext(src+';alerts()',ctx);
  assert.equal(output.includes('Check oil'),view);
  assert.doesNotMatch(output,/Pickup|Return/);
 }
 assert.match(js,/const badge = taskList\(\).length;/);
});
test('Planning labels, weekdays and trip times follow the language',()=>{
 for(const [label,fr] of [['Free all day','Disponible toute la journée'],['Returned','Restitué'],['Day plan','Planning du jour'],['Returns','Retours'],['Pickups','Départs'],['All vehicles','Tous les véhicules'],['Thu','Jeu.'],['Pickup 27 Dec · 13:00','Départ 27 déc. · 13:00'],['Return 16:00','Retour 16:00']]){
  assert.equal(translate(label,'fr'),fr);
  assert.notEqual(translate(label,'ar'),label);
  assert.equal(translate(label,'en'),label);
 }
});
test('Language switches preserve option values and restore English',()=>{
 assert.equal(translate('In 3 days','fr'),'Dans 3 jours');
 assert.equal(translate('Notifications','ar'),'الإشعارات');
 const select={setAttribute(){}}, option={tagName:'OPTION',closest:()=>null,hasAttribute:()=>!!option.value,getAttribute:()=>null};
 const label={nodeType:3,data:'Weekly',parentElement:option};
 option.childNodes=[label];
 globalThis.document={createElement:()=>select,getElementById:()=>({before(){}}),documentElement:{},querySelectorAll:()=>[],body:option};
 globalThis.MutationObserver=class {observe(){}};
 const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 try{
  const saved=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}});
  languages('user');
  assert.equal(select.value,'fr');
  assert.equal(label.data,'Chaque semaine');
  select.value='en';select.onchange();
  assert.equal(select.value,'en');
  assert.equal(saved.get('iris-language-user'),'fr');
  saved.set('iris-language-user','en');
  languages('user');
  assert.equal(select.value,'fr');
  assert.equal(label.data,'Chaque semaine');
  assert.equal(document.documentElement.lang,'fr');
  saved.set('iris-language-user','ar');
  label.data='Weekly';
  languages('user');
  assert.equal(select.value,'ar');
  label.data='Weekly';
  languages('another');
  assert.equal(select.value,'fr');
 }finally{
  if(storage)Object.defineProperty(globalThis,'localStorage',storage);
  else delete globalThis.localStorage;
 }
 for(const [lang,text] of [['fr','Chaque semaine'],['ar','أسبوعيًا'],['en','Weekly']]){
  select.value=lang;select.onchange();assert.equal(label.data,text);assert.equal(option.value,'Weekly');
 }
});

test('Missing navigation badges do not interrupt employee alerts',()=>{
 const f=html.slice(html.indexOf('function updateBadge'),html.indexOf('// --- EXPENSES LOGIC'));
 const update=runInNewContext(f+';updateBadge',{document:{getElementById:()=>null}});
 update('badge-bookings',2);
 update('badge-service',0);
});
