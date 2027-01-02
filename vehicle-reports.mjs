// Calendar months, inclusive endpoints. Only the current Compare snapshot is used.
export function offset(month,n){
  const [y,m]=month.split("-").map(Number);
  return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);
}
export function summarize(fleet,from,to,usage){
  const start=from+"-01", until=offset(to,1)+"-01";
  let cash=0,revenue=0,due=0,count=0,billed=0,used=0,capacity=0,cars=0,months=0;
  for(const car of fleet){
    const u=usage(start,until,car.since,car.intervals);
    const rental=u["Rental days"]||0;
    let pickups=0;
    for(const b of car.trips){
      if(b.date<start||b.date>=until)continue;
      revenue+=b.revenue;cash+=b.cash;due+=b.due;billed+=b.days;pickups++;
    }
    count+=pickups;
    if((car.retired||car.historical)&&!rental&&!pickups)continue;
    const available=rental+(u["Unused days"]||0);
    if(!available)continue;
    cars++; used+=rental;capacity+=available;
    const first=car.since>start?car.since:start;
    const month=first.slice(0,7);
    const index=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7));
    months+=index(to)-index(month)+1-(Number(first.slice(8))-1)/new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
  }
  return {cash,revenue,due,count,cars,used:capacity?used:null,
    occupancy:capacity?100*used/capacity:null,rate:billed?revenue/billed:null,
    monthly:months?revenue/months:null};
}
export function sameFleet(fleet,a,b){
  const first=(a<b?a:b)+"-01";
  return fleet.filter(c=>!c.retired&&!c.historical&&(!c.since||c.since<=first));
}
export function modelName(label){
  const name=(label||"").split("·")[0].trim().replace(/\s+/g," ");
  return [/^(renault )?clio( 5| v)?$/i,/^(peugeot |p ?)?208$/i,/^(hyundai )?i ?20$/i,/^(dacia )?logan$/i,/^(dacia )?sandero$/i]
    .map((r,i)=>r.test(name)?["Clio 5","Peugeot 208","Hyundai i20","Logan","Sandero"][i]:"").find(Boolean)||name.toUpperCase();
}
export function showReport({mode,fleet,period,today,money,esc,detail,usage}){
  const lang=document.documentElement.lang;
  const t=(en,fr,ar)=>lang==="fr"?fr:lang==="ar"?ar:en;
  const titles=[t("Monthly history","Évolution mensuelle","التطور الشهري"),t("Compare periods","Comparer deux périodes","مقارنة فترتين"),t("By model","Par modèle","حسب الطراز")];
  const labels={cash:t("Cash received","Montant encaissé","المبلغ المحصل"),revenue:t("Revenue","Chiffre d’affaires","الإيرادات"),due:t("Balance due","Reste à payer","المتبقي"),used:t("Rental days","Jours loués","أيام الكراء"),occupancy:t("Occupancy","Taux d’occupation","نسبة الإشغال"),rate:t("Daily rate","Tarif moyen par jour","متوسط السعر اليومي"),count:t("Bookings","Réservations","الحجوزات")};
  const keys=Object.keys(labels);
  const end=period==="all"?today.slice(0,7):period;
  labels.monthly=t("Monthly revenue per car","CA mensuel par véhicule","الإيراد الشهري لكل سيارة");
  const locale=t("en-GB","fr-FR","ar-MA");
  const date=(m,short=false)=>new Date(m+"-01T12:00:00Z").toLocaleDateString(locale,{month:short?"short":"long",year:short?"2-digit":"numeric",timeZone:"UTC"});
  const fmt=(k,v)=>v==null?"—":k==="occupancy"?Math.round(v*10)/10+"%":["used","count"].includes(k)?String(v):money(v);
  const select=(id,label,opts,active)=>'<label>'+label+'<select id="'+id+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===active?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
  const current=today.slice(0,7);
  const initial=mode===0?offset(end,-11):mode===1?offset(end,-1):period==="all"?offset(end,-11):end;
  const ranges={a:[initial,mode===1?initial:end],b:[end,end]};
  const monthFmt=new Intl.DateTimeFormat(locale,{month:'short',year:'numeric',timeZone:'UTC'});
  const stampMonth=m=>monthFmt.format(new Date(m+'-01'));
  const pair=(a,b)=>'<div class="vrPair">'+a+b+'</div>';
  const trigger=(id,label)=>'<div class="vrDateLabel">'+label+'<button type="button" class="vrDate" data-range="'+id+'" aria-expanded="false" aria-controls="vrCalendar"><span></span><i class="far fa-calendar" aria-hidden="true"></i></button></div>';
  const dates=(mode===1?pair(trigger("a",t("First period","Première période","الفترة الأولى")),trigger("b",t("Second period","Deuxième période","الفترة الثانية"))):trigger("a",mode===0?t("12-month window","Période de 12 mois","فترة 12 شهراً"):t("Period","Période","الفترة")))+'<div id="vrCalendar" hidden></div>';
  const cars=select("reportCar",t("Vehicle","Véhicule","السيارة"),[["all",t("All vehicles","Tous les véhicules","كل السيارات")],...fleet.map((c,i)=>[i,c.name])]);
  const metric=select('reportMetric',t("Show","Afficher","المؤشر"),(mode===2?['monthly','occupancy','revenue','count','cash','rate','used','due']:keys).map(k=>[k,labels[k]]),mode===2?'monthly':'revenue');

  const controls=mode===0?pair(cars,metric)+dates:mode===1?cars+dates+
    '<label class="vrCheck"><input type="checkbox" id="sameCars">'+t("Only cars in service in both periods","Véhicules présents sur les deux périodes","السيارات المشتركة في الفترتين فقط")+'</label>':metric+dates;
  const style=`<style>
  #irisDialog:has(#vehicleAnalysis){width:min(95vw,740px);padding:0;max-height:92dvh;color:var(--navy);overflow:auto}
  #irisDialog:has(#vehicleAnalysis)>button{float:right;margin:12px 14px 0 0;min-height:34px;padding:6px 12px}
  #irisDialog:has(#vehicleAnalysis)>.irisPanel{border:none;margin:0;padding:18px;box-shadow:none}
  #irisDialog:has(#vehicleAnalysis) h3{font-size:18px;margin:0 0 20px;line-height:26px}
  #vehicleAnalysis{clear:both;display:grid;gap:12px;font-size:14px;grid-template-columns:minmax(0,1fr)}
  #vehicleAnalysis label{display:block;min-width:0;color:var(--slate);font-size:12px;font-weight:600}
  #vehicleAnalysis select{display:block;padding:9px;width:100%;min-width:0;border:1px solid #d3dfe8;border-radius:10px;background:white;color:var(--navy);font-size:14px;margin-top:4px;text-overflow:ellipsis}
  #vehicleAnalysis .vrCheck{display:flex;gap:8px;align-items:center;cursor:pointer}
  #vehicleAnalysis input[type=checkbox]{width:16px;height:16px;accent-color:var(--teal)}
  .vrPair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .vrRow{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
  .vrBlock{padding:13px 0;border-top:1px solid #e4ecf1}
  .vrPanel{padding:12px;background:#f0f7f6;border-radius:12px}
  #vehicleAnalysis small{font-size:12px;color:#50667b}
  #vehicleAnalysis strong{font-size:clamp(19px,4vw,26px);font-weight:750;letter-spacing:-.04em}
  #vehicleAnalysis details{padding:10px 0;color:var(--slate);font-size:13px}
  #vehicleAnalysis summary{cursor:pointer;font-weight:650;color:var(--teal)}
  #vehicleAnalysis svg{width:100%;display:block;touch-action:pan-y;cursor:crosshair;direction:ltr}
  .vrTrack{height:10px;border-radius:6px;background:#edf2f6;overflow:hidden;margin:5px 0}
  .vrTrack i{display:block;height:100%;border-radius:6px}
  #vehicleAnalysis .vrActive{color:#086d66;font-weight:700}
  @media(max-width:500px){#irisDialog:has(#vehicleAnalysis)>.irisPanel{padding:14px}#irisDialog:has(#vehicleAnalysis) h3{font-size:16px}#vehicleAnalysis select{padding:9px 5px;font-size:13px}}
  .vrDateLabel{font-size:12px;font-weight:600;color:var(--slate);min-width:0}
  #vehicleAnalysis .vrDate{width:100%;margin-top:4px;display:flex;align-items:center;justify-content:space-between;gap:5px;border:1px solid #d3dfe8;padding:9px 11px;border-radius:10px;background:white;color:var(--navy);font-size:14px;min-height:44px;text-align:start}
  .vrDate i{color:var(--teal)}
  #vehicleAnalysis .vrDate[aria-expanded=true]{border-color:var(--teal);background:#effaf7}
  #vrCalendar{padding:12px;border:1px solid #d7e5e8;background:white;border-radius:15px;box-shadow:0 6px 18px #183c560d}
  #vrCalendar button{border-radius:9px;min-height:40px;font-weight:600;color:var(--navy);font-size:14px}
  #vrCalendar button:hover{background:#eaf4f5}
  .vrQuick{display:flex;flex-wrap:wrap;gap:6px}
  #vrCalendar .vrQuick button,#vrCalendar [data-cancel]{padding:5px 9px;background:#eef5f6;color:var(--teal);font-size:12px;min-height:34px}
  .vrMode{display:grid;grid-template-columns:1fr 1fr;background:#eef3f7;padding:3px;border-radius:11px;margin-top:12px}
  #vrCalendar .vrMode button[aria-pressed=true]{background:white;color:var(--teal);box-shadow:0 1px 4px #132b4520}
  .vrYear{display:flex;justify-content:space-between;align-items:center;font-size:18px;margin:9px 0}
  #vrCalendar .vrYear button{font-size:25px;width:42px;line-height:1;background:#f5f8fa;color:var(--teal)}
  .vrGrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:12px}
  #vrCalendar .vrGrid button{background:#f6f9fb}
  #vrCalendar .vrGrid .vrBetween{color:var(--teal);background:#dbf1eb}
  #vrCalendar .vrGrid button[aria-pressed=true]{background:var(--teal);color:white}
  #vrCalendar .vrGrid button:hover{box-shadow:inset 0 0 0 1px var(--teal)}
  #vrCalendar .vrRow small{flex:1}
  @media(max-width:480px){.vrGrid{grid-template-columns:repeat(3,minmax(0,1fr))}#vehicleAnalysis .vrDate{font-size:13px;padding:8px}.vrQuick{gap:4px}#vrCalendar .vrQuick button{font-size:11px}}
  </style>`;
  detail(titles[mode],style+'<div id="vehicleAnalysis" translate="no" dir="'+(lang==='ar'?'rtl':'ltr')+'">'+controls+'<div id="reportResult"></div>'+
    '<details><summary>'+t("How to read this","Lire les résultats","طريقة الحساب")+'</summary>'+
    t("Money is grouped by pickup month. Only matched bookings count, including future bookings. Occupancy uses days in service. A missing start date counts the whole period. A dash means there is no basis for a calculation.",
    "Montants par mois de départ. Seules les réservations associées comptent, y compris les départs futurs. Occupation sur les jours en service. Sans date de début, la période entière compte. Un tiret indique une valeur non calculable.",
    "المبالغ حسب شهر التسليم. الحجوزات المرتبطة فقط بما فيها المقبلة. الإشغال حسب أيام الخدمة. بدون تاريخ بداية تحسب الفترة كاملة. الشرطة تعني أن الحساب غير متاح.")+
    (mode===2?t(" Revenue per car is divided by months in service, including partial months."," Le CA par véhicule tient compte des mois partiels de mise en service."," يحسب الإيراد حسب أشهر الخدمة بما فيها أجزاء الشهر."):"")+'</details></div>');
  const root=document.getElementById("vehicleAnalysis"),out=root.querySelector("#reportResult");
  const el=id=>root.querySelector("#"+id),val=id=>el(id).value;
  const row=(a,b)=>'<div class="vrRow">'+a+b+'</div>';
  const bar=(v,max,color)=>'<div class="vrTrack"><i style="width:'+100*Math.abs(v)/Math.max(1,max)+'%;background:'+color+'"></i></div>';
  const empty='<p>'+t('No vehicles in service for these dates.','Aucun véhicule en service sur ces dates.','لا توجد سيارات في الخدمة لهذه الفترة.')+'</p>';
  const stats=(list,a,b)=>summarize(list,a,b,usage);
  function render(){
    const key=el("reportMetric")?.value;
    let list=mode===2||val("reportCar")==="all"?fleet:[fleet[+val("reportCar")]];
    if(mode===0){
      const dates=Array.from({length:12},(_,i)=>offset(ranges.a[1],i-11));
      const values=dates.map(m=>stats(list,m,m)[key]);
      const unit=key==='occupancy'?'%':['used','count'].includes(key)?'':'DH';
      out.innerHTML='<div class="vrPanel">'+row('<b>'+labels[key]+'</b>','<span id="vrDate"></span>')+'<strong id="vrValue" aria-live="polite"></strong></div><div id="vrPlot" dir="ltr"></div><small>'+t("Tap the line to see each month.","Touchez la courbe pour voir chaque mois.","المس الخط لعرض كل شهر.")+'</small>';
      plot(el('vrPlot'),dates,values,unit,locale,i=>{
        el('vrDate').textContent=date(dates[i]);
        el('vrValue').textContent=fmt(key,values[i]);
      });
      return;
    }
    const [a,last]=ranges.a,[b,stop]=ranges.b;
    if(last<a||stop<b){out.textContent=t('End month must follow the start month.','Vérifiez les dates de fin.','تحقق من تواريخ النهاية.');return}
    if(mode===1){
      const same=el('sameCars').checked;
      if(same)list=sameFleet(list,a,b);
      if(!list.length){out.innerHTML=empty;return}
      const x=stats(list,a,last),y=stats(list,b,stop);
      const stamp=(m,n)=>m===n?date(m):date(m,true)+' – '+date(n,true);
      out.innerHTML=(same?'<small>'+list.length+' '+t('shared vehicles','véhicules en commun','سيارات مشتركة')+'</small>':'')+keys.map(k=>{
        const v=x[k],w=y[k],max=Math.max(Math.abs(v),Math.abs(w));
        const line=(label,n,color)=>row('<small>'+label+'</small>','<b>'+fmt(k,n)+'</b>')+bar(n,max,color);
        return '<div class="vrBlock">'+row('<b>'+labels[k]+'</b>',change(k,v,w,fmt,t))+line(stamp(a,last),v,'#99acbf')+line(stamp(b,stop),w,'#167f76')+'</div>';
      }).join('');
      return;
    }
    const groups=new Map();
    for(const c of list){
      const model=modelName(c.model)||t("Unknown model","Modèle inconnu","طراز غير معروف");
      if(!groups.has(model))groups.set(model,[]);
      groups.get(model).push(c);
    }
    const ranking=[...groups].map(([name,c])=>[name,stats(c,a,last)]).filter(([,v])=>v.cars||v.count)
      .sort((a,b)=>(b[1][key]??-Infinity)-(a[1][key]??-Infinity));
    const max=Math.max(...ranking.map(([,v])=>Math.abs(v[key])));
    out.innerHTML=ranking.map(([name,v],i)=>'<div class="vrBlock">'+
      row('<b>'+(i+1)+'. '+esc(name)+'</b>','<b class="vrActive">'+fmt(key,v[key])+'</b>')+
      bar(v[key],max,i?'#66aba4':'#086d66')+'<small>'+v.cars+' '+(v.cars===1?t('car','véhicule','سيارة'):t('cars','véhicules','سيارات'))+' · '+labels.occupancy+' '+fmt('occupancy',v.occupancy)+' · '+v.count+' '+labels.count.toLowerCase()+'</small></div>').join('')||empty;
  }
  root.addEventListener('change',render);
  const calendar=el('vrCalendar');
  let active='',year,rangeMode=false,first='';
  const monthNames=new Intl.DateTimeFormat(locale,{month:'short',timeZone:'UTC'});
  const buttons=[...root.querySelectorAll('[data-range]')];
  function paintDates(){
    for(const btn of buttons){
      const id=btn.dataset.range,[a,b]=ranges[id];
      const label=stampMonth(a)+(a===b?'':' – '+stampMonth(b));
      btn.querySelector('span').textContent=label;
      btn.setAttribute('aria-label',btn.parentNode.firstChild.textContent+' '+label);
      btn.setAttribute('aria-expanded',String(active===id));
    }
  }
  function closeDates(focus=true){
    const btn=buttons.find(b=>b.dataset.range===active);
    active='';first='';calendar.hidden=true;paintDates();
    if(focus)btn?.focus({preventScroll:true});
  }
  function applyDates(a,b){
    ranges[active]=[a,b];closeDates();render();
  }
  const action=(kind,value,label,opts='')=>'<button type="button" data-'+kind+'="'+value+'" '+opts+'>'+label+'</button>';
  function drawDates(){
    const [start,finish]=ranges[active];
    const presets=[
      ...(mode===0?[]:[['now',t("This month","Ce mois","هذا الشهر")],['previous',t("Last month","Mois dernier","الشهر الماضي")]]),
      ['rolling',t("Last 12 months","12 derniers mois","آخر 12 شهراً")],
      ['year',t("This year","Cette année","هذه السنة")],['past',t("Last year","Année passée","السنة الماضية")]
    ];
    const hint=mode===0?t("Select the last month","Choisissez le dernier mois","اختر آخر شهر"):
      first?t("Select the end month","Choisissez le mois de fin","اختر شهر النهاية")+' · '+stampMonth(first):
      rangeMode?t("Select the start month","Choisissez le mois de début","اختر شهر البداية"):t("Select a month","Choisissez un mois","اختر شهراً");
    calendar.hidden=false;
    calendar.innerHTML='<div class="vrQuick">'+presets.map(([k,l])=>action('preset',k,l)).join('')+'</div>'+
      (mode===0?'':'<div class="vrMode">'+action('span','one',t('One month','Un mois','شهر واحد'),'aria-pressed="'+!rangeMode+'"')+action('span','many',t('Date range','Plusieurs mois','عدة أشهر'),'aria-pressed="'+rangeMode+'"')+'</div>')+
      '<div class="vrYear" dir="ltr">'+action('year','-1','‹','aria-label="'+t('Previous year','Année précédente','السنة السابقة')+'"')+'<b>'+year+'</b>'+action('year','1','›','aria-label="'+t('Next year','Année suivante','السنة التالية')+'"')+'</div>'+
      '<div class="vrGrid">'+Array.from({length:12},(_,i)=>{
        const m=year+'-'+String(i+1).padStart(2,'0');
        const edge=first?m===first:m===start||m===finish;
        return action('month',m,monthNames.format(new Date(m+'-01')),'aria-label="'+esc(date(m))+'" aria-pressed="'+edge+'" class="'+(!first&&m>start&&m<finish?'vrBetween':'')+'"');
      }).join('')+'</div><div class="vrRow"><small aria-live="polite">'+hint+'</small>'+action('cancel','1',t('Cancel','Annuler','إلغاء'))+'</div>';
    paintDates();
  }
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn){if(!calendar.contains(e.target))closeDates(false);return}
    const d=btn.dataset;
    if(d.range){
      if(active===d.range)return closeDates();
      active=d.range;first='';
      const [a,b]=ranges[active];
      year=+b.slice(0,4);rangeMode=mode!==0&&a!==b;
      drawDates();return;
    }
    if(!active)return;
    if(d.cancel)return closeDates();
    if(d.year){
      year=Math.min(9998,Math.max(1901,year+Number(d.year)));drawDates();
      calendar.querySelector('[data-year="'+d.year+'"]').focus({preventScroll:true});return;
    }
    if(d.span){rangeMode=d.span==='many';first='';drawDates();calendar.querySelector('[data-span="'+d.span+'"]').focus({preventScroll:true});return}
    if(d.preset){
      const y=+current.slice(0,4)-(d.preset==='past'?1:0);
      if(d.preset==='rolling')return applyDates(offset(current,-11),current);
      if(['year','past'].includes(d.preset))return applyDates(y+'-01',y+'-12');
      const m=d.preset==='previous'?offset(current,-1):current;
      return applyDates(m,m);
    }
    if(d.month){
      const m=d.month;
      if(mode===0)return applyDates(offset(m,-11),m);
      if(!rangeMode)return applyDates(m,m);
      if(first)return applyDates(...[first,m].sort());
      first=m;drawDates();calendar.querySelector('[data-month="'+m+'"]').focus({preventScroll:true});
    }
  });
  root.addEventListener('keydown',e=>{
    if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closeDates()}
  });
  paintDates();

  render();
}
function change(k,x,y,fmt,t){
  if(x==null||y==null)return '<span>—</span>';
  const diff=Math.round((y-x)*100)/100;
  const sign=diff>0?'+':diff<0?'−':'';
  const pts=k==='occupancy';
  const value=pts?Math.round(Math.abs(diff)*10)/10+' '+t('pts','pts','نقطة'):fmt(k,Math.abs(diff));
  const percent=!pts&&x&&diff?' ('+sign+Math.round(Math.abs(diff/x)*1000)/10+'%)':'';
  return '<b dir="ltr" style="color:'+(diff>0?'#08746c':diff<0?'#aa4237':'#64748b')+'">'+sign+value+percent+'</b>';
}

// Use actual month observations. Missing months break the line instead of becoming zero.
export function scale(values,unit){
  const low=Math.min(0,...values),high=unit==='%'?100:Math.max(1,...values);
  const target=(high-low)/4,base=10**Math.floor(Math.log10(target));
  const step=unit==='%'?25:(unit===""?Math.ceil:Math.round)(Math.max(1,([1,2,2.5,3,4,5,6,8,10].find(n=>n*base>=target)||10)*base));
  return {min:Math.floor(low/step)*step,max:Math.ceil(high/step)*step,step};
}
function plot(host,months,values,unit,locale,select){
  const {min,max,step}=scale(values,unit);
  const fmt=new Intl.NumberFormat(locale,{notation:'compact',maximumFractionDigits:2});
  const month=new Intl.DateTimeFormat(locale,{month:'short',timeZone:'UTC'});
  const width=Math.max(260,host.clientWidth),compact=width<490;
  const left=compact?48:68,right=width-16,top=32,bottom=compact?204:250;
  const x=i=>left+(right-left)*i/11,y=v=>bottom-(v-min)/(max-min)*(bottom-top);
  const paths=[];
  let ticks='',points='',segment=[];
  for(let v=min;v<=max+step/100;v+=step){
    ticks+='<path d="M'+left+' '+y(v)+' H'+right+'" stroke="#dde6ee"/><text x="'+(left-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+fmt.format(v)+(unit==='%'?'%':'')+'</text>';
  }
  months.forEach((m,i)=>{
    const label=month.format(new Date(m+'-01')).replace('.','');
    const pos=x(i);
    ticks+='<text transform="translate('+pos+' '+(bottom+16)+') rotate(-45)" text-anchor="end">'+label+' '+m.slice(2,4)+'</text>';
    if(values[i]==null){segment=[];return}
    if(!segment.length)paths.push(segment);
    segment.push([pos,y(values[i])]);
    points+='<circle cx="'+pos+'" cy="'+y(values[i])+'" r="3.6" fill="white" stroke="#346bd1" stroke-width="2"/>';
  });
  const lines=paths.map(p=>{
    const d="M"+p.map(pt=>pt.join(" ")).join(" L");
    return '<path d="'+d+' V'+bottom+' H'+p[0][0]+' Z" fill="url(#vrBlue)"/><path d="'+d+'" fill="none" stroke="#346bd1" stroke-linejoin="round" stroke-width="3"/>';
  }).join('');
  host.innerHTML='<svg role="slider" tabindex="0" aria-label="'+months[0]+' – '+months[11]+'" aria-valuemin="1" aria-valuemax="12" viewBox="0 0 '+width+' '+(bottom+72)+'" font-size="'+(compact?10:12)+'" fill="#51667b"><defs><linearGradient id="vrBlue" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#508bf5" stop-opacity=".36"/><stop offset="1" stop-color="#508bf5" stop-opacity=".025"/></linearGradient></defs><text x="'+(left-6)+'" y="15" text-anchor="end">'+(unit==='DH'?unit:'')+'</text>'+ticks+lines+points+'<line id="vrGuide" y1="'+top+'" y2="'+bottom+'" stroke="#346bd1" stroke-dasharray="4 4"/><circle id="vrPoint" r="5" fill="#245abb" stroke="white" stroke-width="1.5"/></svg>';
  const svg=host.querySelector('svg'),guide=host.querySelector('line'),dot=host.querySelector('#vrPoint');
  let i=11;
  function show(n){
    i=Math.max(0,Math.min(11,n));
    guide.setAttribute('x1',x(i));guide.setAttribute('x2',x(i));
    dot.setAttribute('cx',x(i));dot.setAttribute('cy',y(values[i]));
    dot.style.display=values[i]==null?'none':'';
    svg.setAttribute('aria-valuenow',i+1);
    svg.setAttribute('aria-valuetext',months[i]+' '+(values[i]==null?'—':values[i].toFixed(1)+' '+unit));
    select(i);
  }
  svg.onpointerdown=svg.onpointermove=e=>{
    const rect=svg.getBoundingClientRect();
    show(Math.round(((e.clientX-rect.left)*width/rect.width-left)*11/(right-left)));
  };
  svg.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();show(({ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:11})[e.key]);
    }
  };
  show(11);
}
