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
  const begin=offset(end,-11);
  const field=(label,html)=>'<label style="min-width:0;font-size:13px;font-weight:600">'+label+html+'</label>';
  const month=(id,label,value)=>field(label,'<input style="width:100%;min-width:0;display:block;padding:8px 6px;margin-top:4px;border:1px solid #cedee5;border-radius:10px;background:white;color:var(--navy);font-size:14px;font-weight:400" type="month" min="1900-01" max="9998-12" id="'+id+'" value="'+esc(value)+'">');
  const range=(id,a,b)=>'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:8px">'+month(id,t("From","De","من"),a)+month(id+"End",t("Through","À","إلى"),b)+'</div>';
  const select=(id,label,items)=>field(label,'<select style="width:100%;min-width:0;display:block;padding:8px 6px;margin-top:4px;border:1px solid #cedee5;border-radius:10px;background:white;color:var(--navy);font-size:14px;font-weight:400" id="'+id+'">'+items.map(([v,l])=>'<option value="'+v+'">'+esc(l)+'</option>').join("")+'</select>');
  const cars=select("reportCar",t("Vehicle","Véhicule","السيارة"),[["all",t("All vehicles","Tous les véhicules","كل السيارات")],...fleet.map((c,i)=>[i,c.name])]);
  const prev=t("Earlier period","Période de référence","الفترة المرجعية"),next=t("Comparison period","Période comparée","فترة المقارنة");
  const inputs=mode===0?cars+select("reportMetric",t("Metric","Indicateur","المؤشر"),Object.entries(labels))+month("last",t("12 months ending","12 mois se terminant en","آخر شهر في السنة المعروضة"),end):
    mode===1?cars+'<b>'+prev+'</b>'+range("a",offset(end,-1),offset(end,-1))+'<b>'+next+'</b>'+range("b",end,end)+
    '<label><input style="width:auto" type="checkbox" id="sameCars"> '+t("Same vehicles only","Mêmes véhicules uniquement","نفس السيارات فقط")+'</label>':
    range("a",period==="all"?begin:end,end);
  detail(titles[mode],'<div id="vehicleAnalysis" translate="no" style="display:grid;gap:10px;min-width:0">'+inputs+'<div aria-live="polite" id="reportResult"></div></div>');
  const root=document.getElementById("vehicleAnalysis");
  const out=root.querySelector("#reportResult"),el=id=>root.querySelector("#"+id),val=id=>el(id).value;
  const fmt=(k,v)=>v==null?"—":k==="occupancy"?Math.round(v*10)/10+"%":["used","count","cars"].includes(k)?String(v):money(v);
  const note=s=>'<p class="quiet" style="margin:8px 0">'+s+'</p>';
  const row=(a,b)=>'<div style="display:flex;justify-content:space-between;gap:6px;padding:5px 0;flex-wrap:wrap"><span>'+a+'</span><b>'+b+'</b></div>';
  const card=s=>'<div style="border-top:1px solid #dbe6eb;padding:10px 0">'+s+'</div>';
  const stats=(list,a,b)=>summarize(list,a,b,usage);
  function render(){
    if([...root.querySelectorAll('input[type=month]')].some(i=>!/^\d{4}-(0[1-9]|1[012])$/.test(i.value)||i.value<i.min||i.value>i.max)||
      (mode&&val("a")>val("aEnd"))||(mode===1&&val("b")>val("bEnd"))){
      out.innerHTML=note(t("Check the months.","Vérifiez les mois.","تحقق من الأشهر"));return;
    }
    let list=mode===2||val("reportCar")==="all"?fleet:[fleet[+val("reportCar")]];
    let html="";
    if(mode===0){
      const key=val("reportMetric"),dates=Array.from({length:12},(_,i)=>offset(val("last"),i-11));
      const values=dates.map(d=>stats(list,d,d)[key]);
      const max=key==="occupancy"?100:Math.max(1,...values.map(Math.abs));
      const date=new Intl.DateTimeFormat(t("en-GB","fr-FR","ar-MA"),{month:"short",year:"numeric",timeZone:"UTC"});
      html=dates.map((d,i)=>row(date.format(new Date(d+"-01")),fmt(key,values[i]))+
        '<div style="height:6px;border-radius:6px;background:#e6eef1;margin-bottom:6px"><div style="height:100%;border-radius:6px;background:var(--teal);width:'+100*Math.abs(values[i])/max+'%"></div></div>').join("");
    }else if(mode===1){
      if(el("sameCars").checked){
        list=sameFleet(list,val("a"),val("b"));
        html=note(t("Active before both periods","En service au début des deux périodes","في الخدمة منذ بداية الفترتين")+" · "+list.length);
      }
      const a=stats(list,val("a"),val("aEnd")),b=stats(list,val("b"),val("bEnd"));
      if(el("sameCars").checked&&!list.length){out.innerHTML=html;return;}
      html+=note(prev+" → "+next)+keys.map(k=>{
        const x=a[k],y=b[k];
        let change="—";
        if(x!=null&&y!=null){
          const pts=k==="occupancy";
          if(pts||x||!y){
            const delta=Math.round((pts?y-x:x?100*(y-x)/Math.abs(x):0)*10)/10;
            change=(delta>0?"+":"")+delta+(pts?" "+t("pts","pts","نقطة"):"%");
          }
        }
        return card(row(labels[k],change)+'<bdi dir="ltr">'+fmt(k,x)+" → "+fmt(k,y)+'</bdi>');
      }).join("");
    }else{
      const groups=new Map();
      for(const c of list){
        const key=modelName(c.model)||t("Unknown model","Modèle inconnu","طراز غير معروف");
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(c);
      }
      html=[...groups].map(([name,cars])=>[name,stats(cars,val("a"),val("aEnd"))])
        .filter(([,v])=>v.cars||v.count).sort((a,b)=>b[1].monthly-a[1].monthly)
        .map(([name,v])=>card('<strong style="color:var(--teal)">'+esc(name)+'</strong>'+
          row(t("Cars","Véhicules","السيارات"),v.cars)+
          row(t("Monthly revenue / car","CA mensuel par véhicule","الإيراد الشهري للسيارة"),fmt("monthly",v.monthly))+
          row(labels.occupancy,fmt("occupancy",v.occupancy))+row(labels.revenue,fmt("revenue",v.revenue))+row(labels.count,v.count))).join("")||
        note(t("No vehicles in service.","Aucun véhicule en service.","لا توجد سيارات في الخدمة"));
    }
    if(mode===2)html+=note(t("Monthly revenue per car uses months in service, prorated for partial months.","Le CA mensuel par véhicule tient compte des mois partiels de mise en service.","يحسب الإيراد الشهري حسب أشهر الخدمة مع احتساب أجزاء الشهر."));
    out.innerHTML=html+note(t("Matched bookings only. Money follows pickup month. Occupancy counts calendar days in service, including future bookings. Missing start dates count from the period start.",
      "Réservations associées uniquement. Montants par mois de départ. Occupation sur les jours en service, réservations futures incluses. Sans date de mise en service, la période entière compte.",
      "الحجوزات المرتبطة فقط. المبالغ حسب شهر التسليم. الإشغال حسب أيام الخدمة مع الحجوزات المقبلة. بدون تاريخ بداية تحسب الفترة كاملة."));
  }
  root.addEventListener("change",render);
  render();
}
