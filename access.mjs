import {languages} from './languages.mjs?v=10';
import {remember,forget,resume} from './staff-login.mjs?v=4';
import {clearCopy} from './offline-store.mjs?v=3';
const endpoint='https://iris-admin.blackiris-gps.workers.dev';
const sections={today:'Today',bookings:'Bookings',planning:'Planning',finance:'Finance & Reports',vehicles:'My vehicles',compare:'Compare vehicles',service:'Tasks & alerts',expenses:'Office expenses',bank:'Bank transfers',inventory:'Inventory',billing:'Facturation',contracts:'Contracts',blacklist:'Black List'};
const formFields={blacklist:['name','cin'],service:['description','dueDate'],expenses:['title','date','amount'],bank:['title','date','amount'],bookings:['clientName','location','agent']};
const labels={cin:'CIN (optional)',name:'Full name',clientName:'Client',carName:'Vehicle',start:'Pickup',end:'Return',price:'Daily rate',amountReceived:'Advance',date:'Date',dueDate:'Due',bookingsCount:'Bookings',rest:'Balance',extraAmount:'Extras',restPaid:'Balance paid',contractNumber:'Contract number',createdAt:'Created'};
const label=k=>labels[k]||k[0].toUpperCase()+k.slice(1);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=v=>String(v).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const date=v=>new Date(v).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
const btn=(title,id,style='')=>'<button type="button" class="biBtn '+style+'" data-act="'+id+'">'+esc(title)+'</button>';
const bar=(title,sub,actions='')=>'<div class="biBar"><div><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p></div><div class="biActions">'+actions+'</div></div>';
const field=(k,v='',type='text',opt=false,title=label(k))=>'<label>'+esc(title)+'<input type="'+type+'" name="'+k+'" value="'+esc(v)+'" '+(opt?'':'required')+' '+(type==='number'?'min="0" step="0.01"':type==='password'?'autocomplete="new-password" minlength="12" maxlength="128"':'maxlength="'+(k==='name'?150:120)+'"')+'></label>';
async function request(route,body,auth){
 const r=await fetch(endpoint+route,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000),headers:{'Content-Type':'application/json',...(auth?{Authorization:auth}:{})},body:JSON.stringify(body)});
 const data=await r.json().catch(()=>null);
 if(!r.ok){
  const message=data?.error||({401:body.action==='login'?'Check your employee email and password or ask the owner for access.':'Access changed. Sign in again.',403:'You don’t have permission for this action.',429:'Too many attempts. Try again in five minutes.',503:'Team is unavailable. Check the Dell update and try again.'})[r.status]||'Cannot reach the Dell.';
  throw Object.assign(Error(message),{status:r.status});
 }
 return data;
}
function error(root,e){
 const target=root.querySelector('[role=alert]')||root.appendChild(document.createElement('p'));
 target.setAttribute('role','alert');target.textContent=e.message;
}
function popup(title,html,onSave){
 const d=document.createElement('dialog');d.className='biAccess biDialog';
 d.innerHTML='<form autocomplete="off"><div class="biBar"><h2>'+esc(title)+'</h2>'+btn('Close','cancel')+'</div>'+html+'<p role="alert"></p><div class="biFoot">'+btn('Cancel','cancel')+'<button class="biBtn primary" type="submit">Save</button></div></form>';
 document.body.append(d);
 d.querySelectorAll('[data-act=cancel]').forEach(b=>b.onclick=()=>d.close());
 d.onclose=()=>d.remove();
 d.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const button=d.querySelector('[type=submit]');if(button.disabled)return;
  button.disabled=true;
  try{await onSave(Object.fromEntries(new FormData(e.target)),d);d.close()}
  catch(err){error(d,err)}finally{button.disabled=false}
 };
 d.showModal();return d;
}
function memberEditor(m,save){
 const enabled=m.enabled!==false;
 const permissionRows=Object.entries(sections).map(([key,name])=>{
  const choices=formFields[key]||['billing','contracts'].includes(key)?['view','add','edit','delete']:['view'];
  return '<div class="biPermission" data-key="'+key+'"><b>'+name+'</b>'+choices.map(op=>'<label><input type="checkbox" aria-label="'+name+' '+op+'" value="'+op+'" '+(m.permissions?.[key]?.includes(op)?'checked':'')+'>'+label(op)+'</label>').join('')+'</div>';
 }).join('');
 const d=popup(m.id?'Edit employee':'Add employee','<div class="biForm">'+field('name',m.name)+field('email',m.email,'email')+field('password','','password',!!m.id,m.id?'New password · leave blank to keep':'Password · at least 12 characters')+
 '<label class="biCheck"><input type="checkbox" name="enabled" '+(enabled?'checked':'')+'> Account active</label></div><label class="biCheck"><input type="checkbox" data-show> Show password</label><p>Give the password directly to the employee. You can replace it later.</p><h3>Section access</h3><p>Unchecked sections stay hidden. Edit includes corrections. Changing an account signs it out on every device.</p><div class="biRules">'+permissionRows+'</div>'+
 (m.activity?.length?'<details><summary style="cursor:pointer">Last 10 sign-ins</summary>'+m.activity.filter(a=>a.event==='Signed in').slice(0,10).map(a=>'<p>'+esc(date(a.at))+' · Signed in</p>').join('')+'</details>':''),async (values,dialog)=>{
  const permissions={};
  for(const row of dialog.querySelectorAll('[data-key]')){
   const list=[...row.querySelectorAll(':checked')].map(el=>el.value);
   if(list.length)permissions[row.dataset.key]=list;
  }
  await save({action:'save',id:m.id,version:m.version,...values,enabled:!!values.enabled,permissions});
 });
 d.querySelector('[data-show]').onchange=e=>d.querySelector('[name=password]').type=e.target.checked?'text':'password';
 for(const row of d.querySelectorAll('[data-key]'))row.onchange=e=>{
  if(e.target.value==='view'&&!e.target.checked)row.querySelectorAll('input').forEach(v=>v.checked=false);
  else if(e.target.checked)row.querySelector('input').checked=true;
 };
}
function team(root,send,members){
 root.innerHTML=bar('Team','Only you can manage employee accounts.',btn('Activity history','activity')+btn('Refresh','refresh')+btn('Add employee','add','primary'))+'<p role="alert"></p><div class="biList">'+(members.length?members.map((m,i)=>'<article><div><strong>'+esc(m.name)+'</strong><p>'+esc(m.email)+'</p><small>'+Object.keys(m.permissions).length+' sections · '+(m.activity.length?esc(date(m.activity[0].at)):'No activity yet')+'</small></div><div class="biActions"><span class="biPill '+(!m.enabled?'off':'')+'">'+(m.enabled?'Active':'Disabled')+'</span>'+btn('Edit','edit'+i)+btn(m.enabled?'Suspend':'Enable','toggle'+i)+btn('Remove','remove'+i,'danger')+'</div></article>').join(''):'<article><p>No employees yet. Add an employee to choose what they can see.</p></article>')+'</div>';
 const save=async p=>team(root,send,(await send(p)).members);
 root.onclick=async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const op=b.dataset.act,m=members[Number(op.match(/\d+$/)?.[0])];
  try{
   if(op==='activity')return await historyView(root,send);
   if(op==='refresh')await save({action:'team'});
   if(op==='add'||op.startsWith('edit'))memberEditor(m||{},save);
   if(op.startsWith('toggle')&&confirm((m.enabled?'Suspend access on every device for ':'Enable ')+m.name+'?'))await save({...m,enabled:!m.enabled,action:'save'});
   if(op.startsWith('remove')&&confirm('Remove '+m.name+'? Their activity history will stay on file.'))await save({action:'remove',id:m.id,version:m.version});
  }catch(err){error(root,err)}
 };
}
function records(root,key,rights,send,result,ownerView=false){
 const allowed=op=>rights.includes(op),black=key==='blacklist';
 const info={blacklist:'Search before accepting a rental. A match is a warning only.',bookings:'Client details and rental dates',planning:'Rental dates by vehicle',today:'Rentals covering today',billing:'Invoice numbers, dates and client names',contracts:'Contract references and status',finance:'All-time totals in DH'};
 root.innerHTML=bar(sections[key],info[key]||'Records from the Dell',btn('Refresh','refresh')+(allowed('add')?btn(black?'Add person':'Add record','add','primary'):''))+'<input class="biSearch" type="search" aria-label="Search" placeholder="'+(black?'Search name or CIN…':'Search…')+'"><p role="alert"></p><p class="biCount" role="status"></p><div class="biList"></div>';
 const search=root.querySelector('input');
 const rows=result.rows.sort((a,b)=>black?a.name.localeCompare(b.name):String(b.start||b.date||b.dueDate||'').localeCompare(String(a.start||a.date||a.dueDate||'')));
 const list=root.querySelector('.biList');
 const draw=()=>{
  const q=norm(search.value),cin=q.replace(/[ -]/g,'');
  const matches=rows.filter(v=>black
    ? norm(v.name).includes(q)||Boolean(cin&&norm(v.cin||'').includes(cin))
    : norm(Object.entries(v).filter(([k])=>k!=='id').map(([,x])=>x).join(' ')).includes(q));
  root.querySelector('.biCount').textContent=black&&q?(matches.some(v=>norm(v.name)===q||(cin&&norm(v.cin||'')===cin))?'Found on Black List':matches.length?matches.length+' matches':'No match on Black List'):matches.length+' '+(matches.length===1?'record':'records');
  list.innerHTML=matches.map(v=>{
   const i=rows.indexOf(v);
   const detail=black?'<div translate="no"><strong>'+esc(v.name)+'</strong>'+(v.cin?ownerView?'<div dir="ltr">CIN · <b>'+esc(v.cin)+'</b></div>':'<details><summary style="cursor:pointer">CIN · •••'+esc(v.cin.slice(-2))+'</summary><b dir="ltr">'+esc(v.cin)+'</b></details>':'')+'</div>':'<div class="biDetails">'+Object.entries(v).filter(([k,x])=>k!=='id'&&x!=='').map(([k,x])=>'<div><small>'+esc(label(k))+'</small><b>'+esc(typeof x==='boolean'?x?'Yes':'No':String(x).replace(/(\d)T(\d)/,'$1 $2'))+'</b></div>').join('')+'</div>';
   return '<article>'+detail+'<div class="biActions">'+(allowed('edit')?btn('Edit','edit'+i):'')+(allowed('delete')?btn('Remove','delete'+i,'danger'):'')+'</div></article>';
  }).join('');
 };
 search.oninput=draw;draw();
 const update=async payload=>{
  const fresh=await send({...payload,section:key,revision:result.revision});
  if(root.isConnected&&root.contains(search))records(root,key,rights,send,fresh,ownerView);
 };
 root.onclick=async e=>{
  const op=e.target.closest('[data-act]')?.dataset.act;if(!op)return;
  const row=rows[Number(op.match(/\d+$/)?.[0])];
  try{
   if(op==='refresh')return await update({action:'view'});
   if(op.startsWith('delete')){
    if(confirm('Remove '+(black?row.name:'this record')+'? This cannot be undone.'))await update({action:'delete',id:row.id});
    return;
   }
   const add=op==='add',fields=black&&!result.cinSupported?['name']:[...formFields[key]];
   let select='';
   if(key==='bookings'&&add){
    fields.push('start','end','price','amountReceived');
    select='<label>Vehicle<select name="vehicle" required><option value="">Select vehicle</option>'+Object.entries(result.vehicles).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select></label>';
   }
   const types={date:'date',amount:'number',start:'datetime-local',end:'datetime-local',dueDate:'datetime-local',price:'number',amountReceived:'number'};
   popup((add?'Add ':'Edit ')+(black?'person':sections[key]),'<div class="biForm">'+select+fields.map(k=>field(k,row?.[k]??(k==='amountReceived'?0:''),types[k],['agent','location','cin'].includes(k))).join('')+'</div>',values=>update({action:add?'add':'edit',id:row?.id,fields:values}));
  }catch(err){error(root,err)}
 };
}
export async function owner(root,key,getToken){
 const send=async p=>request('/team',p,'Bearer '+await getToken());
 try{
  if(key==='team')team(root,send,(await send({action:'team'})).members);
  else records(root,key,['view','add','edit','delete'],send,await send({action:'view',section:key}),true);
 }catch(e){error(root,e);root.firstChild?.nodeType===3&&root.firstChild.remove()}
}
export async function creator(id,user,note){
 const r=await request('/team',{action:'creator',id},'Bearer '+await user.getIdToken());
 if(r.actor)note.textContent=' · Created by '+r.actor;
}
async function historyView(root,send){
 const log=await send({action:'history'});
 root.innerHTML=bar('Activity history','New records show who created them. Earlier records may have no author.',btn('Back to Team','back'))+
 '<div class="biForm"><input type="search" class="biSearch" placeholder="Find a name, record or section" aria-label="Search activity"><select aria-label="Filter changes"><option value="">All changes</option><option value="add">Created</option><option value="edit">Edited</option><option value="delete">Deleted</option></select></div><p role="alert"></p><div class="biList" style="margin:16px 0"></div>'+btn('Earlier activity','more');
 const search=root.querySelector('input'),filter=root.querySelector('select'),more=root.querySelector('[data-act=more]');
 function draw(){
  more.hidden=!log.before;
  const rows=log.events.filter(v=>(!filter.value||filter.value===v.action)&&norm([v.actor,v.label,v.record,sections[v.section]||v.section].join(' ')).includes(norm(search.value)));
  root.querySelector('.biList').innerHTML=rows.map(v=>'<article><div><strong>'+esc(sections[v.section]||'Team')+' · '+esc(v.label)+'</strong><p>'+({add:'Created',delete:'Deleted',edit:'Edited'})[v.action]+' by '+esc(v.actor)+'</p></div><small>'+esc(date(v.at))+'</small></article>').join('')||'<article>No matching activity yet.</article>';
 }
 search.oninput=filter.onchange=draw;draw();
 root.onclick=async e=>{
  const action=e.target.dataset.act;
  try{
   if(action==='back')team(root,send,(await send({action:'team'})).members);
   if(action==='more'&&log.before){more.disabled=true;const older=await send({action:'history',before:log.before});log.events.push(...older.events);log.before=older.before;draw()}
  }catch(err){error(root,err)}finally{more.disabled=false}
 };
}
export async function isEmployee(email){
 const route=await request('/staff',{action:'route',email}).catch(e=>{
  if(e.status===401||e.status===400||e.status===503)return {employee:false};
  throw e;
 });
 return route.employee;
}
export async function staff(email,password){
 const account=await request('/staff',{action:'login',email,password});
 await clearCopy();
 await remember(account.token);
 return employeeSession(account);
}
export async function restoreStaff(){
 const account=await resume(request);
 return account?employeeSession(account):null;
}
export function offlineEmployee(id,permissions){
 return employeeSession({id,permissions},true);
}
function employeeSession(account,offline=false){
 const auth='Staff '+account.token,permissions=account.permissions;
 const can=(k,op='view')=>!!permissions[k]?.includes(op);
 let ended=false;
 async function exit(){
  if(ended)return;ended=true;
  document.documentElement.style.visibility='hidden';await Promise.all([forget(account.token),clearCopy('staff-'+account.id)]);location.replace(location.pathname);
 }
 const send=async p=>{
  try{return await request('/staff',p,auth)}
  catch(e){if(e.status===401)await exit();throw e}
 };
 const map={dashboard:'today',plan:'planning',garage:'vehicles',fleet:'inventory',alerts:'service'};
 const allowed=k=>k==='tools'||can(map[k]||k);
 const check=()=>send({action:'check'}).catch(()=>{});
 const names=['dashboard','bookings','plan','finance','garage','compare','service','expenses','bank','fleet','blacklist'];
 function configure(){
  languages(account.id);
  window.irisAllowed=allowed;
  window.irisTaskCan=op=>can('service') && can('service',op);
  window.irisCanBook=can('bookings','add');
  const hide=['#view-fleet details','#view-fleet .drag-handle','#newVehicle','#linkGoogle','#phoneSetup','[data-do="phoneSettings"]','#view-add-car','[onclick*="editCar"]','[onclick*="deleteCar"]','#view-fleet [onclick*="add-car"]','[data-do="deleteVehicle"]'];
  for(const k of [...names,'team','add-car','alerts']){
   if(allowed(k))continue;
   hide.push('#nav-'+k,'#dock-'+k,'#view-'+k,'[data-do="go"][data-id="'+k+'"]','[onclick*="switchTab(\''+k+'\'"]');
   document.getElementById('nav-'+k)?.closest('li')?.remove();
  }
  for(const [key,site] of [['contracts','contracts'],['billing','facture']]){
   const link=document.querySelector('a[href$="open='+site+'"]');
   if(!can(key))link?.closest('li')?.remove();
   else if(link)link.href='./admin.html?open='+site;
  }
  for(const g of document.querySelectorAll('#sidebar .navGroup')){
   let next=g.nextElementSibling;
   if(!next||next.classList.contains('navGroup'))g.hidden=true;
  }
  if(!can('bookings'))hide.push('[data-do="open"]');
  if(!can('bookings','add'))hide.push('[data-do="new"]','[data-do="bookFree"]','[data-do="planBooking"]','#bookingEditor:not(.hasDraft)');
  if(!can('bookings','edit'))hide.push(...['edit','returned','pay','unpay'].map(k=>'[data-do="'+k+'"]'));
  if(!can('bookings','delete'))hide.push('[data-do="cancel"]');
  if(!can('service','add'))hide.push('#serviceForm:not(:has(#editingServiceId[data-editing]))');
  if(!can('service','edit'))hide.push('[onclick*="editService"]','[onclick*="markServiceDone"]');
  if(!can('service','delete'))hide.push('[onclick*="deleteService"]');
  for(const [k,form,del] of [['expenses','expense','Expense'],['bank','transfer','Transfer']]){
   if(!can(k,'add'))hide.push('#'+form+'Form');
   if(!can(k,'delete'))hide.push('[onclick*="delete'+del+'"]');
  }
  const style=document.createElement('style');
  style.textContent=hide.join(',')+'{display:none!important}#dock{grid-template-columns:repeat('+Math.max(1,1+['today','bookings','planning','finance'].filter(k=>can(k)).length)+',1fr)!important}';
  document.head.append(style);
  if(offline)return;
  setInterval(()=>{if(!document.hidden)check()},3000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  window.addEventListener('pageshow',e=>{if(e.persisted)check()});
 }
 function start(){
  const first=names.find(allowed);
  if(first)document.getElementById('nav-'+first)?.click();
  else{
   document.querySelectorAll('.page-view').forEach(v=>v.classList.add('hidden'));
   const area=document.createElement('div');area.className='page-view biAccess';
   const links=[...document.querySelectorAll('a[href*="admin.html?open="]')];
   area.innerHTML=bar('Black Iris Cars',links.length?'Open your documents.':'No sections assigned. Ask the owner for access.');
   for(const link of links){const b=document.createElement('button');b.className='biBtn';b.textContent=link.textContent;b.onclick=()=>link.click();area.append(b)}
   document.querySelector('main>.custom-scroll').prepend(area);
   document.getElementById('desktopTitle').textContent='Admin';
  }
 }
 async function blacklist(root){
  try{records(root,'blacklist',permissions.blacklist,send,await send({action:'view',section:'blacklist'}))}catch(e){error(root,e)}
 }
 return {id:account.id,permissions,can,configure,start,send,blacklist,logout:async()=>{await Promise.all([forget(account.token),clearCopy('staff-'+account.id)]);try{await send({action:'logout'})}finally{await exit()}}};
}
