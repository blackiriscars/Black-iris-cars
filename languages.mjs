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
Tasks & alerts|Tâches et alertes|المهام والتنبيهات
Office expenses|Dépenses du bureau|مصاريف المكتب
Bank transfers|Virements bancaires|التحويلات البنكية
Public catalogue|Catalogue public|الكتالوج العام
Inventory|Inventaire|المخزون
Facturation|Facturation|الفواتير
Contracts|Contrats|العقود
Website|Site web|الموقع
Black List|Liste noire|القائمة السوداء
Sign out|Déconnexion|تسجيل الخروج
Daily schedule|Programme du jour|برنامج اليوم
Notifications|Notifications|الإشعارات
Returns today|Retours du jour|السيارات العائدة اليوم
No returns today|Aucun retour aujourd’hui|لا توجد سيارات عائدة اليوم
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
export function translate(text,lang){
 if(lang!=='fr'&&lang!=='ar')return text;
 const s=text.trim(), row=labels.get(s.toLowerCase());
 let result=row?.[lang==='fr'?1:2];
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
 try{select.value=localStorage.getItem(key)||'en'}catch{}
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
  const lang=select.value||'en';
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('main,#sidebar nav,#irisDialog'))el.dir=lang==='ar'?'rtl':'ltr';
  render(document.body);
 }
 select.onchange=()=>{try{localStorage.setItem(key,select.value)}catch{}apply()};
 apply();
 new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='childList'){for(const node of r.addedNodes)render(node)}
   else render(r.target);
  }
 }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
}
