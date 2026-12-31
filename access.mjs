const endpoint='https://iris-admin.blackiris-gps.workers.dev';
const sections={today:'Today',bookings:'Bookings',planning:'Planning',finance:'Finance totals',vehicles:'My vehicles',compare:'Bookings per vehicle',service:'Tasks & alerts',expenses:'Office expenses',bank:'Bank transfers',inventory:'Inventory',billing:'Facturation history',contracts:'Contracts history',blacklist:'Black Liste'};
const formFields={blacklist:['name'],service:['description','dueDate'],expenses:['title','date','amount'],bank:['title','date','amount'],bookings:['clientName','location','agent']};
const labels={name:'Full name',clientName:'Client',carName:'Vehicle',start:'Pickup',end:'Return',price:'Daily rate',amountReceived:'Advance',date:'Date',dueDate:'Due',bookingsCount:'Bookings',rest:'Balance',extraAmount:'Extras',restPaid:'Balance paid',contractNumber:'Contract number',createdAt:'Created'};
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
  const choices=formFields[key]?['view','add','edit','delete']:['view'];
  return '<div class="biPermission" data-key="'+key+'"><b>'+name+'</b>'+choices.map(op=>'<label><input type="checkbox" aria-label="'+name+' '+op+'" value="'+op+'" '+(m.permissions?.[key]?.includes(op)?'checked':'')+'>'+label(op)+'</label>').join('')+'</div>';
 }).join('');
 const d=popup(m.id?'Edit employee':'Add employee','<div class="biForm">'+field('name',m.name)+field('email',m.email,'email')+field('password','','password',!!m.id,m.id?'New password · leave blank to keep':'Password · at least 12 characters')+
 '<label class="biCheck"><input type="checkbox" name="enabled" '+(enabled?'checked':'')+'> Account active</label></div><label class="biCheck"><input type="checkbox" data-show> Show password</label><p>Give the password directly to the employee. You can replace it later.</p><h3>Section access</h3><p>Unchecked sections stay hidden. Booking edits cover the client name, location and agent. Document histories are view only.</p><div class="biRules">'+permissionRows+'</div>'+
 (m.activity?.length?'<h3>Recent activity</h3>'+m.activity.map(a=>'<p>'+esc(date(a.at))+' · '+esc(a.event)+'</p>').join(''):''),async (values,dialog)=>{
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
 root.innerHTML=bar('Team','Only you can manage employee accounts.',btn('Refresh','refresh')+btn('Add employee','add','primary'))+'<p role="alert"></p><div class="biList">'+(members.length?members.map((m,i)=>'<article><div><strong>'+esc(m.name)+'</strong><p>'+esc(m.email)+'</p><small>'+Object.keys(m.permissions).length+' sections · '+(m.activity.length?esc(date(m.activity[0].at)):'No activity yet')+'</small></div><div class="biActions"><span class="biPill '+(!m.enabled?'off':'')+'">'+(m.enabled?'Active':'Disabled')+'</span>'+btn('Manage','edit'+i)+btn(m.enabled?'Disable':'Enable','toggle'+i)+btn('Remove','remove'+i,'danger')+'</div></article>').join(''):'<article><p>No employees yet. Add an employee to choose what they can see.</p></article>')+'</div>';
 const save=async p=>team(root,send,(await send(p)).members);
 root.onclick=async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const op=b.dataset.act,m=members[Number(op.match(/\d+$/)?.[0])];
  try{
   if(op==='refresh')await save({action:'team'});
   if(op==='add'||op.startsWith('edit'))memberEditor(m||{},save);
   if(op.startsWith('toggle')&&confirm((m.enabled?'Disable ':'Enable ')+m.name+'?'))await save({...m,enabled:!m.enabled,action:'save'});
   if(op.startsWith('remove')&&confirm('Remove '+m.name+' and their account history?'))await save({action:'remove',id:m.id,version:m.version});
  }catch(err){error(root,err)}
 };
}
function records(root,key,rights,send,result){
 const allowed=op=>rights.includes(op),black=key==='blacklist';
 const info={blacklist:'Search before accepting a rental. A match is a warning only.',bookings:'Client details and rental dates',planning:'Rental dates by vehicle',today:'Rentals covering today',billing:'Invoice numbers, dates and client names',contracts:'Contract references and status',finance:'All-time totals in DH'};
 root.innerHTML=bar(sections[key],info[key]||'Records from the Dell',btn('Refresh','refresh')+(allowed('add')?btn(black?'Add name':'Add record','add','primary'):''))+'<input class="biSearch" type="search" aria-label="Search" placeholder="'+(black?'Search a client name…':'Search…')+'"><p role="alert"></p><p class="biCount" role="status"></p><div class="biList"></div>';
 const search=root.querySelector('input');
 const rows=result.rows.sort((a,b)=>black?a.name.localeCompare(b.name):String(b.start||b.date||b.dueDate||'').localeCompare(String(a.start||a.date||a.dueDate||'')));
 const list=root.querySelector('.biList');
 const draw=()=>{
  const q=norm(search.value),matches=rows.filter(v=>norm(Object.entries(v).filter(([k])=>k!=='id').map(([,x])=>x).join(' ')).includes(q));
  root.querySelector('.biCount').textContent=black&&q?(matches.some(v=>norm(v.name)===q)?'Name found on Black Liste':matches.length?matches.length+' similar names':'No matching name on Black Liste'):matches.length+' '+(matches.length===1?'record':'records');
  list.innerHTML=matches.map(v=>{
   const i=rows.indexOf(v);
   const detail=black?'<strong>'+esc(v.name)+'</strong>':'<div class="biDetails">'+Object.entries(v).filter(([k,x])=>k!=='id'&&x!=='').map(([k,x])=>'<div><small>'+esc(label(k))+'</small><b>'+esc(typeof x==='boolean'?x?'Yes':'No':String(x).replace(/(\d)T(\d)/,'$1 $2'))+'</b></div>').join('')+'</div>';
   return '<article>'+detail+'<div class="biActions">'+(allowed('edit')?btn('Edit','edit'+i):'')+(allowed('delete')?btn('Remove','delete'+i,'danger'):'')+'</div></article>';
  }).join('');
 };
 search.oninput=draw;draw();
 const update=async payload=>{
  const fresh=await send({...payload,section:key,revision:result.revision});
  if(root.isConnected&&root.contains(search))records(root,key,rights,send,fresh);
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
   const add=op==='add',fields=[...formFields[key]];
   let select='';
   if(key==='bookings'&&add){
    fields.push('start','end','price','amountReceived');
    select='<label>Vehicle<select name="vehicle" required><option value="">Select vehicle</option>'+Object.entries(result.vehicles).map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select></label>';
   }
   const types={date:'date',amount:'number',start:'datetime-local',end:'datetime-local',dueDate:'datetime-local',price:'number',amountReceived:'number'};
   popup((add?'Add ':'Edit ')+(black?'name':sections[key]),'<div class="biForm">'+select+fields.map(k=>field(k,row?.[k]??(k==='amountReceived'?0:''),types[k],['agent','location'].includes(k))).join('')+'</div>',values=>update({action:add?'add':'edit',id:row?.id,fields:values}));
  }catch(err){error(root,err)}
 };
}
export async function owner(root,key,getToken){
 const send=async p=>request('/team',p,'Bearer '+await getToken());
 try{
  if(key==='team')team(root,send,(await send({action:'team'})).members);
  else records(root,key,['view','add','edit','delete'],send,await send({action:'view',section:key}));
 }catch(e){error(root,e);root.firstChild?.nodeType===3&&root.firstChild.remove()}
}
export async function staff(email,password){
 const account=await request('/staff',{action:'login',email,password});
 const auth='Staff '+account.token;
 const exit=()=>location.replace(location.pathname);
 const send=async p=>{
  try{return await request('/staff',p,auth)}
  catch(e){if(e.status===401)exit();throw e}
 };
 const keys=Object.keys(sections).filter(k=>account.permissions[k]?.includes('view'));
 const shell=document.createElement('section');shell.className='biAccess biStaff';
 shell.innerHTML='<header><strong>Black Iris Cars</strong><span>'+esc(account.name)+'</span>'+btn('Sign out','logout')+'</header><div class="biInner"><nav>'+keys.map(k=>btn(sections[k],k)).join('')+'</nav><div class="biBody"></div></div>';
 for(const el of document.body.children)el.inert=true;
 document.body.append(shell);
 const body=shell.querySelector('.biBody');
 let sequence=0;
 async function show(k){
  const id=++sequence;body.onclick=null;body.textContent='Loading…';
  shell.querySelectorAll('nav button').forEach(b=>b.classList.toggle('primary',b.dataset.act===k));
  try{
   const data=await send({action:'view',section:k});
   if(id===sequence)records(body,k,account.permissions[k],send,data);
  }catch(e){if(id===sequence)body.textContent=e.message}
 }
 shell.querySelector('nav').onclick=e=>{if(e.target.dataset.act)show(e.target.dataset.act)};
 shell.querySelector('header button').onclick=async()=>{shell.remove();try{await send({action:'logout'})}finally{exit()}};
 if(keys.length)show(keys[0]);else body.textContent='No sections assigned. Ask the owner to enable access.';
 const check=()=>send({action:'check'}).catch(()=>{});
 setInterval(check,20000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 window.addEventListener('pageshow',e=>{if(e.persisted)exit()});
}
