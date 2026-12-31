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
test('Booking-only staff see today’s active car returns without task data',()=>{
 const src=js.slice(js.indexOf('const taskList ='),js.indexOf('function dashboard()'));
 const output=runInNewContext(src+';alerts()',{window:{irisAllowed:k=>k==='bookings'},source:()=>[{id:'A',end:'2026-12-31T16:00'},{id:'B',end:'2027-01-01T12:00'}],today:()=> '2026-12-31',returned:()=>false,buttons:(_,html)=>html,rentalLabel:b=>'car'+b.id,esc:s=>s});
 assert.match(output,/carA/);assert.doesNotMatch(output,/carB/);
});
test('Language switches preserve option values and restore English',()=>{
 assert.equal(translate('In 3 days','fr'),'Dans 3 jours');
 assert.equal(translate('Notifications','ar'),'الإشعارات');
 const select={setAttribute(){}}, option={tagName:'OPTION',closest:()=>null,hasAttribute:()=>!!option.value,getAttribute:()=>null};
 const label={nodeType:3,data:'Weekly',parentElement:option};
 option.childNodes=[label];
 globalThis.document={createElement:()=>select,getElementById:()=>({before(){}}),documentElement:{},querySelectorAll:()=>[],body:option};
 globalThis.MutationObserver=class {observe(){}};
 languages('user');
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
