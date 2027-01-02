const strings = `
Menu|Menu|القائمة
Today|Aujourd’hui|اليوم
Tomorrow|Demain|غدًا
Yesterday|Hier|أمس
Bookings|Réservations|الحجوزات
Planning|Planning|الجدول
Finance & Reports|Finances et rapports|المالية والتقارير
Fleet|Parc automobile|الأسطول
My vehicles|Mes véhicules|سياراتي
Compare vehicles|Comparer les véhicules|مقارنة السيارات
Compare|Comparer|مقارنة
Cash received|Montant encaissé|المبلغ المحصّل
Revenue|Chiffre d’affaires|الإيرادات
Balance due|Reste à payer|المبلغ المتبقي
Rental days|Jours de location|أيام الكراء
Occupancy|Taux d’occupation|نسبة الإشغال
Unused days|Jours sans location|أيام بدون كراء
Daily rate|Tarif journalier|السعر اليومي
Future bookings|Réservations à venir|الحجوزات القادمة
Period|Période|الفترة
Month|Mois|الشهر
In service since|En service depuis le|في الخدمة منذ
Your cars|Vos véhicules|سياراتك
Tap a car to see its bookings.|Touchez un véhicule pour voir ses réservations.|اضغط على السيارة لعرض حجوزاتها.
How totals are calculated|Mode de calcul|طريقة الحساب
Revenue includes the full rental price and extras, grouped by pickup date. Rental days count distinct calendar days, including partial days and future bookings. Rental days, occupancy and unused days start on the later of the period start and the vehicle’s first day in service. A dash means the vehicle was not yet in service.|Le chiffre d’affaires inclut la location et les suppléments, selon la date de départ. Les jours de location sont comptés une seule fois, y compris les journées partielles et les réservations à venir. Le décompte des jours et le taux d’occupation commencent au début de la période ou à la mise en service si elle est plus récente. Un tiret indique que le véhicule n’était pas encore en service.|تشمل الإيرادات ثمن الكراء والإضافات حسب تاريخ الانطلاق. يُحسب كل يوم مرة واحدة، بما في ذلك الأيام الجزئية والحجوزات القادمة. يبدأ احتساب الأيام ونسبة الإشغال من بداية الفترة أو تاريخ دخول السيارة إلى الخدمة، أيهما أحدث. تعني الشرطة أن السيارة لم تدخل الخدمة بعد.
Tasks & alerts|Tâches et alertes|المهام والتنبيهات
Office expenses|Dépenses du bureau|مصاريف المكتب
Bank transfers|Virements bancaires|التحويلات البنكية
Public catalogue|Catalogue public|الكتالوج العام
Inventory|Inventaire|المخزون
Facturation|Facturation|الفواتير
Contracts|Contrats|العقود
Website|Site web|الموقع
Black List|Liste noire|القائمة السوداء
View saved records|Consulter les données enregistrées|عرض البيانات المحفوظة
Preparing offline copy…|Préparation des données hors ligne…|جارٍ إعداد النسخة المحلية…
Offline copy unavailable|Données hors ligne indisponibles|النسخة المحلية غير متاحة
Search before accepting a rental. A match is a warning only.|Vérifiez avant de louer. Une correspondance est un simple avertissement.|تحقق قبل قبول الكراء. التطابق مجرد تنبيه.
Search name or CIN…|Rechercher par nom ou CIN…|البحث بالاسم أو رقم البطاقة الوطنية…
Add person|Ajouter une personne|إضافة شخص
Edit person|Modifier la fiche|تعديل بيانات الشخص
Full name|Nom complet|الاسم الكامل
CIN (optional)|CIN (facultative)|رقم البطاقة الوطنية (اختياري)
Found on Black List|Présent sur la liste noire|موجود في القائمة السوداء
No match on Black List|Aucun résultat dans la liste noire|لا توجد نتيجة في القائمة السوداء
Remove|Retirer|إزالة
Sign out|Déconnexion|تسجيل الخروج
Daily schedule|Programme du jour|برنامج اليوم
Notifications|Notifications|الإشعارات
Day plan|Planning du jour|برنامج اليوم
Planning date|Date du planning|تاريخ الجدول
Check availability|Vérifier la disponibilité|التحقق من التوفر
All vehicles|Tous les véhicules|جميع السيارات
Filter by vehicle|Filtrer par véhicule|تصفية حسب السيارة
Free all day|Disponible toute la journée|متاحة طوال اليوم
No cars free for the full period.|Aucun véhicule disponible pour toute la période.|لا توجد سيارات متاحة طوال الفترة.
No cars in My vehicles.|Aucun véhicule dans « Mes véhicules ».|لا توجد سيارات في «سياراتي».
Free for the whole period|Disponible sur toute la période|متاحة طوال الفترة
Check before booking|Vérifier avant de réserver|تحقق قبل الحجز
Only cars with a registered plate can be checked.|Seuls les véhicules avec une immatriculation enregistrée peuvent être vérifiés.|يمكن التحقق فقط من السيارات ذات اللوحات المسجلة.
Book|Réserver|احجز
Returns|Retours|الاسترجاعات
Pickups|Départs|التسليمات
Returned|Restitué|تم الاسترجاع
Mark returned|Marquer comme restitué|تأكيد الاسترجاع
On rent all day|En location toute la journée|مؤجرة طوال اليوم
All day|Toute la journée|طوال اليوم
Pickup date|Date de départ|تاريخ التسليم
Pickup time|Heure de départ|وقت التسليم
Return date|Date de retour|تاريخ الاسترجاع
Return time|Heure de retour|وقت الاسترجاع
Choose pickup and return dates and times.|Choisissez les dates et heures de départ et de retour.|اختر تاريخ ووقت التسليم والاسترجاع.
Return must be after pickup.|Le retour doit avoir lieu après le départ.|يجب أن يكون الاسترجاع بعد التسليم.
No pickups or returns|Aucun départ ni retour|لا تسليمات ولا استرجاعات
Nothing scheduled for today.|Rien de prévu aujourd’hui.|لا شيء مقرر اليوم.
Nothing scheduled for tomorrow.|Rien de prévu demain.|لا شيء مقرر غدًا.
Mon|Lun.|الإثنين
Tue|Mar.|الثلاثاء
Wed|Mer.|الأربعاء
Thu|Jeu.|الخميس
Fri|Ven.|الجمعة
Sat|Sam.|السبت
Sun|Dim.|الأحد
Pickup|Départ|التسليم
Return|Retour|الاسترجاع
Departure|Départ|المغادرة
Next 10 days & overdue|10 prochains jours et retards|الأيام العشرة المقبلة والمهام المتأخرة
You’re up to date|Tout est à jour|كل شيء محدّث
No reminders due in the next 10 days.|Aucun rappel dans les 10 prochains jours.|لا تذكيرات خلال الأيام العشرة المقبلة.
Overdue|En retard|متأخر
Reminder|Rappel|تذكير
Task Manager|Gestion des tâches|إدارة المهام
＋ Task|＋ Tâche|＋ مهمة
Vehicle or personal task|Véhicule ou tâche personnelle|سيارة أو مهمة شخصية
Block for maintenance until (optional)|Immobiliser pour entretien jusqu’au (facultatif)|حجز للصيانة حتى (اختياري)
Description|Description|الوصف
Category|Catégorie|الفئة
General Task|Tâche générale|مهمة عامة
Finance / Check / Money|Finances / Chèque / Argent|مالية / شيك / نقود
Car Maintenance|Entretien du véhicule|صيانة السيارة
Urgent / Important|Urgent / Important|عاجل / مهم
Cost (DH) - Optional|Coût (DH) – facultatif|التكلفة (درهم) – اختيارية
Repeat?|Répéter ?|تكرار؟
One-time Task|Une seule fois|مرة واحدة
Weekly|Chaque semaine|أسبوعيًا
Monthly|Chaque mois|شهريًا
Yearly|Chaque année|سنويًا
Stop after how many times?|Nombre de répétitions|عدد مرات التكرار
Due Date|Échéance|تاريخ الاستحقاق
Create Task|Créer la tâche|إنشاء مهمة
Update Task|Modifier la tâche|تحديث المهمة
Pending Tasks|Tâches en attente|المهام المعلقة
Completed|Terminées|مكتملة
Edit|Modifier|تعديل
Delete|Supprimer|حذف
Cancel|Annuler|إلغاء
Save|Enregistrer|حفظ
Close|Fermer|إغلاق
Refresh|Actualiser|تحديث
Loading bookings…|Chargement des réservations…|جارٍ تحميل الحجوزات…
Loading your data…|Chargement des données…|جارٍ تحميل البيانات…
Available|Disponible|متاحة
Rented|Louée|مؤجرة
Maintenance|Entretien|صيانة
All|Tous|الكل
Search cars...|Rechercher une voiture…|البحث عن سيارة…
Vehicle|Véhicule|السيارة
Car Name|Nom de la voiture|اسم السيارة
Client Name|Nom du client|اسم الزبون
Contract #|N° de contrat|رقم العقد
Agent|Agent|الموظف
Location|Lieu|المكان
Deposit|Caution|الضمان
Financial Details|Détails financiers|التفاصيل المالية
Daily Price|Prix par jour|السعر اليومي
Total Days|Nombre de jours|عدد الأيام
Base Amount|Montant de base|المبلغ الأساسي
Extra Added|Supplément|مبلغ إضافي
Total Expected|Total prévu|المجموع المتوقع
Total Cash Received|Total encaissé|المبلغ المستلم
Balance Due (Rest)|Reste à payer|المبلغ المتبقي
Booking|Réservation|حجز
＋ Booking|＋ Réservation|＋ حجز
New booking|Nouvelle réservation|حجز جديد
Contract No. (optional)|N° de contrat (facultatif)|رقم العقد (اختياري)
Daily Price (DH)|Prix par jour (DH)|السعر اليومي (درهم)
Amount Received (Advance)|Avance reçue|التسبيق المستلم
Select Agent|Choisir un agent|اختر الموظف
Deposit Amount (DH)|Caution (DH)|الضمان (درهم)
Deposit Method|Mode de caution|طريقة الضمان
Cash|Espèces|نقدًا
Card|Carte|بطاقة
Cheque|Chèque|شيك
Transfer|Virement|تحويل
Extra Amount (DH)|Supplément (DH)|مبلغ إضافي (درهم)
Optional|Facultatif|اختياري
Extra Reason / Note|Motif du supplément|سبب الزيادة
Agreed total incl. extras (DH)|Total convenu avec suppléments (DH)|المجموع المتفق عليه مع الزيادات (درهم)
Telephone|Téléphone|الهاتف
Private notes|Notes privées|ملاحظات خاصة
Deposit refunded|Caution restituée|تم رد الضمان
Save booking|Enregistrer la réservation|حفظ الحجز
Plate, customer or contract|Immatriculation, client ou contrat|رقم اللوحة أو الزبون أو العقد
Filters|Filtres|الفلاتر
All payments|Tous les paiements|جميع المدفوعات
Unpaid / partial|Impayé / partiel|غير مدفوع / جزئي
Paid|Payé|مدفوع
On date|À la date|في تاريخ
Clear filters|Effacer les filtres|مسح الفلاتر
Active|En cours|جارية
Upcoming|À venir|القادمة
History|Historique|السجل
Expense Title|Libellé de la dépense|اسم المصروف
Link vehicle (optional)|Associer un véhicule (facultatif)|ربط سيارة (اختياري)
Amount (DH)|Montant (DH)|المبلغ (درهم)
Date|Date|التاريخ
Add Expense|Ajouter une dépense|إضافة مصروف
Transfer Reference/Note|Référence du virement|مرجع التحويل
Add Transfer|Ajouter un virement|إضافة تحويل
Financial Reports|Rapports financiers|التقارير المالية
Quick Period|Période rapide|فترة سريعة
Custom Dates|Dates personnalisées|تواريخ مخصصة
All time|Toutes les périodes|كل الفترات
This Month|Ce mois|هذا الشهر
Last Month|Mois dernier|الشهر الماضي
This Year|Cette année|هذه السنة
From|Du|من
To|Au|إلى
More|Plus|المزيد
Tools|Outils|أدوات
Open your documents.|Ouvrez vos documents.|افتح مستنداتك.
No sections assigned. Ask the owner for access.|Aucune rubrique attribuée. Contactez le propriétaire.|لا توجد أقسام مخصصة لك. تواصل مع المالك.
`.trim().split('\n').map(line=>line.split('|'));
const labels=new Map(strings.map(row=>[row[0].toLowerCase(),row]));
const months='Jan Feb Mar Apr May Jun Jul Aug Sept Oct Nov Dec'.split(' ');
const weekdays='Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ');
function planningText(s,lang){
 const fr=lang==='fr';
 const bookings=s.match(/^(\d+) bookings?$/);
 if(bookings)return bookings[1]+(fr?(bookings[1]==='1'?' réservation':' réservations'):' حجوزات');
 const unavailable=s.match(/^Unavailable · (\d+)$/);
 if(unavailable)return (fr?'Indisponibles':'غير متاحة')+' · '+unavailable[1];
 const trip=s.match(/^(Pickup|Return) (.+)$/);
 const value=trip?trip[2]:s;
 const prefix=trip?labels.get(trip[1].toLowerCase())[fr?1:2]+' ':'';
 if(trip && /^\d{2}:\d{2}$/.test(value))return prefix+value;
 const date=value.match(/^(?:(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),? )?(\d{1,2}) ([A-Za-z]+)( \d{4})?( · \d{2}:\d{2})?$/);
 if(!date)return;
 const idx=months.findIndex(m=>m.slice(0,3)===date[3].slice(0,3));
 if(idx<0)return;
 const locale=fr?'fr-FR':'ar-MA';
 const month=new Intl.DateTimeFormat(locale,{month:date[1]?'long':'short',timeZone:'UTC'}).format(Date.UTC(2024,idx,1));
 const weekday=date[1]?new Intl.DateTimeFormat(locale,{weekday:'long',timeZone:'UTC'}).format(Date.UTC(2024,0,1+weekdays.indexOf(date[1])))+' ':'';
 return prefix+weekday+date[2]+' '+month+(date[4]||'')+(date[5]||'');
}
export function translate(text,lang){
 if(lang!=='fr'&&lang!=='ar')return text;
 const s=text.trim(), row=labels.get(s.toLowerCase());
 let result=row?.[lang==='fr'?1:2] ?? planningText(s,lang);
 const days=s.match(/^In (\d+) days$/);
 if(days)result=lang==='fr'?'Dans '+days[1]+' jours':'بعد '+days[1]+' أيام';
 const count=s.match(/^(View )?(\d+) reminders?$/);
 if(count)result=lang==='fr'?(count[1]?'Voir ':'')+count[2]+' rappel'+(count[2]==='1'?'':'s'):(count[1]?'عرض ':'')+'التذكيرات ('+count[2]+')';
 return result ? text.replace(s,result) : text;
}
export function languages(id){
 const key='iris-language-'+id;
 const select=document.createElement('select');
 select.setAttribute('aria-label','Language / Langue / اللغة');
 select.className='w-full mb-3 p-2 rounded-lg text-gray-900 bg-white';
 select.innerHTML='<option value="en">English</option><option value="fr">Français</option><option value="ar">العربية</option>';
 document.getElementById('linkGoogle').before(select);
 select.value='fr';
 try{
  const saved=localStorage.getItem(key);
  // English is temporary on employee devices, including those with an old saved preference.
  if(saved==='ar')select.value='ar';
 }catch{}
 const originals=new WeakMap();
 function update(node,attr){
  const text=attr?node.getAttribute(attr):node.data;
  if(!text?.trim())return;
  const saved=originals.get(node)||{};
  const prior=saved[attr];
  const original=prior?.output===text?prior.original:text;
  const output=translate(original,select.value);
  if(output===text)return;
  saved[attr]={original,output};originals.set(node,saved);
  if(attr)node.setAttribute(attr,output);
  else {
   if(node.parentElement.tagName==='OPTION'&&!node.parentElement.hasAttribute('value'))
    node.parentElement.value=original.trim();
   node.data=output;
  }
 }
 function render(node){
  const el=node.nodeType===3?node.parentElement:node;
  if(!el?.closest||el.closest('script,style,textarea,[contenteditable],.reminderText b,.place,[translate=no]'))return;
  if(node.nodeType===3)return update(node,'');
  for(const attr of ['placeholder','title','aria-label'])update(el,attr);
  for(const child of node.childNodes)render(child);
 }
 function apply(){
  const lang=select.value||'fr';
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('main,#sidebar nav,#irisDialog'))el.dir=lang==='ar'?'rtl':'ltr';
  render(document.body);
 }
 select.onchange=()=>{try{localStorage.setItem(key,select.value==='en'?'fr':select.value)}catch{}apply()};
 apply();
 new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='childList'){for(const node of r.addedNodes)render(node)}
   else render(r.target);
  }
 }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
}
