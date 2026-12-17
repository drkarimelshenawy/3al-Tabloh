(()=>{'use strict';
const DB='3alTablohDB',VER=6,STORES=['vehicles','odometerReadings','fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','settings'];let db;const app=document.getElementById('app');

const APP_VERSION='1.2.3';
const dataServices=createTablohDataServices({database:()=>db,stores:STORES,uid:()=>uid(),now:()=>now()});
function telemetryEvent(name,params){try{window.TablohTelemetry?.event(name,params)}catch{}}
function telemetryScreen(name,slide){try{window.TablohTelemetry?.screen(name,slide)}catch{}}
function telemetryUnexpected(error){try{window.TablohTelemetry?.capture(error)}catch{}}
function telemetryAdded(kind){try{let api=window.TablohTelemetry;if(!api)return;let first=!navigator.onLine?false:Promise.resolve().then(async()=>{if(kind==='vehicle')return (await all('vehicles')).length===1;let [fuel,maintenance,expenses,docs]=await Promise.all(['fuelEntries','maintenanceEntries','expenseEntries','documents'].map(all));let visits=new Set(maintenance.map(row=>row.visitId||row.id));return fuel.length+visits.size+expenses.filter(row=>!row.auto&&!['fuel','maintenance'].includes(row.source)).length+docs.length===1}).catch(()=>false);api.added(kind,first)}catch{}}
const GOOGLE_CLIENT_ID='868625090522-pgdbdolfr6p9gnvjd45tb36smb5t3lvj.apps.googleusercontent.com';
const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.file';
const DRIVE_BACKUP_PREFIX='3al-tabloh-drive-backup-';
let googleDriveAccessToken=null,googleDriveTokenExpiresAt=0,googleIdInitialized=false,uiGoogleProfile=null,googleSignInOptions={};
const I18N={ar:{home:'الرئيسية',cars:'جراچي',log:'السجل',reports:'التقارير',settings:'الإعدادات'},en:{home:'Home',cars:'My Garage',log:'History',reports:'Reports',settings:'Settings'}};
let currentLang=localStorage.getItem('3at-lang')||'ar';
const tr=k=>(I18N[currentLang]&&I18N[currentLang][k])||I18N.ar[k]||k;
const UI_EN={
'ترخيص':'Licensing','غسيل وعناية':'Wash & care','مواقف / جراج':'Parking / garage','رسوم وطرق':'Road fees & tolls','طوارئ':'Emergency',

'بنزين 80':'Petrol 80','بنزين 92':'Petrol 92','بنزين 95':'Petrol 95','فلتر الزيت':'Oil filter','تيل الفرامل':'Brake pads','سير الكاتينة':'Timing belt',

'الرئيسية':'Home','جراچي':'My Garage','السجل':'History','التقارير':'Reports','الإعدادات':'Settings','رجوع':'Back','التنبيهات':'Alerts','إضافة سيارة':'Add car','إضافة صيانة':'Add maintenance','تسجيل وقود':'Add fuel','إضافة مصروف':'Add expense','الوضع الفاتح':'Light mode','الوضع الداكن':'Dark mode','لا توجد سيارة حالية':'No current car','سيارة':'Car','＋ إضافة صورة':'＋ Add photo','إدارة بيانات وصيانات السيارات':'Vehicle data & maintenance management','متابعة الصيانة بذكاء':'Smart maintenance tracking','مرحباً بك في':'Welcome to','الحل المتكامل لإدارة بيانات وصيانات سيارتك':'The complete solution for managing your car data and maintenance','بسهولة .. بسرعة .. واحترافية':'Easy • Fast • Professional','سجل السيارات':'Vehicle records','متابعة الصيانات':'Maintenance tracking','إدارة البيانات':'Data management','تقارير مفصلة':'Detailed reports','ابدأ الآن':'Get started','تسجيل الدخول':'Sign in','اسم المستخدم':'Username','كلمة المرور':'Password','تذكرني':'Remember me','نسيت كلمة المرور؟':'Forgot password?','دخول':'Sign in','الدخول محلياً بدون حساب':'Continue locally without an account','إعداد الاستخدام المحلي':'Local setup','بياناتك ستظل على هذا الجهاز، ويمكنك ربط حساب سحابي لاحقاً.':'Your data stays on this device. You can link a cloud account later.','مثال: محمود':'Example: Mahmoud','متابعة':'Continue','إضافة سيارتك الأولى':'Add your first car','نبدأ بالبيانات الأساسية فقط، ويمكنك استكمال كل التفاصيل لاحقا.':'Start with the basics; you can complete the details later.','＋ إضافة صورة للسيارة':'＋ Add car photo','اختياري • من الكاميرا أو المعرض':'Optional • Camera or gallery','الماركة':'Make','الموديل':'Model','سنة الصنع':'Model year','قراءة العداد الحالية':'Current odometer','كم':'km','إضافة السيارة':'Add car','السيارة الحالية':'Current car','سيارة سابقة':'Previous car','بيانات اللوحة غير مضافة':'Plate details not added','كل شيء جيد':'All good','تحتاج انتباه':'Needs attention','لا توجد صيانة مجدولة':'No maintenance scheduled','العداد الحالي':'Current odometer','مصروفات الشهر':'Monthly expenses','الصيانة القادمة':'Upcoming maintenance','إجمالي المصروفات':'Total expenses','متوسط الاستهلاك':'Average consumption','آخر صيانة':'Last maintenance','آخر تفويلة':'Last refuel','لا توجد بيانات':'No data','هذا الشهر':'This month','لا توجد':'None','سجل أول صيانة':'Record first maintenance','تحديث العداد':'Update odometer','اكتب قراءة صحيحة':'Enter a valid reading','تم حفظ القراءة':'Reading saved','إضافة عملية':'Add activity','تفويلة جديدة وحساب الاستهلاك':'New refuel and consumption calculation','صيانة / إصلاح':'Maintenance / repair','قطع، مصنعية وموعد الصيانة القادمة':'Parts, labor and next maintenance','مصروف':'Expense','تسجيل مصروف يدوي للسيارة':'Record a manual vehicle expense','مستند / رخصة / تأمين':'Document / license / insurance','تواريخ الانتهاء والتكلفة':'Expiry dates and cost','عطل / حادث':'Breakdown / accident','حفظ تفاصيل الحالة وتكلفة الإصلاح':'Save incident details and repair cost','العداد':'Odometer','الوقود':'Fuel','اللترات':'Liters','سعر اللتر':'Price per liter','الإجمالي':'Total','تفويلة كاملة':'Full tank','المحطة':'Station','ملاحظات':'Notes','حفظ':'Save','راجع البيانات':'Check the data','تم تسجيل الوقود':'Fuel entry saved','البند':'Item','زيت المحرك':'Engine oil','القطعة / الخامة':'Part / material','قطع':'Parts','مصنعية':'Labor','المكان':'Location','التالي بعد كم كم':'Next after km','التالي بعد كم شهر':'Next after months','تم تسجيل الصيانة':'Maintenance saved','الفئة':'Category','غسيل':'Car wash','ركن':'Parking','طرق وكباري':'Roads & tolls','مخالفة':'Fine','إكسسوارات':'Accessories','ونش':'Towing','أخرى':'Other','المبلغ':'Amount','العداد - اختياري':'Odometer - optional','الوصف':'Description','تم تسجيل المصروف':'Expense saved','النوع':'Type','رخصة السيارة':'Vehicle license','تأمين':'Insurance','فحص / شهادة':'Inspection / certificate','مستند آخر':'Other document','رقم المستند':'Document number','تاريخ الإصدار':'Issue date','تاريخ الانتهاء':'Expiry date','التكلفة':'Cost','تم حفظ المستند':'Document saved','عطل':'Breakdown','حادث':'Accident','تكلفة الإصلاح':'Repair cost','مكان الإصلاح':'Repair location','تم تسجيل الحالة':'Incident saved','وقود':'Fuel','صيانة':'Maintenance','مستند':'Document','عداد':'Odometer','لا توجد عمليات.':'No activity yet.','إجمالي المسجل':'Total recorded','تكلفة / كم':'Cost / km','استهلاك':'Consumption','بيانات غير كافية':'Not enough data','مصروف الشهر':'Monthly expenses','عربيتي كلفتني كام؟':'How much has my car cost me?','إجمالي المصروفات المسجلة منذ بدء استخدام التطبيق:':'Total recorded expenses since you started using the app:','لا يشمل انخفاض قيمة السيارة أو أي مصروف لم يتم تسجيله.':'Excludes depreciation and unrecorded expenses.','لا توجد تنبيهات مستحقة حاليا.':'No alerts are currently due.','بيانات السيارة':'Car details','تغيير صورة السيارة':'Change car photo','＋ إضافة صورة السيارة':'＋ Add car photo','حذف الصورة':'Delete photo','المعلومات الأساسية':'Basic information','اللون':'Color','رقم اللوحة':'Plate number','بيانات فنية':'Technical details','VIN / رقم الشاسيه':'VIN / chassis number','رقم المحرك':'Engine number','سعة المحرك':'Engine capacity','نوع الوقود':'Fuel type','بنزين':'Petrol','سولار':'Diesel','كهرباء':'Electric','هجين':'Hybrid','ناقل الحركة':'Transmission','أوتوماتيك':'Automatic','يدوي':'Manual','الشراء والملكية':'Purchase & ownership','تاريخ الشراء':'Purchase date','عداد الشراء':'Purchase odometer','سعر الشراء':'Purchase price','حفظ التعديلات':'Save changes','تعذر قراءة الصورة':'Could not read image','تم تحديث بيانات السيارة':'Car details updated','السنة':'Year','تمت إضافة السيارة':'Car added','عرض وتعديل واستكمال بيانات السيارات':'View, edit and complete vehicle details','اللغة / Language':'Language','العربية • التطبيق مهيأ لـ RTL/LTR':'Arabic • RTL/LTR ready','النسخ الاحتياطي':'Backup','نسخة محلية تشمل بيانات التطبيق وإصدار مخطط البيانات.':'Local backup including app data and schema version.','تصدير نسخة':'Export backup','استيراد نسخة':'Import backup','البنية مجهزة للربط السحابي مستقبلا. التفعيل يحتاج Google OAuth Client ID خاص بالتطبيق.':'Cloud integration is prepared for future activation and requires a Google OAuth Client ID.','إعدادات التطبيق':'App settings','الوحدات: كيلومتر • العملة: جنيه مصري':'Units: kilometers • Currency: EGP','الإصدار':'Version','الوضع الداكن متاح من القائمة الجانبية.':'Dark mode is available from the side menu.','سيتم استبدال البيانات الحالية بالكامل. متابعة؟':'All current data will be replaced. Continue?','تم استرجاع النسخة':'Backup restored','ملف النسخة غير صالح':'Invalid backup file','تعذر تشغيل قاعدة البيانات':'Could not start local database','خطأ غير معروف':'Unknown error','إعادة المحاولة':'Retry','تعذر فتح التخزين المحلي':'Could not open local storage','أعد تشغيل HTTP Server ثم حدث الصفحة.':'Restart the HTTP server and refresh the page.','مستخدم محلي':'Local user','استعادة كلمة المرور ستتاح عند تفعيل الحساب السحابي':'Password recovery will be available when cloud accounts are enabled','مستحق قريبا':'Due soon','متأخر':'Overdue','سليم':'OK','الصيانات':'Maintenance','جدول الصيانات':'Maintenance Schedule','الصيانات التي تمت':'Completed Maintenance','تمت':'Completed','متأخرة':'Overdue','قريبا':'Soon','الكل':'All','بنود':'items','عمليات':'records','تسجيل الصيانة':'Record Maintenance','تنفيذ الآن':'Do Now','لا توجد صيانات قادمة':'No upcoming maintenance','لم يتم تسجيل صيانة بعد':'No maintenance recorded yet','فحص ضغط الإطارات':'Tire Pressure Check','تيل فرامل خلفي':'Rear Brake Pads','فلتر الهواء':'Air Filter','فلتر التكييف':'Cabin Air Filter','البوجيهات':'Spark Plugs','زيت الفرامل':'Brake Fluid','زيت الفتيس':'Transmission Fluid','الإطارات':'Tires','سائل التبريد':'Coolant','البطارية':'Battery','السيور':'Belts','زيت المحرك وفلتر الزيت':'Engine Oil & Oil Filter'};
const EN_REPL=[[' جنيه',' EGP'],[' كم/لتر',' km/L'],[' لتر',' L'],[' كم',' km'],[' بعد ',' in '],['متبقي ','Remaining '],['مستحق عند ','Due at ']];
function localizeTree(root=document){if(currentLang!=='en')return;root.querySelectorAll?.('option:not([value])').forEach(o=>o.setAttribute('value',o.textContent));const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.parentElement?.closest('script,style,input,textarea,[data-user-text],.vehicle-info h3,.vehicle-title h2,.profile-title,.document-card dd,.doc-detail,.attachment-center-info,.saved-attachments,.upcoming-row b'))continue;let x=n.nodeValue,trim=x.trim();if(!trim)continue;if(UI_EN[trim]) n.nodeValue=x.replace(trim,UI_EN[trim]);}root.querySelectorAll?.('[placeholder],[aria-label],[alt]').forEach(el=>{for(const a of ['placeholder','aria-label','alt']){let v=el.getAttribute(a);if(!v)continue;if(UI_EN[v])el.setAttribute(a,UI_EN[v]);}})}
function arabicDigitsToAscii(value){return String(value??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))}
function normalizeFlexibleDate(value){
 let s=arabicDigitsToAscii(value).trim().replace(/[.\-]/g,'/').replace(/\s+/g,'');
 if(/^\d{8}$/.test(s))s=s.slice(0,2)+'/'+s.slice(2,4)+'/'+s.slice(4);
 if(/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(s)){const [y,m,d]=s.split('/');s=d+'/'+m+'/'+y}
 const match=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);if(!match)return null;
 const d=Number(match[1]),m=Number(match[2]),y=Number(match[3]);if(y<1000||y>9999)return null;
 const check=new Date(y,m-1,d,12);if(check.getFullYear()!==y||check.getMonth()!==m-1||check.getDate()!==d)return null;
 return String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function bindUniversalDates(root=app){dateInputs(root)}
function finalizeUI(){applyLocale();localizeTree(app);bindUniversalDates(app);TablohGarajProUI.decorate(app)}
function applyLocale(){document.documentElement.lang=currentLang;document.documentElement.dir=currentLang==='ar'?'rtl':'ltr';document.body.dir=currentLang==='ar'?'rtl':'ltr';document.body.classList.toggle('lang-en',currentLang==='en')}
function applyTheme(){let selected=localStorage.getItem('3at-theme')||'system',t=['system','auto'].includes(selected)?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):selected;if(!['light','dark'].includes(t))t='light';document.documentElement.dataset.themeMode=selected;document.documentElement.classList.toggle('dark',t==='dark');TablohGarajProUI.apply(TablohGarajPro.resolveTheme(t,localStorage.getItem('3at-gpro-accent')||'orange',t==='dark'),localStorage.getItem('3at-gpro-background')||'none');document.querySelector('meta[name=theme-color]')?.setAttribute('content',t==='dark'?'#071522':'#061d35');const pro=window.TablohAppearanceRuntime?.current('app');window.TablohAppearanceRuntime?.paint(document.documentElement,'app',pro);if(pro){document.documentElement.dataset.gproTheme=pro.tokens.mode==='light'?'light':'dark';document.documentElement.classList.toggle('dark',pro.tokens.mode!=='light');document.querySelector('meta[name=theme-color]')?.setAttribute('content',pro.tokens.background)}}
function toggleTheme(){let dark=!document.documentElement.classList.contains('dark');localStorage.setItem('3at-theme',dark?'dark':'light');applyTheme();route(false)}
function routePath(path,replace=false){closeSheet();document.querySelector('.notification-layer')?.remove();if(location.hash===path){route(false);return} replace?location.replace(path):location.hash=path}

function managedSectionState(section){return window.TablohManagement?.status(section)??(section==='assistant'?'beta':'on')}
function managedSectionOpen(section){return ['on','beta','final'].includes(managedSectionState(section))}
function updateManagedSections(){
 for(const node of app.querySelectorAll('[data-managed-section]')){
  const status=managedSectionState(node.dataset.managedSection);
  node.hidden=status==='hidden';
  if('disabled' in node&&!node.hasAttribute('data-cockpit-pin'))node.disabled=status==='off';
  if(status==='off'){node.setAttribute('aria-disabled','true');if(node.tagName==='A')node.tabIndex=-1}
  else{node.removeAttribute('aria-disabled');if(node.tagName==='A')node.removeAttribute('tabindex')}
 }
 for(const group of app.querySelectorAll('[data-managed-group]')){
  const sections=group.dataset.managedGroup.split(' ');
  group.hidden=sections.every(section=>managedSectionState(section)==='hidden');
 }
 for(const node of app.querySelectorAll('[data-managed-beta]'))node.hidden=managedSectionState('assistant')!=='beta';
}
function managedUnavailable(section){
 const name={assistant:T('مساعد الصيانة','Maintenance assistant'),drive:'Drive Mode',autohome:'AutoHome'}[section];
 if(managedSectionState(section)==='hidden')return routePath('#/tools',true);
 shell(`${appHeader()}${moduleHeader(name,null)}<section class="managed-section-off" data-managed-off="${section}"><div class="panel"><p>${T('القسم متوقف مؤقتًا.','This feature is temporarily unavailable.')}</p><a href="#/tools">${T('أدوات السيارة','Car tools')}</a></div></section>`,'home');
}
window.addEventListener('tabloh-management-change',()=>{
 updateManagedSections();
 if(app.querySelector('#workshopChat')&&!managedSectionOpen('assistant'))void route();
 else if(app.querySelector('[data-managed-off="assistant"]')&&managedSectionOpen('assistant'))void route();
});
document.addEventListener('click',event=>{
 const target=event.target.closest?.('[data-managed-section]');
 if(!target||!app.contains(target)||managedSectionOpen(target.dataset.managedSection))return;
 event.preventDefault();event.stopImmediatePropagation();
 if(managedSectionState(target.dataset.managedSection)==='off')toast(T('القسم متوقف مؤقتًا.','This feature is temporarily unavailable.'));
},true);

const embeddedModules={cockpit:['AutoHome & Drive Mode','AutoHome & Drive Mode','maintenance'],trips:['سجل الرحلات','Trips','activity'],diagnostics:['أكواد الأعطال','Fault codes','maintenance'],'egypt-market':['دليل السيارات','Vehicle directory','cars'],roadside:['المساعدة على الطريق','Roadside help','maintenance'],transfer:['نقل البيانات المشفر','Secure transfer','settings']};
function openEmbeddedModule(id){
 const m=embeddedModules[id];if(!m)return routePath('#/tools',true);
 const params=new URLSearchParams(location.hash.split('?')[1]||'');
 if(id==='cockpit'&&!params.has('garage')){
  const autoOnly=params.get('panel')==='autohome';
  if(autoOnly&&!managedSectionOpen('autohome'))return managedUnavailable('autohome');
  const title=autoOnly?'AutoHome':T('أوضاع القيادة','Driving modes');
  const entry='<section class="drive-access" aria-labelledby="driveAccessTitle">'+
   '<header class="drive-access-heading"><h1 id="driveAccessTitle">'+title+'</h1><p>'+(autoOnly?T('جهّز واجهة شاشة العربية بالطريقة اللي تناسبك.','Set up the home screen for your car.') : T('اختار وضع القيادة للرحلة أو اضبط واجهة شاشة العربية.','Drive Mode for your trips, and AutoHome for your car’s home screen.'))+'</p></header>'+
   '<div class="drive-access-grid'+(autoOnly?' drive-access-single':'')+'">'+
   (autoOnly?'':'<article class="drive-access-card" aria-labelledby="driveAccessDrive" data-managed-section="drive"><div class="drive-access-identity"><span class="drive-access-icon" aria-hidden="true">'+studioBrandSymbol('drive-mode')+'</span><div><h2 id="driveAccessDrive"><bdi>Drive Mode</bdi></h2><p>'+T('الخريطة والعداد والموسيقى في شاشة واحدة.','Map, gauges and music on one screen.')+'</p></div></div><div class="drive-access-actions"><button id="driveOpen" type="button" class="primary">'+T('افتح وضع القيادة','Open Drive Mode')+'</button></div></article>')+
   '<article class="drive-access-card" aria-labelledby="driveAccessHome" data-managed-section="autohome"><div class="drive-access-identity"><span class="drive-access-icon" aria-hidden="true">'+studioBrandSymbol('autohome')+'</span><div><h2 id="driveAccessHome">'+(autoOnly?T('واجهة شاشة العربية','Car home screen'):'<bdi>AutoHome</bdi>')+'</h2><p>'+T('عاين الواجهة أو اضبطها كواجهة رئيسية على أجهزة أندرويد المتوافقة.','Preview the layout or set it as the home screen on compatible Android devices.')+'</p></div></div><div class="drive-access-actions"><button type="button" id="setupAutoHome" class="primary">'+T('ضبط الواجهة','Configure')+'</button><button type="button" id="previewAutoHome" class="secondary">'+T('معاينة','Preview')+'</button></div></article>'+
   '</div></section>';
  shell(appHeader()+entry,'');
  document.getElementById('driveOpen')?.addEventListener('click',()=>location.assign('./cockpit/index.html?mode=drive'));
  document.getElementById('setupAutoHome').onclick=()=>location.assign('./cockpit/index.html?mode=autohome&panel=launcher');
  document.getElementById('previewAutoHome').onclick=()=>location.assign('./cockpit/index.html?mode=autohome');
  return;
 }
 // Garage OBD is an independent feature; launch restrictions do not disable diagnostics.
 const garage=id==='cockpit'&&params.get('garage')==='1';
 shell(appHeader(id==='diagnostics'?'':T(m[0],m[1]))+'<iframe class="embedded-module-frame" title="'+T(m[0],m[1])+'" src="./'+id+'/index.html?embedded=1'+(garage?'&garage=1#obdWifi':id==='diagnostics'&&params.get('panel')==='codes'?'#obd-reference':'')+'"></iframe>',m[2]);
}
document.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href]');if(!a||!app.contains(a)||!app.querySelector('.screen')||e.ctrlKey||e.metaKey)return;
 const u=new URL(a.href,location.href);if(u.origin!==location.origin)return;
 const m=u.pathname.match(/\/(cockpit|trips|diagnostics|egypt-market|roadside|transfer)\/(?:index\.html)?$/);
 // The dashboard Drive shortcut deliberately opens the standalone cockpit.
 if(m?.[1]==='cockpit'&&a.classList.contains('dashboard-drive')&&u.search==='?mode=drive')return;
 if(m){e.preventDefault();e.stopImmediatePropagation();routePath('#/module/'+m[1])}
},true);

async function route(){
  closeSheet();try{
    const hash=location.hash||'#/home';
    const path=hash.replace(/^#\/?/,'').split('?')[0];
    const parts=path.split('/').filter(Boolean);
    const root=parts[0]||'home';
    const staysInGarage=root==='cars'||(root==='settings'&&parts[1]==='cars');
    if(staysInGarage)cancelGarageDoorClose();
    else if(app.querySelector('.tabloh-garage-room')){
      await closeGarageDoor();
      if((location.hash||'#/home')!==hash)return;
    }
    if(root==='module')return openEmbeddedModule(parts[1]);
    if(root==='home'){const v=await activeVehicle();return await (v?dashboard(v):render())}
    if(root==='cars'){return await (parts[1]?vehicleProfile(parts[1]):showCars())}
    if(root==='attachments'){return await (attachmentsCenter())}
    if(root==='tools')return await (parts[1]==='assistant'?openWorkshopAssistant():vehicleToolsHub());
    if(root==='maintenance'){const v=await activeVehicle();return await (v?maintenanceHub(v):render())}
    if(root==='refuel'){const v=await activeVehicle();return await (v?fuelForm(v):render())}
    if(root==='odometer'){const v=await activeVehicle();return await (v?odometerPage(v):render())}
    if(root==='activity'){return await (showActivity(parts[1]==='expenses'?'log':parts[1]||undefined,parts[1]==='expenses'?'مصروف':''))}
    if(root==='log'){return await (showActivity('log'))}
    if(root==='reports'){return await (showActivity('reports'))}
    if(root==='settings'){
      const sub=parts[1];
      if(!sub)return await (showMore());
      if(sub==='user')return await (settingsUser());
      if(sub==='drivers')return await (settingsDrivers());
      if(sub==='notifications')return await (settingsNotifications());
      if(sub==='appearance')return settingsAppearance();
      if(sub==='cockpit-shortcuts')return settingsCockpitShortcuts();
      if(sub==='fuel')return await (settingsFuel());
      if(sub==='language')return await (settingsLanguage());
      if(sub==='backup')return await (settingsBackup());
      if(sub==='tabloh-chat')return await settingsTablohChat();
      if(sub==='data')return await (settingsData());
      if(sub==='privacy-controls')return await settingsPrivacyControls();
      if(sub==='about')return await (settingsAbout());
      if(sub==='install')return await (settingsInstall());
      if(sub==='cars')return await (showCars());
      return await (showMore());
    }
    return await (routePath('#/home',true));
  }catch(e){
    telemetryUnexpected(e);console.error('Route failed:',e);
    app.innerHTML=`<main class="screen center"><section class="panel"><h2>${currentLang==='ar'?'تعذر فتح الصفحة':'Could not open page'}</h2><p>${esc(e.message||'خطأ غير معروف')}</p><button data-retry-page class="primary">${currentLang==='ar'?'إعادة المحاولة':'Retry'}</button></section></main>`;
  }
}
function studioBrandSymbol(name){
 const allowed=['autohome','drive-mode','maintenance','smart-obd'];
 return allowed.includes(name)?'<img class="studio-brand-icon" width="32" height="32" src="assets/studio/'+name+'.png" alt="">':'';
}
function appHeader(title='',driveEntry=false){return `<header class="app-header"><button class="hamb global-menu" aria-label="${T('القائمة','Menu')}">${TablohGarajProUI.semanticIcon('menu')}</button><div class="dash-logo"><img class="studio-header-logo" src="assets/studio/header-logo.webp" alt="${T('ع التابلوه','3al-Tabloh')}" width="720" height="240"></div>${driveEntry?`<a class="dashboard-drive" data-managed-section="drive" href="./cockpit/index.html?mode=drive">${studioBrandSymbol('drive-mode')} <span>Drive Mode</span></a>`:''}<button class="head-bell global-alerts" aria-label="${T('التنبيهات','Notifications')}">${TablohGarajProUI.semanticIcon('bell')}<span class="alert-badge" hidden></span></button></header>${title?`<div class="page-title"><h2>${title}</h2></div>`:''}`}

function moduleHeader(title,v){let car=v?`${esc(v.make)} ${esc(v.model)} ${v.year||''}`.trim():'';return `<div class="module-page-header"><h1>${esc(title)}</h1>${car?`<strong dir="ltr">${car}</strong>`:''}</div>`}

function alertDays(value){return TablohCore.calendarDays(value,localDay())}
function alertPriority(a){return a.severity==='overdue'?0:a.severity==='urgent'?1:a.severity==='soon'?2:3}
async function notificationEngine(v){
 let ar=currentLang==='ar',allm=await list('maintenanceEntries',v.id),docs=await list('documents',v.id),odos=await list('odometerReadings',v.id),items=[];
 let plans=[];for(let m of allm){if(m.status==='planned')plans.push(m);else if(m.status==='completed'&&(m.nextDueOdometer||m.nextDueDate))plans.push({...m,id:'next-'+m.id,originId:m.id,status:'generated'})}
 plans.push(...await smartMaintenancePlans(v,allm));
 for(let m of plans){if(m.smartKey&&m.needsCalibration)continue;let km=m.nextDueOdometer!=null?Number(m.nextDueOdometer)-Number(v.currentOdometer||0):null,days=alertDays(m.nextDueDate);let dueKm=km!=null&&km<=1000,dueDate=days!=null&&days<=30;if(!dueKm&&!dueDate)continue;let overdue=(km!=null&&km<0)||(days!=null&&days<0),urgent=!overdue&&((km!=null&&km<=250)||(days!=null&&days<=7));let detail=[];if(km!=null)detail.push(km<0?(ar?`متأخرة ${Math.abs(km)} كم`:`${Math.abs(km)} km overdue`):km===0?(ar?'حان موعدها':'Due now'):(ar?`متبقي ${km} كم`:`${km} km remaining`));if(days!=null)detail.push(days<0?(ar?`متأخرة ${Math.abs(days)} يوم`:`${Math.abs(days)} days overdue`):days===0?(ar?'موعدها اليوم':'Due today'):(ar?`بعد ${days} يوم`:`in ${days} days`));items.push({id:`maint:${m.originId||m.id}`,kind:'maintenance',severity:overdue?'overdue':urgent?'urgent':'soon',title:maintenanceRecordName(m,ar),detail:detail.join(' • '),action:'maintenance',raw:m})}
 for(let d of docs.filter(isCurrentDocument)){let status=TablohGarajPro.state(d,localDay()),days=status.days;if(!status.alert)continue;let overdue=days<0,urgent=!overdue&&days<=7;items.push({id:`doc:${esc(d.id)}`,kind:'document',severity:overdue?'overdue':urgent?'urgent':'soon',title:T(d.type||'مستند',UI_EN[d.type]||({'رخصة قيادة':'Driving licence','ضمان':'Warranty'}[d.type])||d.type||'Document'),detail:days<0?(ar?`انتهى منذ ${Math.abs(days)} يوم`:`Expired ${Math.abs(days)} days ago`):days===0?(ar?'ينتهي اليوم':'Expires today'):(ar?`ينتهي بعد ${days} يوم`:`Expires in ${days} days`),action:'vehicle-docs',raw:d})}
 for(const driver of (await getDriverProfiles()).drivers){
  const l=driver.licence,status=TablohGarajPro.state(l,localDay()),days=status.days;if(!status.alert)continue;
  items.push({id:'driver:'+driver.id,kind:'document',severity:days<0?'overdue':days<=7?'urgent':'soon',title:T('رخصة القيادة: ','Driving licence: ')+driver.name,detail:days<0?T('الرخصة منتهية','Licence expired'):days===0?T('تنتهي اليوم','Expires today'):T('متبقي ','Remaining ')+days+T(' يوم',' days'),action:'driver-docs',raw:l});
 }
 let latest=odos.sort((a,b)=>String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')))[0],lastDate=latest?.recordedAt||v.updatedAt||v.createdAt;if(lastDate){let days=Math.floor((Date.now()-new Date(lastDate).getTime())/864e5);if(days>=10)items.push({id:`odo:${esc(v.id)}:${String(lastDate).slice(0,10)}`,kind:'odometer',severity:days>=20?'urgent':'info',title:ar?'تحديث قراءة العداد':'Update odometer reading',detail:ar?`مر ${days} يوم منذ آخر تحديث للعداد`:`${days} days since the last odometer update`,action:'odometer'})}
 let snooze=(await getSetting('notificationSnooze'))?.value||{},nowMs=Date.now();items=items.filter(x=>!snooze[x.id]||Number(snooze[x.id]?.until||snooze[x.id])<=nowMs);items.sort((a,b)=>alertPriority(a)-alertPriority(b));return items
}
async function notificationReadMap(v){let stored=(await getSetting('notificationRead:'+v.id))?.value||{},driverRead=(await getSetting('driverNotificationRead'))?.value||{},alerts=await notificationEngine(v),out={};for(let a of alerts){let r=(a.action==='driver-docs'?driverRead:stored)[a.id];if(typeof r==='number'||r?.signature===notificationSignature(a))out[a.id]=r}return out}
async function refreshAlertBadge(v){v=v||await activeVehicle();let badge=document.querySelector('.alert-badge');if(!badge||!v)return;let alerts=await notificationEngine(v),read=await notificationReadMap(v),unread=alerts.filter(x=>!read[x.id]).length;badge.hidden=!unread;badge.textContent=unread>9?'9+':String(unread)}
async function markNotificationRead(v,id){let a=(await notificationEngine(v)).find(a=>a.id===id);if(!a)return;const key=a.action==='driver-docs'?'driverNotificationRead':'notificationRead:'+v.id;let map=(await getSetting(key))?.value||{};map[id]={at:Date.now(),signature:notificationSignature(a)};await saveSetting(key,map)}
async function snoozeNotification(id,hours=24){let map=(await getSetting('notificationSnooze'))?.value||{},v=await activeVehicle();map[id]={until:Date.now()+hours*3600000,vehicleId:v?.id};await saveSetting('notificationSnooze',map)}
async function webNotificationState(){
 const enabled=(await getSetting('webNotificationsEnabled'))?.value!==false;
 const native=window.TablohNativeApp&&window.TablohPlatform?.supports('nativeNotifications');
 if(native){const permission=await window.TablohPlatform.localNotifications.permission();return {supported:true,enabled,permission,mode:'native'}}
 const supported=!window.TablohNativeApp&&'Notification'in window&&'serviceWorker'in navigator;
 return {supported,enabled,permission:supported?Notification.permission:'unsupported',mode:'web'};
}
async function requestDeviceNotifications(){
 const ar=currentLang==='ar',native=window.TablohNativeApp===true;
 const supported=native?window.TablohPlatform?.supports('nativeNotifications'):
  window.isSecureContext&&'Notification'in window&&'serviceWorker'in navigator;
 if(!supported){
  toast(ar?'إشعارات النظام غير متاحة هنا':'System notifications unavailable here');return false;
 }
 // Keep the browser request on the original click, before any storage or network work.
 const permission=native?await window.TablohPlatform.localNotifications.request():
  (Notification.permission==='granted'?'granted':await Notification.requestPermission());
 if(permission!=='granted'){
  toast(ar?'اسمح بالإشعارات من إعدادات أندرويد أو المتصفح':'Allow notifications in Android or browser settings');
  return false;
 }
 if(native){
  void Promise.resolve(globalThis.Capacitor?.Plugins?.TablohAppCore?.managedNotificationHeartbeat?.()).catch(()=>{});
  await syncNativeReminders(null);
 }else if(location.origin==='https://al-tabloh.web.app'){
  void import('/assets/appcore-web-push.mjs').then(m=>m.enable()).catch(()=>{});
 }
 toast(ar?'إذن الإشعارات ممنوح':'Notification permission granted');
 return true;
}
async function requestWebNotifications(){return requestDeviceNotifications()}
async function sendWebNotification(a,{force=false}={}){
 const st=await webNotificationState();
 if(!st.supported||st.permission!=='granted'||(!st.enabled&&!force))return false;
 const route=a.action==='maintenance'?'#/maintenance':a.action==='odometer'?'#/odometer':a.action==='driver-docs'?'#/settings/drivers':a.action==='vehicle-docs'&&a.raw?.vehicleId?'#/cars/'+encodeURIComponent(a.raw.vehicleId)+'?tab=docs':force?'#/settings/notifications':'#/home';
 try{
  if(st.mode==='native')return await window.TablohPlatform.localNotifications.notify({key:a.id,title:a.title,body:a.detail||'',route});
  const reg=await navigator.serviceWorker.getRegistration();if(!reg?.active)return false;
  await reg.showNotification(a.title,{body:a.detail||'',icon:'./assets/notification-icon-192.png',badge:'./assets/notification-icon-192.png',tag:'3at-'+a.id,renotify:false,data:{url:location.origin+location.pathname+route,alertId:a.id},dir:currentLang==='ar'?'rtl':'ltr',lang:currentLang==='ar'?'ar':'en'});
  return true;
 }catch(e){console.warn('notification delivery failed',e);return false}
}
function reminderDate(value,daysBefore=0){
 if(typeof value!=='string'||!/^(20\d{2})-(\d{2})-(\d{2})$/.test(value))return null;
 const y=Number(value.slice(0,4)),m=Number(value.slice(5,7)),d=Number(value.slice(8,10));
 const check=new Date(y,m-1,d,9,0,0,0);
 if(check.getFullYear()!==y||check.getMonth()!==m-1||check.getDate()!==d)return null;
 check.setDate(check.getDate()-daysBefore);
 return check;
}
let gproReminderQueue=Promise.resolve();
async function syncNativeReminders(v){
 const run=async()=>{
  if(!window.TablohPlatform?.supports('nativeNotifications'))return;
  const st=await webNotificationState(),old=(await getSetting('nativeScheduledIds'))?.value||[],savedLeads=(await getSetting('reminderLeadDays'))?.value,leadDays=Array.isArray(savedLeads)&&savedLeads.length?savedLeads.filter(x=>[30,15,7,3,1,0].includes(Number(x))).map(Number):[7,1,0],reminders=[];
  const queue=window.TablohPlatform.reminderQueue,background=queue?.available()&&(await getSetting('driverBackgroundReminders'))?.value===true&&st.enabled&&st.permission==='granted';
  if(st.enabled&&st.permission==='granted'){
   const now=Date.now(),today=localDay(),vehicles=await all('vehicles');
   for(const v of vehicles){
    const plans=await list('maintenanceEntries',v.id);
    for(const item of plans){if(item.status!=='planned'&&item.status!=='completed')continue;
     for(const lead of leadDays){const when=reminderDate(item.nextDueDate,lead);if(!when||when.getTime()<(background?now-7*86400000:now+60000)||(!background&&when.getTime()>now+365*86400000))continue;
      reminders.push({key:'maint:'+v.id+':'+item.id+':'+item.nextDueDate+':'+lead,when,title:T('صيانة قادمة: ','Upcoming maintenance: ')+maintenanceRecordName(item,currentLang==='ar'),body:T('راجع موعد الصيانة للمركبة','Review your vehicle maintenance due date'),route:'#/maintenance'});}
    }
    const docs=await list('documents',v.id);
    for(const item of docs.filter(isCurrentDocument)){if(item.vehicleId!==v.id)continue;
     for(const job of TablohGarajPro.future(item,today,now,{background}))reminders.push({...job,title:T('تجديد مستند المركبة','Vehicle document renewal'),body:T(item.type||'مستند',UI_EN[item.type]||item.type||'Document'),route:'#/cars/'+encodeURIComponent(item.vehicleId)+'?tab=docs'});
    }
   }
   for(const d of (await getDriverProfiles()).drivers){
    for(const job of TablohGarajPro.future({...d.licence,id:d.id,vehicleId:'driver'},today,now,{background}))reminders.push({...job,title:T('تجديد رخصة القيادة','Driving licence renewal'),body:T('راجع ملف السائق','Review your driver profile'),route:'#/settings/drivers'});
   }
  }
  const jobs=TablohGarajPro.uniqueSchedule(reminders,Number.MAX_SAFE_INTEGER);
  if(background){
   try{
    if(jobs.length>10000)throw Error('background-reminder-capacity');
    const cleared=await window.TablohPlatform.localNotifications.replaceScheduled([],Array.isArray(old)?old:[]);
    if(!Array.isArray(cleared))throw Error('legacy-cancel-failed');
    await saveSetting('nativeScheduledIds',[]);
    const result=await queue.replace(jobs,currentLang);
    if(result?.accepted!==true)throw Error('background-queue-not-accepted');
    await saveSetting('driverReminderQueueStatus',{mode:'background',planned:jobs.length,scheduled:result?.pending??null,deferred:0,failed:result?.accepted!==true,updatedAt:now()});
    }catch{
      await saveSetting('driverReminderQueueStatus',{mode:'background',planned:jobs.length,scheduled:null,deferred:null,failed:true,updatedAt:now()});
      // If the new engine failed, return to the old engine only after
      // successful native queue cancellation, avoiding duplicate delivery.
      try{const cleared=await queue.clear();if(cleared?.cleared===true){
       const fallback=jobs.filter(x=>x.when.getTime()>Date.now()+60000&&x.when.getTime()<Date.now()+365*86400000).slice(0,48);
       const ids=await window.TablohPlatform.localNotifications.replaceScheduled(fallback,Array.isArray(old)?old:[]);
       if(Array.isArray(ids)){await saveSetting('nativeScheduledIds',ids);await saveSetting('driverBackgroundReminders',false);await saveSetting('driverReminderQueueStatus',{mode:'legacy-fallback',planned:jobs.length,scheduled:ids.length,deferred:Math.max(0,jobs.length-ids.length),failed:true,updatedAt:now()})}
      }}catch{}
   }
   return;
  }
  if(queue?.available()){try{await queue.clear()}catch{await saveSetting('driverReminderQueueStatus',{mode:'legacy',planned:jobs.length,scheduled:null,deferred:null,failed:true,updatedAt:now()});return}}
  const ids=await window.TablohPlatform.localNotifications.replaceScheduled(jobs.slice(0,48),Array.isArray(old)?old:[]);
  if(ids){await saveSetting('nativeScheduledIds',ids);await saveSetting('driverReminderQueueStatus',{planned:jobs.length,scheduled:ids.length,deferred:Math.max(0,jobs.length-ids.length),updatedAt:now()})}
  else await saveSetting('driverReminderQueueStatus',{planned:jobs.length,scheduled:null,deferred:null,failed:true,updatedAt:now()});
 };
 const result=gproReminderQueue.then(run,run);gproReminderQueue=result.catch(()=>{});return result;
}
async function dispatchDueWebNotifications(v){
 if(!v)return;
 const state=await webNotificationState();if(!state.enabled||state.permission!=='granted'){if(state.mode==='native')await syncNativeReminders(v);return;}
 const background=state.mode==='native'&&window.TablohPlatform.reminderQueue?.available()&&(await getSetting('driverBackgroundReminders'))?.value===true;
 const alerts=await notificationEngine(v),sent=(await getSetting('webNotificationSent:'+v.id))?.value||{},
 read=await notificationReadMap(v);let changed=false;
 for(const a of alerts){
  if(a.action==='driver-docs')continue; // Independent licence alerts use native queue and in-app center, not per-vehicle immediate delivery.
  if(background&&(a.kind==='document'||(a.kind==='maintenance'&&a.raw?.nextDueDate&&!(a.raw.nextDueOdometer!=null&&Number(a.raw.nextDueOdometer)-Number(v.currentOdometer||0)<=1000))))continue;
  const signature=notificationSignature(a);
  if(read[a.id]||sent[a.id]?.signature===signature)continue;
  if(await sendWebNotification(a)){sent[a.id]={at:Date.now(),signature};changed=true}
 }
 if(changed)await saveSetting('webNotificationSent:'+v.id,sent);
 if(state.mode==='native')await syncNativeReminders(v);
}
async function resetWebNotificationDelivery(v,id){
 if(!v)return;
 const key='webNotificationSent:'+v.id,row=await getSetting(key),map=row?.value||{};
 if(id)delete map[id];else await saveSetting(key,{});
 if(id)await saveSetting(key,map);
}
function notificationIcon(kind){return TablohGarajProUI.semanticIcon(kind==='maintenance'?'nextservice':kind==='document'?'document':'gauge')}
async function setWebNotificationsEnabled(enabled){
 const ar=currentLang==='ar';
 await saveSetting('webNotificationsEnabled',enabled===true);
 if(window.TablohPlatform?.supports('nativeNotifications'))await syncNativeReminders(null);
 toast(enabled?(ar?'تم تشغيل التذكيرات المحلية':'Local reminders turned on'):(ar?'تم إيقاف التذكيرات المحلية':'Local reminders turned off'));
 return enabled===true;
}
async function showAlerts(v){let ar=currentLang==='ar',alerts=await notificationEngine(v),read=await notificationReadMap(v),web=await webNotificationState();document.querySelector('.notification-layer')?.remove();let checked=web.enabled;let layer=document.createElement('div');layer.className='notification-layer';layer.innerHTML=`<div class="notification-backdrop"></div><aside class="notification-center" role="dialog" aria-modal="true"><header><div><h2>${ar?'مركز الإشعارات':'Notification Center'}</h2><p>${esc(v.make)} ${esc(v.model)} ${v.year||''}</p></div><button class="notification-close" aria-label="${ar?'إغلاق':'Close'}">×</button></header><div class="notification-summary"><b>${alerts.filter(x=>x.severity==='overdue').length}</b><span>${ar?'متأخرة':'Overdue'}</span><b>${alerts.filter(x=>x.severity==='urgent'||x.severity==='soon').length}</b><span>${ar?'قريبة':'Upcoming'}</span></div><div class="web-notification-toggle ${checked?'is-on':''} ${!web.supported?'is-disabled':''}" id="webNotificationToggle"><span class="notification-bell">${TablohGarajProUI.semanticIcon('bell')}</span><div><b>${ar?'التذكيرات المحلية':'Local reminders'}</b><small>${!web.supported?(ar?'غير متاحة في هذه النسخة':'Not available in this build'):(web.mode==='native'?(ar?'تنبيهات أندرويد المحلية':'Android local reminders'):(ar?'تنبيهات المتصفح / PWA':'Browser / PWA notifications'))}</small></div><label class="notify-switch"><input type="checkbox" ${checked?'checked':''} ${!web.supported?'disabled':''}><i></i><em>${checked?(ar?'تشغيل':'On'):(ar?'إيقاف':'Off')}</em></label></div><p class="sheet-note">${web.mode==='native'?(ar?'يتم فحص التنبيهات عند فتح التطبيق، وجدولة مواعيد الصيانة وتجديد المستندات المسجلة محليًا حتى عند إغلاقه. توقيت الوصول قد يتأخر حسب نظام أندرويد.':'Alerts are checked on app open. Saved maintenance and document dates are scheduled locally, including when closed; Android may delay delivery.'):(ar?'يتم فحص الاستحقاقات عند فتح التطبيق. تنبيهات المتصفح أثناء إغلاقه تحتاج خدمة Push خارجية.':'Alerts are checked on app open. Browser notifications while closed need a separate push service.')}</p><div class="notification-list">${alerts.length?alerts.map(a=>`<article class="notification-item ${a.severity} ${read[a.id]?'is-read':'is-unread'}" data-alert-id="${esc(a.id)}"><span class="notification-kind">${notificationIcon(a.kind)}</span><div><h3>${esc(a.title)}</h3><p>${esc(a.detail)}</p><small>${a.kind==='odometer'?(ar?'تذكير دوري كل 10 أيام':'10-day periodic reminder'):(a.severity==='overdue'?(ar?'يتطلب انتباه':'Needs attention'):(ar?'تذكير تلقائي':'Automatic reminder'))}</small></div><div class="notification-actions"><button data-alert-open="${esc(a.id)}">${a.kind==='odometer'?(ar?'تحديث':'Update'):(ar?'عرض':'View')}</button><button data-alert-snooze="${esc(a.id)}">${ar?'ذكرني لاحقا':'Remind later'}</button></div></article>`).join(''):`<div class="notification-empty"><b>✓</b><h3>${ar?'لا توجد إشعارات حاليا':'No notifications right now'}</h3><p>${ar?'سنظهر هنا الصيانات والتجديدات والتذكيرات المهمة.':'Maintenance, renewal and important reminders will appear here.'}</p></div>`}</div>${alerts.length?`<footer><button id="markAlertsRead">${ar?'تحديد الكل كمقروء':'Mark all as read'}</button><small>${checked?(ar?'التذكيرات المحلية قيد التشغيل':'Local reminders are on'):(ar?'التذكيرات المحلية متوقفة':'Local reminders are off')}</small></footer>`:''}</aside>`;document.body.appendChild(layer);let close=()=>{layer.remove();refreshAlertBadge(v)};layer.querySelector('.notification-backdrop').onclick=close;layer.querySelector('.notification-close').onclick=close;let toggle=layer.querySelector('#webNotificationToggle input');toggle?.addEventListener('change',async()=>{toggle.disabled=true;let ok=await setWebNotificationsEnabled(toggle.checked);if(toggle.checked&&ok){await resetWebNotificationDelivery(v);await dispatchDueWebNotifications(v)}close();showAlerts(v)});layer.querySelectorAll('[data-alert-open]').forEach(b=>b.onclick=async()=>{let a=alerts.find(x=>x.id===b.dataset.alertOpen);await markNotificationRead(v,a.id);close();if(a.action==='odometer')routePath('#/odometer');else if(a.action==='maintenance')routePath('#/maintenance');else if(a.action==='driver-docs')routePath('#/settings/drivers');else routePath('#/cars/'+encodeURIComponent(v.id)+'?tab=docs')});layer.querySelectorAll('[data-alert-snooze]').forEach(b=>b.onclick=async()=>{await snoozeNotification(b.dataset.alertSnooze,24);await resetWebNotificationDelivery(v,b.dataset.alertSnooze);layer.querySelector(`[data-alert-id="${CSS.escape(b.dataset.alertSnooze)}"]`)?.remove();toast(ar?'سنذكرك غدا':'We will remind you tomorrow');refreshAlertBadge(v)});layer.querySelector('#markAlertsRead')?.addEventListener('click',async()=>{for(let a of alerts)await markNotificationRead(v,a.id);layer.querySelectorAll('.notification-item').forEach(x=>x.classList.replace('is-unread','is-read'));refreshAlertBadge(v)})}
function drawerIcon(name){return TablohGarajProUI.semanticIcon(name)}
function drawerHtml(){let dark=document.documentElement.classList.contains('dark'),ar=currentLang==='ar',gp=uiGoogleProfile;const row=(key,label,icon,extra='')=>`<button type="button" data-short="${key}" ${extra}><span class="drawer-icon">${drawerIcon(icon)}</span><b>${label}</b><i class="drawer-disclosure" aria-hidden="true">${drawerIcon('chevron')}</i></button>`;let user=gp?`${gp.picture?`<img class="drawer-avatar" src="${esc(gp.picture)}" alt="">`:`<b>${esc((gp.name||gp.email||'G').slice(0,1))}</b>`}<span><strong>${esc(gp.name||gp.email||'Google')}</strong><small>${esc(gp.email||(ar?'حساب Google مرتبط':'Google account linked'))}</small></span>`:`<b>${drawerIcon('user')}</b><span><strong>${ar?'مستخدم محلي':'Local user'}</strong><small>${ar?'بدون حساب':'No account'}</small></span>`;return `<div class="drawer-shade"></div><aside class="side-drawer navigation-drawer" role="dialog" aria-modal="true" aria-label="${ar?'القائمة':'Navigation'}" aria-hidden="true" inert><div class="drawer-brand"><img class="studio-header-logo" src="assets/studio/header-logo.webp" alt="${ar?'ع التابلوه':'3al-Tabloh'}" width="720" height="240"><button type="button" class="close-drawer" aria-label="${ar?'إغلاق':'Close'}">×</button></div><div class="drawer-driving" data-managed-group="drive autohome" role="group" aria-label="${ar?'اختصارات القيادة':'Driving shortcuts'}"><button type="button" data-short="drive-mode" data-managed-section="drive"><span class="drawer-driving-icon" aria-hidden="true">${studioBrandSymbol('drive-mode')}</span><bdi>Drive Mode</bdi></button><button type="button" data-short="autohome" data-managed-section="autohome"><span class="drawer-driving-icon" aria-hidden="true">${studioBrandSymbol('autohome')}</span><bdi>AutoHome</bdi></button></div><div class="drawer-user">${user}</div><div class="drawer-links drawer-main"><h2 class="drawer-group-title">${ar?'المركبة وإدارتها':'Vehicle management'}</h2>${row('home',tr('home'),'home')}${row('cars',tr('cars'),'cars')}${row('maintenance',ar?'الصيانات':'Maintenance','maintenance')}${row('fuel',ar?'التزود بالوقود':'Refuel','fuel')}${row('expenses',ar?'المصروفات':'Expenses','expense')}${row('documents',ar?'المستندات':'Documents','documents')}${row('reports',tr('reports'),'reports')}</div><div class="drawer-links"><h2 class="drawer-group-title">${ar?'أدوات القيادة والخدمات':'Driving and services'}</h2>${row('tools',ar?'أدوات السيارة وOBD':'Car tools & OBD','cars')}${row('trips',ar?'الرحلات':'Trips','trips')}${row('diagnostics',ar?'التشخيص والأكواد':'Diagnostics & codes','diagnostics')}${row('egypt-market',ar?'دليل سيارات مصر':'Egypt car guide','egypt-market')}${row('roadside',ar?'الطوارئ على الطريق':'Roadside help','roadside')}${row('transfer',ar?'نقل البيانات المشفر':'Encrypted transfer','transfer')}</div><div class="drawer-links"><h2 class="drawer-group-title">${ar?'التطبيق والتفضيلات':'App and preferences'}</h2>${row('attachments',ar?'مركز المرفقات':'Attachments center','attachments')}${row('settings',tr('settings'),'more')}<button type="button" class="theme-drawer"><span class="drawer-icon">${drawerIcon(dark?'sun':'moon')}</span><b>${dark?(ar?'الوضع الفاتح':'Light mode'):(ar?'الوضع الداكن':'Dark mode')}</b></button></div><div class="drawer-links"><h2 class="drawer-group-title">${ar?'معلومات ودعم':'Information and support'}</h2>${row('install',ar?'تثبيت عَ التابلوه':'Install 3al-Tabloh','install',!pwaInstalled()&&window.TablohPWAInstall?.available?'':'hidden')}${row('about',ar?'حول عَ التابلوه':'About 3al-Tabloh','about')}</div></aside>`}
function bindGlobalChrome(){let d=document.querySelector('.side-drawer'),sh=document.querySelector('.drawer-shade'),returnFocus;const tog=on=>{if(!d)return;if(on)returnFocus=document.activeElement;d.inert=!on;d.setAttribute('aria-hidden',String(!on));d.classList.toggle('open',on);sh?.classList.toggle('open',on);if(on)d.querySelector('.close-drawer')?.focus();else returnFocus?.focus()};document.querySelectorAll('.global-menu').forEach(b=>b.onclick=()=>tog(true));document.querySelectorAll('.close-drawer').forEach(b=>b.onclick=()=>tog(false));if(sh)sh.onclick=()=>tog(false);d?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();tog(false)}if(e.key==='Tab'){let nodes=[...d.querySelectorAll('button:not([hidden])')],first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});document.querySelector('.theme-drawer')?.addEventListener('click',toggleTheme);document.querySelector('.global-alerts')?.addEventListener('click',async()=>{let v=await activeVehicle();v?showAlerts(v):toast('لا توجد سيارة حالية')});document.querySelectorAll('[data-short]').forEach(b=>b.onclick=async()=>{let a=b.dataset.short;tog(false);if(a==='drive-mode'){location.assign('./cockpit/index.html?mode=drive');return}if(a==='autohome'){routePath('#/module/cockpit?panel=autohome');return}if(a==='install'){if(window.TablohNativeApp===true)openAppCoreUpdate();else routePath('#/settings/install');return}if(['home','cars','maintenance','reports','settings','attachments','tools'].includes(a)){routePath('#/'+a);return}if(a==='about'){routePath('#/settings/about');return}if(['cockpit','trips','diagnostics','egypt-market','roadside','transfer'].includes(a)){routePath('#/module/'+a);return}let v=await activeVehicle();if(a==='fuel')routePath('#/refuel');else if(v&&a==='documents')routePath('#/cars/'+encodeURIComponent(v.id)+'?tab=docs');else if(v&&a==='expenses'){await showActivity('log');let filter=document.getElementById('historyType');if(filter){filter.value='مصروف';filter.dispatchEvent(new Event('change'))}}});setTimeout(()=>{activeVehicle().then(v=>{if(v){refreshAlertBadge(v).catch(()=>{});dispatchDueWebNotifications(v).catch(()=>{})}}).catch(()=>{})},0)}
window.addEventListener('tabloh-pwa-install-state',()=>{let row=document.querySelector('.navigation-drawer [data-short="install"]');if(row)row.hidden=pwaInstalled()||!window.TablohPWAInstall?.available});
function legalFooter(){let ar=currentLang==='ar';return `<footer class="legal-footer"><a href="privacy/" data-legal-link>${ar?'سياسة الخصوصية':'Privacy Policy'}</a><span aria-hidden="true">·</span><a href="terms/" data-legal-link>${ar?'شروط الاستخدام':'Terms of Service'}</a><span aria-hidden="true">·</span><a href="mailto:AppCore.web@gmail.com">${ar?'الدعم والتواصل':'Support'}</a></footer>`}
function bindLegalLinks(mode='route',fromSettings=false){document.querySelectorAll('[data-legal-link]').forEach(a=>a.addEventListener('click',()=>{sessionStorage.setItem('3at-legal-return',JSON.stringify({url:location.href,mode,slide:onboardingIndex,fromSettings}))}))}
function fileToImage(file,max=1280,quality=.82){return new Promise((res,rej)=>{if(!file||!file.type.startsWith('image/'))return rej(new Error('image'));let img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{let scale=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',quality))};img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('image'))};img.src=u})}
function vehiclePhoto(v,cls=''){let image=safeMedia(v?.photoData);if(image)return `<div class="vehicle-photo ${esc(cls)}" style="background-image:url('${image}')"></div>`;const garajImage=TablohGarajCore.imageFor(v||{});if(garajImage)return `<div class="vehicle-photo gj-vehicle-render ${esc(cls)}"><img ${window.TablohCompactGaraj?"data-gj-compact":"src"}="${esc(garajImage)}" alt="${T('رسم توضيحي للمركبة','Generic vehicle illustration')}"><small>${T('رسم توضيحي','Illustration')}</small></div>`;const moto=v?.vehicleKind&&v.vehicleKind!=='car';if(moto){let ref=window.TablohMotorcycles?.photoFor(v?.motorcycleCatalogId),year=Number(v?.year||0);if(ref&&ref.match==='2027_model_photo_not_suitable_for_older_years'&&year<2027)ref=null;if(ref&&ref.match==='2015_variant_only'&&year&&year!==2015)ref=null;return `<div class="vehicle-photo motorcycle-photo ${esc(cls)}"><img class="moto-fallback" src="assets/motorcycle-placeholder.svg" alt="${T('صورة توضيحية عامة وليست صورة الموديل','Generic illustration, not model photo')}">${ref?`<img data-moto-hero src="${esc(ref.url)}" alt="${esc(v.make)} ${esc(v.model)} — ${T('صورة مرجعية','Reference photograph')}" loading="lazy" referrerpolicy="no-referrer">`:''}<span class="moto-photo-disclaimer">${ref?T('صورة مرجعية • قد تختلف سنة الصنع','Reference photo • model year may differ'):T('صورة الموديل لم تُعتمد بعد','Model photo pending')}</span></div>`}if(cls==='list-photo')return `<div class="vehicle-photo default-car garage-photo-slot list-photo"><img alt=""><svg class="garage-photo-placeholder" viewBox="0 0 64 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 28v-8l7-3 6-9h24l6 9 7 3v8H7zm8 0v4m34-4v4M14 17h36M15 23h5m24 0h5"/></svg><small class="garage-photo-illustration" aria-hidden="true">${T('رسم توضيحي','Illustration')}</small></div>`;return `<div class="vehicle-photo default-car ${esc(cls)}"><img src="assets/car-sedan-generic.jpg" alt="${T('سيارة','Car')}"><span>＋ ${T('إضافة صورة','Add photo')}</span></div>`}

const logo=(dark=false)=>`<div class="app-logo brand-approved ${dark?'logo-dark':''}"><img src="assets/logo-horizontal.png" alt="عَ التابلوه"></div>`;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(16).slice(2),now=()=>new Date().toISOString(),esc=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=n=>Number(n||0).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB',{maximumFractionDigits:2}),money=n=>num(n)+(currentLang==='ar'?' جنيه':' EGP'),date=d=>displayDate(d);
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB,VER);r.onupgradeneeded=e=>{const d=r.result;for(const n of STORES){const s=d.objectStoreNames.contains(n)?r.transaction.objectStore(n):d.createObjectStore(n,{keyPath:'id'});if(n!=='settings'&&n!=='vehicles'&&!s.indexNames.contains('vehicleId'))s.createIndex('vehicleId','vehicleId',{unique:false});}};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('DB blocked'))})}
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}),store=(n,m='readonly')=>db.transaction(n,m).objectStore(n),all=n=>req(store(n).getAll()),put=(n,x)=>dataServices.put(n,x);
function del(n,id){return req(store(n,'readwrite').delete(id))}
async function activeVehicle(){const vs=await all('vehicles'),sel=await getSetting('activeVehicleId');return vs.find(v=>v.id===sel?.value)||vs.find(v=>v.status==='active')||vs[0]}
async function setActiveVehicle(id){await dataServices.active(id)} async function list(n,id){return dataServices.list(n,id)}
function toast(m){const e=document.createElement('div');e.className='toast';e.textContent=m;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
function garageVehicleMark(){
 return `<svg class="garage-vehicle-mark" viewBox="0 0 48 36" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <path class="garage-mark-roof" d="M3 14 24 4l21 10M6 14v17m36-17v17M9 15h30M12 19h24" stroke="currentColor" stroke-width="2.1"/>
 <g class="garage-mark-car" stroke="currentColor" stroke-width="1.9"><path d="m11 25 2.6-4.2h7.7l2.5 4.2 1.4 1.9v4.4H10v-4.4L11 25h12.8m-11.7 2.8h1.5m7.5 0h1.5M12.5 31.3v2m10-2v2"/></g>
 <g class="garage-mark-moto" stroke="currentColor" stroke-width="1.7"><circle cx="29.8" cy="30.5" r="3"/><circle cx="38.6" cy="30.5" r="3"/><path d="m29.8 30.5 3-4.5 3.7.6 2.1 3.9m-2.1-3.9-.9-3.9h-1.8m-.9 3.3-1.9-1.3h-2"/></g>
 </svg>`;
}
function navIcon(name){return '<b class="navico">'+(name==='cars'?garageVehicleMark():TablohGarajProUI.semanticIcon(name))+'</b>'}
// Keep existing page DOM and selectors intact; only move app chrome out of the scroll viewport.
function mountFixedAppFrame(){
 const screen=app.querySelector(':scope > .screen');
 if(!screen)return;
 let header=screen.querySelector(':scope > .app-header');
 if(!header){screen.insertAdjacentHTML('afterbegin',appHeader());header=screen.querySelector(':scope > .app-header')}
 const nav=screen.querySelector(':scope > nav');
 const shade=screen.querySelector(':scope > .drawer-shade'),drawer=screen.querySelector(':scope > .side-drawer');
 if(!header||!nav)return;
 const frame=document.createElement('div');frame.className='app-frame';
 screen.before(frame);frame.append(header,screen,nav);
 if(shade)frame.append(shade);if(drawer)frame.append(drawer);
 screen.classList.add('app-scroll');screen.scrollTop=0;
}
function shell(body,active='home'){telemetryScreen('app');app.innerHTML=`<main class="screen">${body}${drawerHtml()}<nav><button data-nav="home" class="${active==='home'?'active':''}">${navIcon('home')}<span>${tr('home')}</span></button><button data-nav="cars" class="${active==='cars'?'active':''}">${navIcon('cars')}<span>${tr('cars')}</span></button><button data-nav="maintenance" class="${active==='maintenance'?'active':''}">${navIcon('maintenance')}<span>${currentLang==='ar'?'الصيانات':'Maintenance'}</span></button><button data-nav="activity" class="${active==='activity'?'active':''}">${navIcon('reports')}<span>${currentLang==='ar'?'التقارير والسجل':'Reports & history'}</span></button><button data-nav="settings" class="${active==='settings'?'active':''}">${navIcon('more')}<span>${tr('settings')}</span></button></nav></main>`;mountFixedAppFrame();document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>routePath('#/'+b.dataset.nav));updateManagedSections();bindGlobalChrome();finalizeUI();TablohGarajProUI.decorate(app)}
function wrap(title,html,back=render){shell(`<section class="panel"><div class="form-head"><button id="back" class="textbtn">رجوع</button><h2>${title}</h2></div>${html}</section>`);document.getElementById('back').onclick=back}
async function addVehicle(v){const t=now(),x={id:uid(),make:v.make,model:v.model,year:+v.year,currentOdometer:+v.odometer,photoData:v.photoData||null,garajShape:TablohGarajCore.validAppearance(v.vehicleKind||'car',v.garajShape,v.garajColor)?v.garajShape:'',garajColor:TablohGarajCore.validAppearance(v.vehicleKind||'car',v.garajShape,v.garajColor)?v.garajColor:'',vehicleKind:['car','motorcycle','scooter_petrol','scooter_electric'].includes(v.vehicleKind)?v.vehicleKind:'car',motorcycleCatalogId:window.TablohMotorcycles?.byId(v.motorcycleCatalogId)?.id||'',motorcycleEngineCc:window.TablohMotorcycles?.byId(v.motorcycleCatalogId)?.engine_cc??null,motorPowerW:window.TablohMotorcycles?.byId(v.motorcycleCatalogId)?.motor_power_w??null,trim:v.trim||'',generation:v.generation||'',market:v.market||'',engineCode:v.engineCode||'',egyptResearchId:/^eg-[a-zA-Z0-9-]{1,180}$/.test(v.egyptResearchId||'')?v.egyptResearchId:'',preferredFuel:v.vehicleKind==='scooter_electric'?'كهرباء':v.preferredFuel||'بنزين 92',status:'active',createdAt:t,updatedAt:t};TablohCore.validateRow('vehicles',x);if(!Number.isSafeInteger(x.currentOdometer)||x.currentOdometer<0||x.currentOdometer>9999999)throw Error('invalid-odometer');const tx=db.transaction(['vehicles','odometerReadings'],'readwrite');tx.objectStore('vehicles').add(x);tx.objectStore('odometerReadings').add({id:uid(),vehicleId:x.id,reading:+v.odometer,recordedAt:t,source:'vehicle_create',createdAt:t});return new Promise((r,j)=>{tx.oncomplete=async()=>{await setActiveVehicle(x.id);telemetryAdded('vehicle');r(x)};tx.onerror=()=>j(tx.error)})}
function recordOdo(tx,v,n,source,t,fields=null){dataServices.recordOdometer(tx,v.id,n,source,t,fields)}
async function getSetting(id){return req(store('settings').get(id))}
async function saveSetting(id,value){return put('settings',{id,value,updatedAt:now()})}
function splash(){app.innerHTML='<main class="tabloh-app-boot" aria-busy="true"></main>'}
let onboardingIndex=0;
const ACCESS_COPY={
 ar:{slides:[
  {title:'مرحباً بك في <em>عَ</em> التابلوه',desc:'الحل المتكامل لإدارة بيانات وصيانات سيارتك',sub:'بسهولة .. بسرعة .. واحترافية',image:'assets/workshop-ambience.jpg',features:[['car','سجل سيارات مفصل'],['maintenance','متابعة الصيانات'],['report','تقارير ومصروفات']]},
  {title:'تابع صيانات سيارتك',desc:'سجل كل الصيانات والإصلاحات والمصروفات',sub:'مع تذكيرات بالمواعيد القادمة',image:'assets/car-sedan-gray-generic.jpg',features:[['bell','تذكيرات الصيانة'],['settings','سجل الإصلاحات'],['oil','تغيير الزيوت']]},
  {title:'تقارير ومتابعة شاملة',desc:'اعرف مصروفات سيارتك وتابع بياناتها بسهولة',sub:'كل التفاصيل في مكان واحد',image:'assets/car-suv-generic.jpg',features:[['expense','تقارير المصروفات'],['report','إحصائيات شاملة'],['transfer','تصدير البيانات']]}
 ],next:'التالي',start:'ابدأ الآن',google:'المتابعة باستخدام Google',googleHelp:'سجل دخولك بحساب Google الخاص بك لاستخدام النسخ الاحتياطي على Google Drive',offline:'المتابعة بدون حساب',offlineHelp:'استخدم التطبيق مباشرة على هذا الجهاز — جميع بياناتك محفوظة محلياً',welcome:'مرحباً بك في <em>عَ</em> التابلوه',welcomeSub:'إدارة سياراتك بسهولة واحترافية',or:'أو',backup:'نسخ احتياطي',backupSub:'على Google Drive',manage:'إدارة كاملة',manageSub:'لبيانات وصيانات السيارات',works:'يعمل بدون إنترنت',worksSub:'بياناتك دائماً معك',soon:'سيتم تفعيل تسجيل Google عند ربط Google Cloud لاحقاً.'},
 en:{slides:[
  {title:'Welcome to <em>3al-Tabloh</em>',desc:'The complete solution for your car data and maintenance',sub:'Easy • Fast • Professional',image:'assets/workshop-ambience.jpg',features:[['car','Vehicle records'],['maintenance','Maintenance'],['report','Reports & expenses']]},
  {title:'Track your maintenance',desc:'Record maintenance, repairs and expenses',sub:'With reminders for upcoming service',image:'assets/car-sedan-gray-generic.jpg',features:[['bell','Service reminders'],['settings','Repair history'],['oil','Oil changes']]},
  {title:'Reports and insights',desc:'Understand your car expenses and data easily',sub:'Everything in one place',image:'assets/car-suv-generic.jpg',features:[['expense','Expense reports'],['report','Full insights'],['transfer','Data export']]}
 ],next:'Next',start:'Get Started',google:'Continue with Google',googleHelp:'Sign in with your Google account to use backup with Google Drive',offline:'Continue without an account',offlineHelp:'Use the app directly on this device — all your data is stored locally',welcome:'Welcome to <em>3al-Tabloh</em>',welcomeSub:'Manage your cars easily and professionally',or:'or',backup:'Backup',backupSub:'via Google Drive',manage:'Full Management',manageSub:'for your car data & maintenance',works:'Works Offline',worksSub:'Your data is always with you',soon:'Google sign-in will be enabled when Google Cloud is connected later.'}
};
function languageSwitch(){return `<div class="entry-language" role="group" aria-label="Language"><button data-lang="en" class="${currentLang==='en'?'active':''}">English</button><button data-lang="ar" class="${currentLang==='ar'?'active':''}">عربي</button></div>`}
function bindLanguage(renderFn){document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{currentLang=b.dataset.lang;localStorage.setItem('3at-lang',currentLang);applyLocale();renderFn()})}
function welcome(index=onboardingIndex){onboardingIndex=Math.max(0,Math.min(2,index));const c=ACCESS_COPY[currentLang],x=c.slides[onboardingIndex],ar=currentLang==='ar',installed=pwaInstalled();app.innerHTML=`<main class="entry onboarding-v05"><section class="ob-visual" style="--ob-image:url('${new URL(x.image,document.baseURI).href}')"><div class="ob-shade"></div><div class="ob-accent"></div>${languageSwitch()}<button type="button" class="ob-install-entry ${installed?'is-installed':''}" id="obInstall" aria-label="${installed?(ar?'مثبت بالفعل':'Installed'):(ar?'تثبيت التطبيق':'Install app')}"><span class="ob-install-entry-icon" aria-hidden="true">${TablohGarajProUI.semanticIcon(installed?'check':'install')}</span><b>${installed?(ar?'مثبت بالفعل':'Installed'):(ar?'تثبيت التطبيق':'Install app')}</b></button><img class="ob-logo" src="assets/logo-horizontal.png" alt="3al-Tabloh"></section><section class="ob-card"><h1>${x.title}</h1><p>${x.desc}</p><strong>${x.sub}</strong><div class="ob-features">${x.features.map(f=>`<div><b>${TablohGarajProUI.semanticIcon(f[0])}</b><span>${f[1]}</span></div>`).join('')}</div><div class="ob-dots">${[0,1,2].map(i=>`<button data-slide="${i}" class="${i===onboardingIndex?'active':''}" aria-label="${i+1}"></button>`).join('')}</div><div class="ob-actions">${onboardingIndex?`<button class="ob-prev" id="obPrev" aria-label="${ar?'السابق':'Previous'}">${ar?'›':'‹'}</button>`:''}<button class="primary ob-next" id="obNext">${onboardingIndex===2?c.start:c.next}<b>${ar?'‹':'›'}</b></button></div>${legalFooter()}</section></main>`;
 bindLegalLinks('onboarding');telemetryScreen('onboarding',onboardingIndex);bindLanguage(()=>welcome(onboardingIndex));document.getElementById('obInstall')?.addEventListener('click',()=>settingsInstall({source:'onboarding',slide:onboardingIndex}));document.querySelectorAll('[data-slide]').forEach(b=>b.onclick=()=>welcome(+b.dataset.slide));document.getElementById('obPrev')?.addEventListener('click',()=>welcome(onboardingIndex-1));document.getElementById('obNext').onclick=()=>onboardingIndex===2?(telemetryEvent('onboarding_completed'),loginScreen()):welcome(onboardingIndex+1);
 let sx=0;const root=document.querySelector('.onboarding-v05');root.addEventListener('touchstart',e=>sx=e.changedTouches[0].clientX,{passive:true});root.addEventListener('touchend',e=>{let dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)<45)return;const forward=currentLang==='ar'?dx>0:dx<0;welcome(onboardingIndex+(forward?1:-1))},{passive:true});
}
function loginScreen(fromSettings=false){const c=ACCESS_COPY[currentLang];app.innerHTML=`<main class="entry access-v05"><div class="access-bg"></div><div class="access-accent"></div>${languageSwitch()}<button class="access-back" id="back" aria-label="${currentLang==='ar'?'رجوع':'Back'}">${currentLang==='ar'?'›':'‹'}</button><section class="access-brand"><img src="assets/logo-horizontal.png" alt="3al-Tabloh"><small>${currentLang==='ar'?'إدارة بيانات وصيانات السيارات':'Car Data & Maintenance Management'}</small></section><section class="access-card"><h1>${c.welcome}</h1><p>${c.welcomeSub}</p><div id="googleAccess" style="display:flex;justify-content:center;min-height:40px" aria-label="${c.google}"></div><div class="access-or"><span></span><b>${c.or}</b><span></span></div><button id="offlineAccess" class="access-option offline-option"><span class="local-user-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.5-4 2.8-6 6.5-6s6 2 6.5 6"/></svg></span><b>${c.offline}</b><i>${currentLang==='ar'?'‹':'›'}</i></button><label class="local-import-link"><span aria-hidden="true">↥</span><b>${currentLang==='ar'?'استيراد بيانات الحساب محليا':'Import local account data'}</b><input id="loginImport" type="file" accept="application/json,.json"></label><small class="access-help">${c.offlineHelp}</small><div class="access-benefits"><div><b>☁↑</b><strong>${c.backup}</strong><small>${c.backupSub}</small></div><div><b>▥</b><strong>${c.manage}</strong><small>${c.manageSub}</small></div><div><b>✓</b><strong>${c.works}</strong><small>${c.worksSub}</small></div></div>${legalFooter()}</section></main>`;
 bindLegalLinks('login',fromSettings);telemetryScreen('login');bindLanguage(()=>loginScreen(fromSettings));document.getElementById('back').onclick=()=>fromSettings?routePath('#/settings/user'):welcome(2);googleSignIn({fromSettings,element:document.getElementById('googleAccess')});document.getElementById('offlineAccess').onclick=async()=>{let p=await getSetting('localProfile');if(!p)await saveSetting('localProfile',{name:currentLang==='ar'?'مستخدم محلي':'Local user',mode:'local',createdAt:now()});await saveSetting('uiIntroVersion',APP_VERSION);telemetryEvent('local_login_completed',{login_method:'local'});let v=await activeVehicle();v?routePath(fromSettings?'#/settings/user':'#/home'):addScreen()};document.getElementById('loginImport').onchange=e=>importBackup(e,{fromLogin:true,fromSettings});
}
function localProfile(){loginScreen()}
function addScreen(){telemetryScreen('app');let photo=null;app.innerHTML=`<main class="entry"><section class="entry-card car-entry">${logo(false)}<div class="step vehicle-wizard-progress" id="vehicleWizardProgress">${T("المرحلة 1 من 5","Step 1 of 5")}</div><div class="vehicle-create-heading"><h1>${T("إضافة مركبتك الأولى","Add your first vehicle")}</h1><p class="muted">${T("اختر نوع المركبة، ثم الماركة والموديل والسنة والعداد؛ الباقي اختياري.","Choose the vehicle type, make, model, year and odometer. Other details are optional.")}</p></div><form id="f" class="form vehicle-create-form">
 <section class="vehicle-wizard-step active" data-wizard-step="0"><h2>${T("نوع المركبة","Vehicle type")}</h2>${TablohMotorcycleUI.pickerHtml(null,currentLang)}</section>
 <section class="vehicle-wizard-step" data-wizard-step="1" hidden><h2>${T("اختيار الماركة","Choose make")}</h2><div class="vehicle-quick-pickers" aria-label="${T("اختيار السيارة","Choose car")}"><div class="vehicle-catalog-action"></div></div><label>${T("الماركة","Make")}<input name="make" required placeholder="مثال: Toyota" autocomplete="off"></label></section>
 <section class="vehicle-wizard-step" data-wizard-step="2" hidden><h2>${T("الموديل والسنة","Model and year")}</h2><div class="vehicle-core-fields"><label>${T("الموديل","Model")}<input name="model" required placeholder="مثال: Corolla" autocomplete="off"></label><label>${T("سنة الصنع","Model year")}<input name="year" type="number" min="1950" max="${new Date().getFullYear()+1}" value="${new Date().getFullYear()}" required></label><label>${T("الجيل / كود الموديل (اختياري)","Generation / model code (optional)")}<input name="generation" placeholder="مثال: CN7"></label></div></section>
 <section class="vehicle-wizard-step" data-wizard-step="3" hidden><h2>${T("بيانات المركبة","Vehicle details")}</h2><label>${T("قراءة العداد الحالية","Current odometer")}<input name="odometer" type="number" min="0" required placeholder="${T("كم","km")}"></label><p class="muted">${T("يمكن ضبط الشكل واللون والصورة، وبقية البيانات اختيارية.","You can set the shape, color and photo. Remaining details are optional.")}</p></section>
 <section class="vehicle-wizard-step" data-wizard-step="4" hidden><h2>${T("المراجعة والتفاصيل الاختيارية","Review and optional details")}</h2>
 <details class="vehicle-more-details">
  <summary>${T("تفاصيل إضافية وصورة للمركبة","Extra details and vehicle photo")} <small>${T("اختياري","Optional")}</small></summary>
  <div class="vehicle-extra-fields"><label>${T("سوق المركبة (للمراجع فقط)","Vehicle market (reference only)")}<select name="market"><option value="">${T("غير محدد","Unspecified")}</option><option value="EG">${T("مصر","Egypt")}</option><option value="other">${T("سوق آخر","Other market")}</option></select></label><label>${T("المحرك (اختياري)","Engine (optional)")}<input name="engineCode" placeholder="مثال: 1.6 / G2.5 GDi"></label><label class="vehicle-photo-picker empty-photo" id="photoBox"><span class="car-photo-placeholder" aria-hidden="true"><svg viewBox="0 0 120 64"><path d="M19 40l8-15c2-4 6-6 10-7l31-5c7-1 13 1 18 6l10 11 11 3c4 1 7 5 7 9v6H8v-4c0-2 2-4 5-4h6z"/><circle cx="31" cy="48" r="9"/><circle cx="91" cy="48" r="9"/></svg><i>+</i></span><b>＋ ${T("إضافة صورة للمركبة","Add vehicle photo")}</b><small>${T("اختياري • من الكاميرا أو المعرض","Optional • Camera or gallery")}</small><input id="carPhoto" type="file" accept="image/*"></label></div>
 </details>
 <details class="vehicle-research-details">
  <summary>${T("دليل مصر ومصادر الصيانة","Egypt directory and maintenance sources")} <small>${T("اختياري · بيانات بحثية","Optional · Research data")}</small></summary>
  <div class="vehicle-research-inner"><div class="vehicle-research-picker"></div><a href="./egypt-market/index.html" class="vehicle-research-link">${T("عرض تفاصيل دليل سيارات مصر ومصادره","View Egypt car directory and sources")}</a></div>
 </details>
 </section>
 <nav class="vehicle-wizard-actions" aria-label="${T("خطوات إضافة المركبة","Vehicle setup steps")}"><button type="button" class="secondary" id="vehicleWizardBack">${T("السابق","Back")}</button><button type="button" class="primary" id="vehicleWizardNext">${T("التالي","Next")}</button></nav>
 <button class="primary vehicle-create-submit" type="submit" hidden>${T("إضافة مركبة","Add vehicle")}</button>
 </form></section></main>`;TablohSmart.bindCatalog(document.getElementById('f'),currentLang);TablohEgyptBridge.bindForm(document.getElementById('f'),currentLang);
 const firstCarForm=document.getElementById('f');
 const catalogAction=firstCarForm.querySelector('.car-catalog-launch');
 const researchAction=firstCarForm.querySelector('.egypt-bridge-open');
 const researchStatus=firstCarForm.querySelector('.egypt-bridge-status');
 if(catalogAction)firstCarForm.querySelector('.vehicle-catalog-action').append(catalogAction);
 if(researchAction)firstCarForm.querySelector('.vehicle-research-picker').append(researchAction);
 if(researchStatus)firstCarForm.querySelector('.vehicle-research-picker').append(researchStatus);firstCarForm.querySelector('[data-wizard-step="3"]').append(document.getElementById('photoBox'));TablohGarajUI.bind(firstCarForm,null,currentLang);
 let wizardStep=0,wizardSteps=[...firstCarForm.querySelectorAll('[data-wizard-step]')],wizardBack=document.getElementById('vehicleWizardBack'),wizardNext=document.getElementById('vehicleWizardNext'),wizardSubmit=firstCarForm.querySelector('.vehicle-create-submit');
 const showWizardStep=next=>{wizardStep=Math.max(0,Math.min(wizardSteps.length-1,next));wizardSteps.forEach((s,i)=>{s.hidden=i!==wizardStep;s.classList.toggle('active',i===wizardStep)});document.getElementById('vehicleWizardProgress').textContent=T(`المرحلة ${wizardStep+1} من ${wizardSteps.length}`,`Step ${wizardStep+1} of ${wizardSteps.length}`);wizardBack.hidden=wizardStep===0;wizardNext.hidden=wizardStep===wizardSteps.length-1;wizardSubmit.hidden=wizardStep!==wizardSteps.length-1;window.scrollTo({top:0,behavior:'smooth'})};
 const validateWizardStep=()=>{const fields=[...wizardSteps[wizardStep].querySelectorAll('input[required],select[required]')];for(const field of fields)if(!field.reportValidity()){field.focus();return false}return true};
 wizardBack.onclick=()=>showWizardStep(wizardStep-1);wizardNext.onclick=()=>{if(validateWizardStep())showWizardStep(wizardStep+1)};firstCarForm.addEventListener('invalid',e=>{const step=e.target.closest('[data-wizard-step]');if(step&&+step.dataset.wizardStep!==wizardStep)showWizardStep(+step.dataset.wizardStep);const details=e.target.closest('details');if(details)details.open=true},true);firstCarForm.addEventListener('submit',e=>{if(wizardStep!==4){e.preventDefault();e.stopImmediatePropagation();if(validateWizardStep())showWizardStep(wizardStep+1)}},true);showWizardStep(0);document.getElementById('carPhoto').onchange=async e=>{try{photo=await fileToImage(e.target.files[0]);let box=document.getElementById('photoBox');box.classList.remove('empty-photo');box.querySelector('.car-photo-placeholder')?.remove();let im=box.querySelector('img');if(!im){im=document.createElement('img');im.alt=T('صورة المركبة','Vehicle photo');box.prepend(im)}im.src=photo}catch{toast(T('تعذر قراءة الصورة','Could not read photo'))}};document.getElementById('f').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target),x=await addVehicle({make:f.get('make'),model:f.get('model'),vehicleKind:f.get('vehicleKind'),motorcycleCatalogId:f.get('motorcycleCatalogId'),year:f.get('year'),generation:f.get('generation'),market:f.get('market'),engineCode:f.get('engineCode'),egyptResearchId:f.get('egyptResearchId'),odometer:f.get('odometer'),photoData:photo,garajShape:f.get('garajShape'),garajColor:f.get('garajColor')});routePath('#/home')}}
async function fuelConsumptionMetrics(v,fuelsInput=null,odosInput=null){
 const fuels=fuelsInput||await list('fuelEntries',v.id),odos=odosInput||await list('odometerReadings',v.id);
 const scoped=rows=>rows.filter(x=>x&&(!v.id||x.vehicleId===v.id));
 const positive=scoped(fuels).filter(x=>Number.isFinite(fuelQuantity(x))&&fuelQuantity(x)>0);
 const units=new Set(positive.map(x=>fuelUnit(x.fuelType)));
 const unit=units.size===1?[...units][0]:units.size?null:fuelUnit(preferredFuelType(v));
 const empty=quality=>({l100:null,kmPerL:null,cost100:null,quality,unit,cycles:[]});
 // Petrol and diesel cannot share a consumption calculation just because both use litres.
 const families=new Set(positive.map(x=>String(x.fuelType||'').startsWith('بنزين ')?'petrol':x.fuelType));
 if(unit===null||families.size>1)return empty('mixed');
 const odo=x=>(typeof x==='number'||typeof x==='string'&&/^\d+$/.test(x.trim()))&&Number.isSafeInteger(Number(x))&&Number(x)>=0&&Number(x)<=9999999?Number(x):null;
 const entries=positive.map(f=>({f,start:odo(f.odometer),quantity:fuelQuantity(f)}));
 if(entries.some(x=>x.start===null))return empty('estimated');
 entries.sort((a,b)=>a.start-b.start||String(a.f.recordedAt||'').localeCompare(String(b.f.recordedAt||'')));
 const cost=rows=>{
  if(rows.some(({f})=>!(typeof f.total==='number'||typeof f.total==='string'&&f.total.trim()!==''&&/^\d+(?:\.\d+)?$/.test(f.total.trim()))||!Number.isFinite(Number(f.total))||Number(f.total)<0))return null;
  return rows.reduce((sum,{f})=>sum+Number(f.total),0);
 };
 const aggregate=(cycles,quality)=>{
  const quantity=cycles.reduce((sum,x)=>sum+x.liters,0),km=cycles.reduce((sum,x)=>sum+x.km,0);
  if(!(quantity>0&&km>0))return empty(quality);
  const knownCost=cycles.every(x=>x.cost!==null)?cycles.reduce((sum,x)=>sum+x.cost,0):null;
  return {l100:quantity/km*100,kmPerL:km/quantity,cost100:knownCost===null?null:knownCost/km*100,quality,unit,cycles};
 };
 // Duplicate odometer positions cannot certify a full-cycle boundary.
 const groups=[];
 for(const x of entries){
  const last=groups.at(-1);
  if(last&&last.start===x.start)last.rows.push(x);else groups.push({start:x.start,rows:[x]});
 }
 const full=groups.map((g,i)=>g.rows.length===1&&g.rows[0].f.isFull===true?i:-1).filter(i=>i>=0);
 if(full.length>=2){
  const cycles=[];
  for(let i=1;i<full.length;i++){
   const a=groups[full[i-1]],b=groups[full[i]],used=groups.slice(full[i-1]+1,full[i]+1).flatMap(g=>g.rows);
   cycles.push({fuel:b.rows[0].f,km:b.start-a.start,liters:used.reduce((sum,x)=>sum+x.quantity,0),endOdo:b.start,cost:cost(used)});
  }
  return aggregate(cycles,'full');
 }
 // Refuelling estimates are not measured fuel use; never count a distance twice.
 const readings=[...new Set(scoped(odos).map(x=>odo(x.reading)).filter(x=>x!==null))].sort((a,b)=>a-b);
 const cycles=[];
 for(let i=0;i<groups.length;i++){
  const g=groups[i],nextFuel=groups[i+1]?.start??Infinity;
  const nextRead=readings.find(x=>x>g.start)??Infinity;
  const end=Math.min(nextFuel,nextRead);
  if(!Number.isFinite(end)||end<=g.start)continue;
  cycles.push({fuel:g.rows[0].f,km:end-g.start,liters:g.rows.reduce((sum,x)=>sum+x.quantity,0),endOdo:end,cost:cost(g.rows)});
 }
 return aggregate(cycles,'estimated');
}

async function data(v){const [fuels,maint,exp,docs,inc,odos]=await dataServices.vehicleRows(v.id,['fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','odometerReadings']);const monthly=financialMetrics({fuels,maint,exp,docs,inc},TablohCore.periodStart('month')).total;let fuelMetrics=await fuelConsumptionMetrics(v,fuels,odos),consumption=fuelMetrics.kmPerL;return{fuels,odos,maint,smartMaint:await smartMaintenancePlans(v,maint),exp,docs,inc,monthly,consumption,fuelMetrics}}
function dueInfo(v,d){let vals=[];if(d.expiryDate)vals.push((new Date(d.expiryDate)-new Date())/864e5);if(d.nextDueOdometer)vals.push((d.nextDueOdometer-v.currentOdometer)/50);if(!vals.length)return null;let m=Math.min(...vals);return m<0?'متأخر':m<7?'مستحق قريبا':'سليم'}
function carArt(){return `<svg class="car-svg" viewBox="0 0 320 150" aria-hidden="true"><defs><linearGradient id="cg" x1="0" x2="1"><stop stop-color="#5e6875"/><stop offset=".55" stop-color="#c8d0d8"/><stop offset="1" stop-color="#687482"/></linearGradient><linearGradient id="win" x1="0" x2="1"><stop stop-color="#172b42"/><stop offset="1" stop-color="#587086"/></linearGradient></defs><path d="M45 91c9-20 24-34 48-40l49-12c28-7 56-2 78 14l30 22 28 8c12 4 18 12 18 24v12H25v-10c0-10 7-16 20-18z" fill="url(#cg)"/><path d="M101 55l43-10c24-6 48-2 68 12l20 15H84z" fill="url(#win)"/><path d="M156 46v27M82 76h154" stroke="#e9eef4" stroke-width="3" opacity=".8"/><circle cx="83" cy="118" r="25" fill="#152333"/><circle cx="83" cy="118" r="12" fill="#aab5c0"/><circle cx="247" cy="118" r="25" fill="#152333"/><circle cx="247" cy="118" r="12" fill="#aab5c0"/><path d="M29 101h35M272 97h20" stroke="#eef7ff" stroke-width="5" stroke-linecap="round"/><path d="M46 88h229" stroke="#566270" stroke-width="3" opacity=".6"/></svg>`}
async function dashboard(v){
 const s=await data(v),vs=await all('vehicles'),ar=currentLang==='ar',idx=Math.max(0,vs.findIndex(x=>x.id===v.id));
 const planned=[...s.maint,...(s.smartMaint||[])].filter(x=>!(x.smartKey&&x.needsCalibration)&&(x.nextDueOdometer||x.nextDueDate)).map(x=>({kind:'maint',title:x.type||'صيانة',km:x.nextDueOdometer?Number(x.nextDueOdometer)-Number(v.currentOdometer||0):null,days:x.nextDueDate?Math.ceil((new Date(x.nextDueDate)-new Date())/864e5):null,raw:x}));
 const docDue=s.docs.filter(isCurrentDocument).filter(x=>x.expiryDate&&!x.driverProfileId).map(x=>({kind:'doc',title:x.type||'مستند',days:Math.ceil((new Date(x.expiryDate)-new Date())/864e5),raw:x}));
 const upcoming=[...planned,...docDue].sort((a,b)=>Math.min(a.km==null?1e9:a.km/50,a.days==null?1e9:a.days)-Math.min(b.km==null?1e9:b.km/50,b.days==null?1e9:b.days)).slice(0,3);
 const overdue=upcoming.filter(x=>(x.km!=null&&x.km<0)||(x.days!=null&&x.days<0)).length,attention=upcoming.filter(x=>(x.km!=null&&x.km<=1500)||(x.days!=null&&x.days<=30)).length;
 const monthStart=TablohCore.periodStart('month'),monthFuel=s.fuels.filter(row=>fuelQuantity(row)>0&&new Date(row.recordedAt)>=monthStart);
 const monthQuantities=fuelQuantities(monthFuel);
 const monthFuelMetrics=monthFuel.length?await fuelConsumptionMetrics(v,monthFuel,s.odos):null;
 const last=[...s.maint].sort((a,b)=>String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')))[0];
 const icon=name=>TablohGarajProUI.img(({fuel:'fuel',car:'gauge',money:'wallet',gauge:'gauge',wrench:'nextservice',doc:'document'})[name]||'other');
 const dueLabel=x=>{if(x.km!=null){if(x.km<0)return ar?`متأخر ${num(Math.abs(x.km))} كم`:`${num(Math.abs(x.km))} km overdue`;if(x.km===0)return ar?'مستحقة الآن':'Due now';return ar?`بعد ${num(x.km)} كم`:`in ${num(x.km)} km`}if(x.days<0)return ar?`متأخر ${Math.abs(x.days)} يوم`:`${Math.abs(x.days)} days overdue`;if(x.days===0)return ar?'مستحق الآن':'Due now';return ar?`بعد ${x.days} ${x.days===1?'يوم':'أيام'}`:`in ${x.days} days`};
 const upcomingHtml=upcoming.length?upcoming.map(x=>{let due=dueLabel(x),state=((x.km!=null&&x.km<0)||(x.days!=null&&x.days<0))?'overdue':((x.km===0)||(x.days===0))?'due':'soon';return `<div class="premium-up-row"><b class="premium-up-icon ${x.kind}">${icon(x.kind==='maint'?'wrench':'doc')}</b><span><strong>${esc(x.title)}</strong><small>${x.kind==='maint'&&x.raw.nextDueOdometer?(ar?`مستحقة عند ${num(x.raw.nextDueOdometer)} كم`:`Due at ${num(x.raw.nextDueOdometer)} km`):x.raw.expiryDate?date(x.raw.expiryDate):''}</small></span><em class="${state}">${due}</em><i>‹</i></div>`}).join(''):`<div class="dash-empty">${ar?'لا توجد مواعيد قريبة حاليا':'No upcoming items right now'}</div>`;
 const fuelType=v.vehicleKind==='scooter_electric'?(ar?'كهرباء':'Electric'):v.fuelType||(v.preferredFuel?fuelName(v.preferredFuel):(ar?'غير محدد':'Not set'));
 const navItems=[
  ['garage','cars','#/cars',tr('cars')],
  ['service','maintenance','#/maintenance',T('الصيانة','Maintenance')],
  ['diagnosis','diagnostics','#/module/diagnostics',T('التشخيص','Diagnostics')],
  ['journey','trip','#/module/trips',T('الرحلات','Trips')],
  ['wallet','expense','#/activity/expenses',T('المصروفات','Expenses')],
  [v.vehicleKind==='scooter_electric'?'journey':'fuel',v.vehicleKind==='scooter_electric'?'lightning':'fuel','#/refuel',v.vehicleKind==='scooter_electric'?T('الشحن','Charging'):T('الوقود','Fuel')],
 ];
 const homeIcon=name=>name==='maintenance'?studioBrandSymbol('maintenance'):name==='diagnostics'?studioBrandSymbol('smart-obd'):TablohGarajProUI.semanticIcon(name);
 shell(`${appHeader('',true)}<div class="tabloh-dashboard"><section class="premium-car-card" id="vehicleHero" aria-label="${T('المركبة الحالية','Current vehicle')}">
 ${vehiclePhoto(v,'hero-photo')}<div class="premium-photo-shade"></div>
 <div class="dashboard-hero-id"><span class="premium-current">${v.vehicleKind&&v.vehicleKind!=='car'?T('الدراجة الحالية','Current motorcycle'):T('السيارة الحالية','Current car')}</span><h1><bdi>${esc(v.make)} ${esc(v.model)}</bdi></h1>${v.year?`<p>${T('موديل','Model year')} <bdi>${esc(v.year)}</bdi></p>`:''}</div>
 ${vs.length>1?`<button class="car-arrow prev" id="prevCar" aria-label="${T('المركبة السابقة','Previous vehicle')}">‹</button><button class="car-arrow next" id="nextCar" aria-label="${T('المركبة التالية','Next vehicle')}">›</button>`:''}
 <div class="studio-vehicle-stats">
  <div><b aria-hidden="true">${homeIcon('calendar')}</b><span><small>${T('سنة الصنع','Model year')}</small><strong><bdi>${esc(v.year||'—')}</bdi></strong></span></div>
  <button type="button" id="odoQuick" class="studio-odometer"><b aria-hidden="true">${homeIcon('gauge')}</b><span><small>${T('العداد','Odometer')}</small><strong>${num(v.currentOdometer)} ${T('كم','km')}</strong></span></button>
  <div><b aria-hidden="true">${homeIcon(v.vehicleKind==='scooter_electric'?'lightning':'fuel')}</b><span><small>${v.vehicleKind==='scooter_electric'?T('الطاقة','Energy'):T('نوع الوقود','Fuel type')}</small><strong>${esc(fuelType)}</strong></span></div>
 </div></section>
 <nav class="dashboard-shortcuts" aria-label="${T('اختصارات المركبة','Vehicle shortcuts')}">
 ${navItems.map(([color,icon,to,label])=>`<a data-tone="${color}" href="${to}"><b aria-hidden="true">${homeIcon(icon)}</b><span>${label}</span></a>`).join('')}</nav>
 <div class="dashboard-status">
 <button type="button" class="premium-attention ${overdue?'has-alert':''}" id="attentionCard"><b class="dash-card-icon" aria-hidden="true">${homeIcon('bell')}</b><span><strong>${T('تنبيهات عاجلة','Urgent alerts')}</strong><small>${overdue?T('تحتاج انتباه','Needs attention'):attention?T('عناصر تحتاج مراجعة','Items need review'):T('لا توجد تنبيهات عاجلة','No urgent alerts')}</small></span><i aria-hidden="true">‹</i></button>
 <section class="premium-upcoming"><div class="premium-section-title"><h3><b class="dash-card-icon" aria-hidden="true">${homeIcon('calendar')}</b>${T('القادم لمركبتك','Coming up')}</h3><button id="allMaint" type="button">${T('عرض الكل','View all')}</button></div>${upcomingHtml}</section></div>
  <section class="premium-month"><div class="premium-section-title"><h3><b class="dash-card-icon" aria-hidden="true">${homeIcon('reports')}</b>${ar?'ملخص هذا الشهر':'This month'}</h3></div><div class="premium-summary"><article><b class="sum-icon money">${icon('money')}</b><span>${ar?'إجمالي المصروفات':'Total expenses'}</span><strong>${money(s.monthly).replace(' جنيه','')}</strong><small>${ar?'جنيه':'EGP'}</small></article><article><b class="sum-icon gauge">${icon('gauge')}</b><span>${ar?'متوسط الاستهلاك':'Avg. consumption'}</span><strong>${monthFuelMetrics?.l100?num(monthFuelMetrics.l100):'—'}</strong><small>${monthFuelMetrics?.unit?fuelRateLabel(monthFuelMetrics.unit):''}</small></article><article><b class="sum-icon fuel">${icon('fuel')}</b><span>${ar?'الوقود':'Fuel'}</span><strong>${fuelQuantitiesText(monthQuantities)}</strong><small>${monthFuel.length?T('هذا الشهر','This month'):T('لا توجد بيانات','No data')}</small></article></div></section>
 <section class="premium-last"><b>${icon('wrench')}</b><span><small>${ar?'آخر صيانة':'Last maintenance'}</small><strong>${last?esc(last.type):(ar?'لا توجد صيانة مسجلة':'No maintenance yet')}</strong></span><time>${last?date(last.recordedAt):''}</time></section>
 <section class="unified-feature-hub" aria-label="${ar?'مركز أدوات السيارة':'Vehicle tools hub'}"><div class="premium-section-title"><h3>${ar?'أدوات إضافية':'More tools'}</h3></div><div class="unified-feature-links">
 <a href="#/tools" class="unified-feature-link" aria-label="${ar?'أدوات السيارة والتشخيص':'Car tools and diagnostics'}"><b>${icon('wrench')}</b><strong>${ar?'أدوات السيارة والتشخيص':'Car tools & diagnostics'}</strong></a>
 
 <a href="#/module/cockpit?panel=autohome" class="unified-feature-link" data-managed-section="autohome"><b>${studioBrandSymbol('autohome')}</b><strong>AutoHome</strong></a>
 <a href="#/module/egypt-market" class="unified-feature-link"><b>${icon('doc')}</b><strong>${ar?'دليل السيارات':'Car guide'}</strong></a>
 <a href="#/module/roadside" class="unified-feature-link"><b>${icon('car')}</b><strong>${ar?'الطوارئ':'Roadside help'}</strong></a>
 <a href="#/module/transfer" class="unified-feature-link"><b>${icon('doc')}</b><strong>${ar?'نقل البيانات':'Data transfer'}</strong></a>
 </div></section>
 <div class="home-fab-wrap"><button type="button" class="home-fab" id="homeFab" aria-expanded="false" aria-controls="fabActions" aria-label="${T('إضافة عملية','Add activity')}">+</button><div class="home-fab-actions" id="fabActions" role="group" aria-label="${T('إضافة سريعة','Quick add')}" hidden>
 <button type="button" data-fab="fuel"><b aria-hidden="true"><img src="assets/garaj-pro/icons/fuel.png" alt="" width="36" height="36"></b><span>${v.vehicleKind==='scooter_electric'?T('شحن','Charge'):T('وقود أو شحن','Fuel or charge')}</span></button>
 <button type="button" data-fab="maintenance"><b aria-hidden="true">${icon('wrench')}</b><span>${T('صيانة','Maintenance')}</span></button>
 <button type="button" data-fab="expense"><b aria-hidden="true">${icon('money')}</b><span>${T('مصروف','Expense')}</span></button>
 </div></div></div>`);
 const switchCar=async(step)=>{if(vs.length<2)return;let n=(idx+step+vs.length)%vs.length;await setActiveVehicle(vs[n].id);dashboard(vs[n])};
 document.getElementById('prevCar')?.addEventListener('click',()=>switchCar(-1));document.getElementById('nextCar')?.addEventListener('click',()=>switchCar(1));let sx=0,hero=document.getElementById('vehicleHero');hero.addEventListener('touchstart',e=>sx=e.changedTouches[0].clientX,{passive:true});hero.addEventListener('touchend',e=>{let dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>55)switchCar(dx>0?1:-1)},{passive:true});
 document.getElementById('allMaint').onclick=()=>maintenanceHub(v);document.getElementById('attentionCard').onclick=()=>maintenanceHub(v);document.getElementById('odoQuick').onclick=()=>routePath('#/odometer');
 const fab=document.getElementById('homeFab'),fabActions=document.getElementById('fabActions'),fabWrap=fab.parentElement,frame=fab.closest('.app-frame');
 // Keep the floating controls above the scrollable cards, not inside their scrolling/stacking context.
 if(frame)frame.append(fabWrap);
 const setFabOpen=(open,restoreFocus=false)=>{fabActions.hidden=!open;fabActions.classList.toggle('open',open);fab.classList.toggle('open',open);fab.setAttribute('aria-expanded',String(open));fab.setAttribute('aria-label',open?T('إغلاق الإضافة السريعة','Close quick add'):T('إضافة عملية','Add activity'));fab.textContent=open?'×':'+';if(restoreFocus)fab.focus({preventScroll:true})};
 fab.onclick=()=>setFabOpen(fabActions.hidden);
 fabWrap.addEventListener('keydown',e=>{if(e.key==='Escape'&&!fabActions.hidden){e.stopPropagation();setFabOpen(false,true)}});
 frame?.addEventListener('click',e=>{if(!fabActions.hidden&&!fabWrap.contains(e.target))setFabOpen(false)},true);
 fabActions.querySelectorAll('[data-fab]').forEach(button=>button.onclick=()=>{setFabOpen(false,true);let t=button.dataset.fab;t==='maintenance'?maintenanceChoice(v):openForm(t,v)});
}
async function manualOdo(v){let n=Number(document.getElementById('odo').value);if(!validReading(n,v,true))return toast(readingWarning());let tx=db.transaction(dataServices.odometerStores,'readwrite'),done=dataServices.complete(tx);recordOdo(tx,v,n,'manual',now());try{await done;toast(T('تم حفظ القراءة','Reading saved'));await render()}catch(error){toast(odometerSaveWarning(error))}}
async function actionSheet(){const v=await activeVehicle();wrap('إضافة عملية',`<div class="action-list premium-actions"><button data-act="fuel"><b>${TablohGarajProUI.semanticIcon('fuel')}</b><span>${T('تسجيل وقود أو شحن','Record fuel or charging')}<small>${T('بالمبلغ أو بالكمية مع تحديث العداد','By amount or quantity, with odometer')}</small></span></button><button data-act="maintenance"><b>◆</b><span>إضافة صيانة<small>صيانة تمت أو صيانة قادمة</small></span></button><button data-act="expense"><b>£</b><span>إضافة مصروف<small>مصروف يدوي غير الوقود والصيانة</small></span></button><button data-act="document"><b>D</b><span>مستند / رخصة / تأمين<small>تواريخ الانتهاء والتكلفة</small></span></button><button data-act="incident"><b>!</b><span>عطل / حادث<small>حفظ تفاصيل الحالة وتكلفة الإصلاح</small></span></button></div>`);document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>openForm(b.dataset.act,v))}
function openForm(t,v){if(t==='fuel'){history.pushState({fuelReturn:location.hash||'#/home'},'','#/refuel');return render()}const fn=({maintenance:maintenanceChoice,expense:expenseForm,document:documentForm,incident:incidentForm}[t]);if(fn)return fn(v)}
const FUEL_CNG='غاز طبيعي',FUEL_ELECTRIC='كهرباء';
const FUEL_TYPES=['بنزين 80','بنزين 92','بنزين 95','سولار',FUEL_CNG,FUEL_ELECTRIC];
function fuelName(type){
 const labels={'بنزين 80':'Petrol 80','بنزين 92':'Petrol 92','بنزين 95':'Petrol 95','سولار':'Diesel',[FUEL_CNG]:'Natural gas (CNG)',[FUEL_ELECTRIC]:'Electric charging'};
 return T(type===FUEL_ELECTRIC?"شحن كهربائي":type,labels[type]||type);
}
function fuelUnit(type){return type===FUEL_CNG?'m3':type===FUEL_ELECTRIC?'kWh':'L'}
function fuelUnitLabel(unit){return unit==='m3'?T('م³','m³'):unit==='kWh'?T('ك.و.س','kWh'):T('لتر','L')}
function fuelRateLabel(unit){return fuelUnitLabel(unit)+' / '+T('100 كم','100 km')}
function fuelQuantity(row){return Number(fuelUnit(row.fuelType)==='L'?(row.quantity??row.liters):(row.quantity??0))}
function fuelUnitPrice(row){return Number(fuelUnit(row.fuelType)==='L'?(row.pricePerUnit??row.pricePerLiter):(row.pricePerUnit??0))}
function fuelQuantities(rows){
 const totals=new Map();
 for(const row of rows){const q=fuelQuantity(row),unit=fuelUnit(row.fuelType);if(Number.isFinite(q)&&q>0)totals.set(unit,(totals.get(unit)||0)+q)}
 return totals;
}
function fuelQuantitiesText(totals){return [...totals].map(([unit,value])=>num(value)+' '+fuelUnitLabel(unit)).join(' · ')||'—'}
function energyPurchasesText(rows){
 const labels={petrol:T('بنزين','Petrol'),diesel:T('سولار','Diesel'),cng:T('غاز طبيعي','CNG'),electric:T('شحن','Charging')};
 return TablohCore.recordedEnergyPurchases(rows).map(x=>labels[x.family]+': '+num(x.quantity)+' '+fuelUnitLabel(x.unit)).join(' · ')||'—';
}
function preferredFuelType(v){
 if(v?.vehicleKind==='scooter_electric')return FUEL_ELECTRIC;
 const preferred=[v?.preferredFuel,v?.fuelType].find(type=>FUEL_TYPES.includes(type));if(preferred)return preferred;
 const previous=String(v?.fuelType||'');
 return previous.includes('95')?'بنزين 95':previous.includes('80')?'بنزين 80':previous.includes('سولار')?'سولار':'بنزين 92';
}
const APP_CORE_FUEL_TYPES=Object.freeze({petrol80:'بنزين 80',petrol92:'بنزين 92',petrol95:'بنزين 95',diesel:'سولار',cng:FUEL_CNG});
const FUEL_PRICE_META='appCoreFuelPriceMetaV1';
const FUEL_PRICES_CHANGED='tabloh-fuel-prices-change';
const validFuelPrice=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=99999;
function currentFuelPriceValues(row){
 const values=row?.value||{};
 return Object.fromEntries(FUEL_TYPES.map(type=>[type,validFuelPrice(Number(values[type]))?Number(values[type]):0]));
}
function mergeFuelPriceSettings(priceRow,metaRow,action,stamp){
 const values=currentFuelPriceValues(priceRow),prev=metaRow?.value||{},savedAt=Date.parse(priceRow?.updatedAt)||0;
 const localAt={};
 for(const type of FUEL_TYPES){
  // Timestamp existing user defaults on migration without treating missing values as edits.
  const fallback=!metaRow&&Object.hasOwn(priceRow?.value||{},type)&&values[type]>0?savedAt:0;
  localAt[type]=Number.isSafeInteger(prev.localAt?.[type])&&prev.localAt[type]>=0?prev.localAt[type]:fallback;
 }
 const validRevision=value=>Number.isSafeInteger(value)&&value>0;
 const meta={localAt,officialRevision:validRevision(prev.officialRevision)?prev.officialRevision:0,
  publishedAt:Number.isSafeInteger(prev.publishedAt)&&prev.publishedAt>0?prev.publishedAt:0,
  seenRevision:validRevision(prev.seenRevision)?prev.seenRevision:0};
 const result={values,meta,priceChanged:false,metaChanged:false,notice:null,official:false};
 if(action.type==='manual'){
  for(const [type,value] of Object.entries(action.changes||{})){
   if(!FUEL_TYPES.includes(type)||!validFuelPrice(value))continue;
   // A deliberate edit can occur while the official update is arriving.
   // If that official update is newer than this edit, leave its price intact.
   const edited=Number.isSafeInteger(action.editedAt)?action.editedAt:stamp;
   if(type!==FUEL_ELECTRIC&&edited<meta.publishedAt)continue;
   if(edited<localAt[type])continue;
   const changed=values[type]!==value;
   values[type]=value;localAt[type]=edited;result.priceChanged||=changed;result.metaChanged=true;
  }
 }else if(action.type==='official'){
  const snapshot=action.data;
  if(!snapshot||!validRevision(snapshot.revision)||snapshot.revision<=meta.officialRevision
   ||!Number.isSafeInteger(snapshot.publishedAt)||snapshot.publishedAt<=0||snapshot.publishedAt<meta.publishedAt
   ||snapshot.effectiveAt!==snapshot.publishedAt||!snapshot.prices
   ||Object.keys(snapshot.prices).length!==Object.keys(APP_CORE_FUEL_TYPES).length
   ||!Object.keys(APP_CORE_FUEL_TYPES).every(key=>validFuelPrice(snapshot.prices[key])&&snapshot.prices[key]>0))return result;
  for(const [key,type] of Object.entries(APP_CORE_FUEL_TYPES)){
   if(localAt[type]>0&&localAt[type]>=snapshot.publishedAt)continue;
   const value=snapshot.prices[key];
   result.priceChanged||=values[type]!==value;values[type]=value;
  }
  meta.officialRevision=snapshot.revision;meta.publishedAt=snapshot.publishedAt;
  result.metaChanged=true;result.official=true;
 }else if(action.type==='notice'&&meta.officialRevision>meta.seenRevision&&meta.publishedAt>0){
  meta.seenRevision=meta.officialRevision;result.metaChanged=true;
  result.notice={revision:meta.officialRevision,publishedAt:meta.publishedAt};
 }
 return result;
}
function queueFuelPriceSettings(tx,action){
 const st=tx.objectStore('settings'),price=st.get('fuelPrices'),meta=st.get(FUEL_PRICE_META);
 return new Promise((resolve,reject)=>{
  let pending=2;
  const apply=()=>{
   if(--pending)return;
   try{
    // Avoid claiming the once-only in-form notice if the customer has already navigated away.
    if(action.isActive&&!action.isActive()){resolve(null);return}
    const stamp=Date.now(),result=mergeFuelPriceSettings(price.result,meta.result,action,stamp),updatedAt=new Date(stamp).toISOString();
    if(result.priceChanged)st.put({id:'fuelPrices',value:result.values,updatedAt});
    if(result.metaChanged)st.put({id:FUEL_PRICE_META,value:result.meta,updatedAt});
    resolve(result);
   }catch(error){try{tx.abort()}catch{}reject(error)}
  };
  price.onsuccess=meta.onsuccess=apply;
  price.onerror=meta.onerror=event=>reject(event.target.error||Error('fuel-price-read'));
 });
}
async function updateFuelPriceSettings(action){
 const tx=db.transaction(['settings'],'readwrite');
 const done=dataServices.complete(tx);
 const [result]=await Promise.all([queueFuelPriceSettings(tx,action),done]);
 return result;
}
async function syncOfficialFuelPrices(){
 const fuel=window.TablohManagement?.get()?.fuel;
 if(!db||!fuel)return;
 const result=await updateFuelPriceSettings({type:'official',data:fuel});
 if(result.official)window.dispatchEvent(new CustomEvent(FUEL_PRICES_CHANGED,{detail:result.values}));
}
function mountOfficialFuelPrices(){
 const sync=()=>{void syncOfficialFuelPrices().catch(()=>{})};
 window.addEventListener('tabloh-management-change',sync);sync();
}
async function fuelPrices(){
 // Also reconcile a cached snapshot before loading the form.
 try{await syncOfficialFuelPrices()}catch{}
 return currentFuelPriceValues(await getSetting('fuelPrices'));
}
function watchFuelPriceForm(form,onUpdate){
 const apply=e=>onUpdate(e.detail);
 const observer=new MutationObserver(()=>{
  if(!form.isConnected){window.removeEventListener(FUEL_PRICES_CHANGED,apply);observer.disconnect()}
 });
 window.addEventListener(FUEL_PRICES_CHANGED,apply);
 observer.observe(app,{childList:true,subtree:true});
}
function fuelEntryAmounts(quantity,price,amount,mode){
 const value=mode==='amount'?amount/price:quantity;
 const total=mode==='amount'?amount:Math.round(value*price*100)/100;
 return{value,total};
}
async function saveFuel(e,v,mode,manualPriceAt=null){
 e.preventDefault();
 const f=new FormData(e.target),type=f.get('fuelType'),unit=fuelUnit(type),odo=+f.get('odo'),price=+f.get('price');
 if(!FUEL_TYPES.includes(type)||(v?.vehicleKind==='scooter_electric'&&type!==FUEL_ELECTRIC))throw Error('invalid fuel type');
 const {value,total}=fuelEntryAmounts(+f.get('liters'),price,+f.get('amount'),mode);
 if(!validReading(odo,v,false,true)||!Number.isFinite(price)||price<0||!Number.isFinite(total)||total<0||!Number.isFinite(value)||value<=0||(total===0&&!(unit==='kWh'&&mode!=='amount'&&price===0))){
  toast(T('راجع المبلغ والكمية والعداد','Check amount, quantity and odometer'));return;
 }
 const t=odometerEventTime(f.get('date')),id=uid(),tx=db.transaction(manualPriceAt===null?dataServices.odometerStores:[...dataServices.odometerStores,'settings'],'readwrite');
 const done=dataServices.complete(tx),priceWrite=manualPriceAt===null?null:queueFuelPriceSettings(tx,{type:'manual',changes:{[type]:price},editedAt:manualPriceAt});
 const fields=unit==='L'?{liters:value,pricePerLiter:price}:{quantity:value,quantityUnit:unit,pricePerUnit:price};
 tx.objectStore('fuelEntries').add({id,vehicleId:v.id,recordedAt:t,odometer:odo,fuelType:type,entryMode:mode==='amount'?'amount':unit==='L'?'liters':'quantity',...fields,total,isFull:unit!=='kWh'&&f.get('full')==='on',station:f.get('station'),notes:f.get('notes')});
 if(total>0)tx.objectStore('expenseEntries').add({id:uid(),vehicleId:v.id,recordedAt:t,category:'وقود',amount:total,odometer:odo,description:`${type} • ${value.toFixed(2)} ${unit==='m3'?'م³':unit==='kWh'?'kWh':'لتر'}`,source:'fuel',sourceRef:id,auto:true});
 recordOdo(tx,v,odo,'fuel',t);
 try{await Promise.all([done,priceWrite]);telemetryAdded('fuel');toast(type===FUEL_ELECTRIC?T('تم تسجيل الشحن','Charge saved'):T('تم تسجيل الوقود','Fuel saved'));leaveFuel()}
 catch(error){const message=odometerSaveWarning(error),alert=document.getElementById('rfError');toast(message);if(alert){alert.hidden=false;alert.textContent=message}}
}
function maintenanceChoice(v){maintenanceUnifiedForm(v)}
let sheetScrollY=0;
function bottomSheet(title,html){closeSheet(false);sheetScrollY=window.scrollY||document.documentElement.scrollTop||0;document.body.style.top=`-${sheetScrollY}px`;document.body.classList.add('sheet-open');let x=document.createElement('div');x.className='sheet-shade open';let previous=document.activeElement;sheetReturnFocus=previous;x.innerHTML=`<section class="bottom-sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div><div class="sheet-head"><h2>${title}</h2><button type="button" class="sheet-close" aria-label="${T('إغلاق','Close')}">×</button></div>${html}</section>`;x.querySelector('h2').id='sheetTitle';x.querySelector('[role=dialog]').setAttribute('aria-labelledby','sheetTitle');x.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSheet();previous?.focus()}if(e.key==='Tab'){let focusable=[...x.querySelectorAll('button,input,select,textarea,a[href]')].filter(a=>!a.disabled&&a.offsetParent!==null),first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}});document.body.appendChild(x);queueMicrotask(()=>x.querySelector('button').focus());x.onclick=e=>{if(e.target===x||e.target.closest('.sheet-close'))closeSheet()}}
function closeSheet(restore=true){document.querySelector('.sheet-shade')?.remove();sheetReturnFocus?.focus();sheetReturnFocus=null;let wasLocked=document.body.classList.contains('sheet-open');document.body.classList.remove('sheet-open');document.body.style.top='';if(restore&&wasLocked)window.scrollTo(0,sheetScrollY)}
function maintenancePlanForm(v){
 const dueDefault=Math.min(9999999,(Number(v.currentOdometer)||0)+10000), ar=currentLang==='ar';
 bottomSheet(T('صيانة قادمة','Upcoming maintenance'),`<form id="maintPlanForm" class="form sheet-form smart-form maint-plan-compact">
 <section class="maint-plan-group"><label for="maintPlanItem">${T('بند الصيانة','Maintenance item')}</label>
 <div class="maint-plan-search"><input name="item" id="maintPlanItem" type="search" maxlength="100" autocomplete="off" aria-controls="maintPlanResults" aria-expanded="false" placeholder="${T('ابحث أو اختار بند صيانة','Search or choose a maintenance item')}" required><button type="button" id="maintPlanSearchToggle" class="secondary" aria-controls="maintPlanResults" aria-expanded="false" aria-label="${T('عرض البنود','Show items')}">⌄</button></div>
 <div id="maintPlanResults" class="maint-plan-results" role="group" aria-label="${T('نتائج البحث','Search results')}" hidden></div></section>
 <section class="maint-plan-group"><h3 id="maintPlanDueLabel">${T('موعد الاستحقاق','Due point')}</h3><div class="segmented maint-plan-segments" role="group" aria-labelledby="maintPlanDueLabel">
 <button type="button" data-due="km" class="active" aria-pressed="true">${T('بالعداد','Odometer')}</button><button type="button" data-due="date" aria-pressed="false">${T('بالتاريخ','Date')}</button><button type="button" data-due="both" aria-pressed="false">${T('أيهما أسبق','Whichever first')}</button></div>
 <div class="maint-plan-fields"><label id="dueKm">${T('العداد المستحق (كم)','Due odometer (km)')}<input name="dueOdo" type="number" inputmode="numeric" min="1" max="9999999" step="1" value="${dueDefault}" required></label>
 <label id="dueDate" hidden>${T('التاريخ','Date')}<input name="dueDate" type="date" disabled></label></div>
 <p id="maintPlanFirst" class="maint-plan-hint" hidden>${T('تستحق الصيانة عند أول شرط يتحقق.','Maintenance is due when the first condition is met.')}</p></section>
 <details class="maint-plan-notes"><summary><b>${T('ملاحظات','Notes')}</b><span>${T('اختياري','Optional')}</span></summary><label><textarea name="notes" rows="2" aria-label="${T('ملاحظات','Notes')}"></textarea></label></details>
 <button class="primary maint-plan-save">${T('إضافة للخطة','Add to plan')}</button></form>`);
 const form=document.getElementById('maintPlanForm'),query=form.elements.namedItem('item'),result=form.querySelector('#maintPlanResults'),toggle=form.querySelector('#maintPlanSearchToggle');
 form.closest('.bottom-sheet')?.classList.add('maint-plan-sheet');
 let mode='km';
 function setMode(next){mode=next;for(const button of form.querySelectorAll('[data-due]')){const active=button.dataset.due===mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))}
  for(const [id,name,visible] of [['dueKm','dueOdo',mode!=='date'],['dueDate','dueDate',mode!=='km']]){
   form.querySelector('#'+id).hidden=!visible;const input=form.elements.namedItem(name);input.disabled=!visible;input.required=visible;
  }
  form.querySelector('.maint-plan-fields').classList.toggle('both',mode==='both');form.querySelector('#maintPlanFirst').hidden=mode!=='both';
 }
 function choose(label){query.value=label;query.setCustomValidity('');setOpen(false);toggle.focus({preventScroll:true})}
 function setOpen(open){
  result.hidden=!open;for(const element of [query,toggle])element.setAttribute('aria-expanded',String(open));if(!open)return;
  const value=query.value.trim(),items=maintenanceCatalogRows(ar,value),fragment=document.createDocumentFragment();
  for(const x of items){const b=document.createElement('button');b.type='button';b.className='maint-plan-option';b.textContent=x.label;b.onclick=()=>choose(x.label);fragment.append(b)}
  if(!items.length){const hint=document.createElement('span');hint.textContent=T('مفيش بنود مطابقة','No matching items');fragment.append(hint);
   if(maintenanceSearchKey(value)){const b=document.createElement('button');b.type='button';b.className='maint-plan-option custom';b.textContent=T('استخدم: ','Use: ')+value;b.onclick=()=>choose(value);fragment.append(b)}
  }
  result.replaceChildren(fragment);result.scrollTop=0;
 }
 for(const button of form.querySelectorAll('[data-due]'))button.onclick=()=>setMode(button.dataset.due);
 query.addEventListener('focus',()=>setOpen(true));query.addEventListener('input',()=>{query.setCustomValidity('');setOpen(true)});
 toggle.onclick=()=>setOpen(result.hidden);
 query.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();if(result.hidden)setOpen(true);result.querySelector('button')?.focus()}if(e.key==='Enter'&&!result.hidden){e.preventDefault();result.querySelector('button:only-of-type')?.click();setOpen(false)}});
 result.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)&&e.target.matches('button')){e.preventDefault();const target=e.key==='ArrowUp'?e.target.previousElementSibling:e.target.nextElementSibling;if(target?.matches('button'))target.focus()}});
 form.addEventListener('keydown',e=>{if(e.key==='Escape'&&!result.hidden){e.preventDefault();e.stopPropagation();setOpen(false);toggle.focus({preventScroll:true})}});
 form.addEventListener('click',e=>{if(!e.target.closest('.maint-plan-group:first-child'))setOpen(false)});
 setMode('km');
 form.onsubmit=e=>{if(!query.value.trim()){e.preventDefault();query.setCustomValidity(T('اختر أو اكتب بند صيانة','Choose or enter a maintenance item'));query.reportValidity();return}guardSubmit(e,()=>saveMaintenancePlan(e,v,mode))};
}
async function saveMaintenancePlan(e,v,mode){e.preventDefault();let f=new FormData(e.target),o=+f.get('dueOdo')||null,d=f.get('dueDate')||null;if((mode==='km'&&!o)||(mode==='date'&&!d)||(mode==='both'&&(!o||!d)))return toast(T('حدد موعد الصيانة','Set the maintenance due point'));await put('maintenanceEntries',{id:uid(),vehicleId:v.id,recordedAt:now(),type:canonicalMaintenanceName(maintenanceInputValue(String(f.get('item')||'').trim())),maintenanceKind:'periodic',status:'planned',dueMode:mode,nextDueOdometer:mode!=='date'?o:null,nextDueDate:mode!=='km'?d:null,notes:f.get('notes'),total:0});telemetryAdded('maintenance');closeSheet();toast(T('تمت إضافة الصيانة للخطة','Maintenance added to the plan'));maintenanceHub(v)}
// Smart schedules are optional per-vehicle settings, not additional maintenance records.
async function smartMaintenanceConfig(v){return (await getSetting('smartMaintenance:'+v.id))?.value||{enabled:false,overrides:{}}}
async function saveSmartMaintenanceConfig(v,value){return saveSetting('smartMaintenance:'+v.id,value)}
async function smartMaintenancePlans(v,rows){return TablohSmart.buildPlans(v,await smartMaintenanceConfig(v),rows,localDay())}
function maintState(v,m){if(m.smartKey&&m.needsCalibration)return 'upcoming';let km=m.nextDueOdometer?m.nextDueOdometer-Number(v.currentOdometer||0):null,days=m.nextDueDate?Math.ceil((new Date(m.nextDueDate)-new Date())/864e5):null,over=(km!==null&&km<0)||(days!==null&&days<0),soon=(km!==null&&km>=0&&km<=1000)||(days!==null&&days>=0&&days<=30);return over?'overdue':soon?'soon':'upcoming'}
function maintIcon(item){return TablohGarajProUI.img(TablohGarajProUI.maintenanceAsset(item))}
async function maintenanceHub(v,refreshSource=null){v=v||await activeVehicle();let ar=currentLang==='ar',allm=await list('maintenanceEntries',v.id),plans=[],completed=allm.filter(m=>m.status==='completed').sort((a,b)=>String(b.recordedAt).localeCompare(String(a.recordedAt)));for(let m of allm){if(m.status==='planned')plans.push(m);else if(m.status==='completed'&&(m.nextDueOdometer||m.nextDueDate))plans.push({...m,id:'next-'+m.id,originId:m.id,status:'generated'})}let smartConfig=await smartMaintenanceConfig(v),egyptSourceStatus=await TablohEgyptBridge.status(v,currentLang).catch(()=>null);plans.push(...TablohSmart.buildPlans(v,smartConfig,allm,localDay()));let counts={soon:0,overdue:0,upcoming:0};plans.forEach(m=>{let st=maintState(v,m);counts[st]=(counts[st]||0)+1});let total=plans.length+completed.length;let completedRows=completed.map(m=>`<article class="maint-completed-row"><span class="maint-item-icon">${maintIcon(m.type)}</span><div><strong data-user-text>${esc(maintenanceRecordName(m,ar))}</strong><small>${date(m.recordedAt)} • ${num(m.odometer||0)} ${ar?'كم':'km'}</small>${m.workDescription?`<small data-user-text>${esc(m.workDescription)}</small>`:''}</div><b>✓ ${ar?'تمت':'Completed'}</b></article>`).join('');const vehicles=await all('vehicles');if(refreshSource&&!refreshSource.isConnected)return;shell(`${appHeader()}<section class="workshop-heading"><h1>${T('ورشة الصيانات','Maintenance workshop')}</h1></section>
<label class="workshop-vehicle">${T('المركبة','Vehicle')}<select id="workshopVehicle">${vehicles.map(row=>`<option value="${esc(row.id)}" ${row.id===v.id?'selected':''}>${esc([row.make,row.model,row.year].filter(Boolean).join(' '))}</option>`).join('')}</select></label><button id="addMaint" class="maint-add-inline" aria-label="${ar?'إضافة صيانة':'Add maintenance'}">＋ ${ar?'إضافة صيانة':'Add maintenance'}</button>${TablohSmartUI.panel(smartConfig,plans.filter(m=>m.smartKey).length,ar,v,plans.filter(m=>m.smartKey&&m.needsCalibration).length,egyptSourceStatus)}<div class="maint-tabs-new"><button data-filter="all" class="active"><b>${total}</b><span>${ar?'الكل':'All'}</span></button><button data-filter="overdue"><b>${counts.overdue||0}</b><span>${ar?'متأخرة':'Overdue'}</span></button><button data-filter="soon"><b>${(counts.soon||0)+(counts.upcoming||0)}</b><span>${ar?'قادمة':'Upcoming'}</span></button><button data-filter="completed"><b>${completed.length}</b><span>${ar?'تمت':'Completed'}</span></button></div><section id="maintUpcomingSection" class="maint-section-new"><header><h2>${ar?'جدول الصيانات':'Maintenance Schedule'}</h2><small>${plans.length} ${ar?'بنود':'items'}</small></header><div id="maintCards" class="maint-list-new">${plans.map(m=>maintenanceCard(v,m)).join('')||TablohGarajProUI.empty('emptyservices',ar,'لا توجد صيانات قادمة','No upcoming maintenance')}</div></section><section id="maintCompletedSection" class="maint-section-new completed-section"><header><h2>${ar?'الصيانات التي تمت':'Completed Maintenance'}</h2><small>${completed.length} ${ar?'عمليات':'records'}</small></header><div class="maint-completed-list">${completedRows||TablohGarajProUI.empty('emptyservices',ar,'لم يتم تسجيل صيانة بعد','No maintenance recorded yet')}</div></section>`,'maintenance');const selector=document.getElementById('workshopVehicle');
selector.onchange=async()=>{selector.disabled=true;try{await setActiveVehicle(selector.value);if(selector.isConnected)await maintenanceHub(null,selector)}catch{selector.value=v.id;selector.disabled=false;toast(T('تعذر تغيير المركبة أثناء اتصال أو رحلة نشطة','Could not switch vehicles during an active connection or trip'))}};
document.querySelectorAll('[data-edit-due]').forEach(button=>button.onclick=()=>editMaintenanceDue(v,plans.find(row=>row.id===button.dataset.editDue)));
document.getElementById('addMaint').onclick=()=>maintenanceChoice(v);const filters=document.querySelectorAll('.maint-tabs-new [data-filter]'),cards=document.querySelectorAll('#maintCards .maint-card');
const noMatches=document.createElement('p');noMatches.textContent=T('لا توجد بنود بهذه الحالة','No items with this status');noMatches.hidden=true;document.getElementById('maintCards').append(noMatches);
for(const button of filters){
 button.setAttribute('aria-pressed',String(button.classList.contains('active')));
 button.onclick=()=>{
  const filter=button.dataset.filter;
  for(const item of filters){item.classList.toggle('active',item===button);item.setAttribute('aria-pressed',String(item===button))}
  document.getElementById('maintUpcomingSection').classList.toggle('hidden',filter==='completed');
  document.getElementById('maintCompletedSection').classList.toggle('hidden',filter!=='all'&&filter!=='completed');
  let visible=0;
  for(const card of cards){
   const show=filter==='all'||card.dataset.state===filter||(filter==='soon'&&card.dataset.state==='upcoming');
   card.classList.toggle('hidden',!show);if(show)visible++;
  }
  noMatches.hidden=!cards.length||visible>0||filter==='completed';
 };
}
document.querySelectorAll('[data-complete]').forEach(b=>b.onclick=()=>{let m=plans.find(x=>x.id===b.dataset.complete);maintenanceDoneForm(v,m)});const smartRefreshOrigin=document.getElementById('smartToggle');TablohSmartUI.bind({vehicle:v,config:()=>smartMaintenanceConfig(v),saveConfig:value=>saveSmartMaintenanceConfig(v,value),refresh:()=>maintenanceHub(v,smartRefreshOrigin),showSheet:bottomSheet,closeSheet,toast,listRecords:()=>list('maintenanceEntries',v.id),lang:currentLang,today:localDay()}).catch(()=>toast(T('تعذر فتح إعدادات الصيانة الذكية','Could not open smart maintenance settings')))}
const MAINTENANCE_CATALOG=`
زيت المحرك|Engine oil|زيت الموتور
فلتر الزيت|Oil filter|فلتر زيت
فلتر الهواء|Air filter|فلتر هواء
فلتر التكييف|Cabin air filter|فلتر المقصورة,فلتر مكيف
البوجيهات|Spark plugs|بواجي,شمعات إشعال,بوجيه
تيل الفرامل|Brake pads|فحمات,تيل,لقم الفرامل
زيت الفرامل|Brake fluid|سائل الفرامل,زيت الباكم
سائل التبريد|Coolant|مياه الردياتير,ماء مبرد,مياه خضراء
زيت الفتيس|Transmission fluid|زيت القير,زيت ناقل الحركة,ATF
البطارية|Battery|بطارية 12 فولت,اكومولاتير
الإطارات|Tires|كاوتش,عجل
السيور|Belts|سير
إشارة جانبية|Side marker light
إكصدام أمامي|Front bumper|صدام أمامي
إكصدام خلفي|Rear bumper|صدام خلفي
إطار احتياطي|Spare tire|استبن
أذرع المساحات|Wiper arms
أطراف البطارية|Battery terminals|أقطاب
أقماع صمامات المحرك|Valve stem seals|جلد الصبابات
أقراص الفرامل الأمامية|Front brake discs|طنابير أمامي,ديسكات أمامي
أقراص الفرامل الخلفية|Rear brake discs|طنابير خلفي,ديسكات خلفي
أنبوب العادم|Exhaust pipe|ماسورة الشكمان
أنبوب سحب الهواء|Air intake hose
بكرة الكرنك|Crankshaft pulley|طنبورة الكرنك
بكرة وسيطة|Idler pulley
بلوف الإطارات|Tire valves|بلف كاوتش
بلي العجل|Wheel bearing|رولمان بلي,محمل العجلة
بلي الدبرياج|Clutch release bearing
بوابة الهواء|Throttle body|ثروتل,بوابة البنزين
بوق السيارة|Horn|كلاكس
بيت الثرموستات|Thermostat housing
بيت فلتر الزيت|Oil filter housing
تابلوه العدادات|Instrument cluster|لوحة العدادات
تانك الوقود|Fuel tank|خزان البنزين
ترموستات|Thermostat|بلف الحرارة,ثرموستات
ترموستات التكييف|A/C thermostat
ترس التوقيت|Timing sprocket|ترس الكاتينة
تيل فرامل خلفي|Rear brake pads|فحمات خلفية
جلدة عمود الكوبلن|CV boot|كوتشة الكوبلن
جلدة غطاء البلوف|Valve cover gasket|جوان غطاء التاكيهات
جلب المقصات|Control arm bushings|جلبة مقص
جامع العادم|Exhaust manifold|مانيفولد عادم,فرن الشكمان
جوان رأس المحرك|Head gasket|جوان وش السلندر
جوان حوض الزيت|Oil pan gasket|جوان الكارتير
جوان مجمع السحب|Intake manifold gasket
حامل العجلة|Wheel hub|صرة العجلة,هَب
حامل المحرك|Engine mount|قاعدة موتور
حامل ناقل الحركة|Transmission mount|قاعدة فتيس
حساس الأكسجين|Oxygen sensor|حساس شكمان,لامبدا
حساس الطرق|Knock sensor|حساس تسقيف
حساس دوران العجلة|Wheel speed sensor|حساس ABS
حساس ضغط الإطارات|Tire pressure sensor|TPMS
حساس ضغط الزيت|Oil pressure sensor
حساس ضغط الوقود|Fuel pressure sensor
حساس ضغط مجمع السحب|Manifold pressure sensor|MAP
حساس تدفق الهواء|Mass airflow sensor|MAF
حساس حرارة المحرك|Coolant temperature sensor|حساس مياه
حساس حرارة هواء السحب|Intake air temperature sensor|IAT
حساس موضع الكامة|Camshaft position sensor|حساس كامة
حساس موضع الكرنك|Crankshaft position sensor|حساس كرنك
حساس منسوب الوقود|Fuel level sender|عوامة البنزين
حساس وضع بوابة الهواء|Throttle position sensor|TPS
حساس ركن|Parking sensor
حساس دواسة الوقود|Accelerator pedal position sensor
حوض الزيت|Oil pan|كارتير
خرطوم التكييف|A/C hose
خرطوم الردياتير|Radiator hose|خرطوم المبرد
خرطوم الفرامل|Brake hose
خرطوم الوقود|Fuel hose
خزان التبريد|Coolant expansion tank|قربة المياه
خزان المساحات|Washer reservoir|قربة المساحات
خزان زيت الفرامل|Brake fluid reservoir
دفاية المقصورة|Heater core|سربنتينة السخان
دعامات غطاء المحرك|Hood struts|مساعد كبوت
دعامات الشنطة|Tailgate struts|مساعد شنطة
دواسة الفرامل|Brake pedal
ردياتير|Radiator|مبرد المحرك
رشاشات الوقود|Fuel injectors|انجكتور,بخاخات
ريلاي|Relay|كتاوت,مرحل
زجاج أمامي|Windshield|إزاز أمامي
زجاج باب|Door glass
زيت الباور|Power steering fluid|زيت الدركسيون
زيت الدفرنس|Differential oil|زيت الكرونة
زيت ناقل CVT|CVT fluid
سائل المساحات|Washer fluid
سائل تبريد بطارية الجر|Traction battery coolant
ساعد تعليق أمامي|Front shock absorber|مساعد أمامي
ساعد تعليق خلفي|Rear shock absorber|مساعد خلفي
سخان زجاج خلفي|Rear window defroster
سير الدينامو|Alternator belt
سير التكييف|A/C drive belt
سير الكاتينة|Timing belt|سير التايمن,حزام التوقيت
سير المجموعة|Serpentine belt|سير ملحقات,سير خارجي
سلسلة الكاتينة|Timing chain|جنزير الكاتينة,سلسلة التوقيت
سماعة|Speaker
سويتش الإشعال|Ignition switch|كونتاكت
سويتش دواسة الفرامل|Brake light switch
سويتش رجوع|Reverse light switch
شبكة أمامية|Front grille|شبكة الردياتير
شداد سلسلة الكاتينة|Timing chain tensioner
شمعة تسخين ديزل|Diesel glow plug|بوجيه تسخين
صبابات المحرك|Engine valves|صمامات المحرك
صرة دركسيون|Steering column hub
صمام تهوية المحرك|PCV valve|بلف تبخير الزيت
صمام تدوير العادم|EGR valve
صمام تنفيس خزان الوقود|EVAP purge valve|بلف أبخرة البنزين
صمام تمدد التكييف|A/C expansion valve
صمام تحكم ضغط الوقود|Fuel pressure regulator|منظم ضغط البنزين
ضفيرة المحرك|Engine wiring harness|جديلة أسلاك المحرك
ضفيرة باب|Door wiring harness
طرمبة الباور|Power steering pump|طلمبة دركسيون
طرمبة الزيت|Oil pump|طلمبة زيت,مضخة الزيت
طرمبة الفرامل الرئيسية|Brake master cylinder|ماستر الفرامل
طرمبة المساحات|Washer pump
طرمبة المياه|Water pump|طلمبة مياه,مضخة المياه
طرمبة الوقود|Fuel pump|طلمبة بنزين,مضخة وقود
طرمبة وقود عالية الضغط|High-pressure fuel pump|طلمبة ضغط عالي
طرمبة دبرياج علوية|Clutch master cylinder
طرمبة دبرياج سفلية|Clutch slave cylinder
طقم شنابر|Piston rings|حلقات المكبس
طقم دبرياج|Clutch kit|ديسك واسطوانة,قابض
عامود الدركسيون|Steering column|عمود التوجيه
عمود الكامة|Camshaft
عمود الكرنك|Crankshaft
عمود إدارة|Driveshaft|عمود كردان
عمود اتزان|Sway bar|عمود توازن
علبة الدركسيون|Steering rack|اسكترا,علبة التوجيه
علبة السرعات|Transmission assembly|فتيس,جيربوكس
علبة الشكمان|Muffler|كاتم صوت
علبة فحم الوقود|EVAP charcoal canister|كانستر
علبة فيوزات|Fuse box
علبة دفرنس|Differential assembly|كرونة
غطاء الردياتير|Radiator cap
غطاء تانك الوقود|Fuel cap|غطاء البنزين
غطاء فتحة الزيت|Oil filler cap
غطاء قربة التبريد|Coolant reservoir cap
فانوس أمامي|Headlamp|كشاف أمامي
فانوس خلفي|Tail lamp|كشاف خلفي
فانوس ضباب|Fog lamp|كشاف شبورة
فرامل يد|Parking brake assembly|هاند بريك
فلتر الوقود|Fuel filter|فلتر البنزين,فلتر السولار
فلتر الفتيس|Transmission filter|فلتر الجير,فلتر القير
فلتر هواء بطارية الجر|Hybrid battery air filter
فلتر جسيمات الديزل|Diesel particulate filter|DPF
فيوز|Fuse|مصهر
قاعدة مساعد|Strut mount|بطاحة
قربة هواء تعليق|Air suspension spring|بالونة تعليق
قفل باب|Door latch|كالون
قفل غطاء المحرك|Hood latch|كالون الكبوت
قفل شنطة|Trunk latch
كبالن|CV axles|كوبلن,عكس
كرتيرة ناقل الحركة|Transmission pan
كشاف لوحة الأرقام|License plate light
كمبروسر التكييف|A/C compressor|كومبريسور,ضاغط
كويل إشعال|Ignition coil|موبينة,ملف إشعال
كاليبر الفرامل|Brake caliper|كالبر,ملاقط الفرامل
كابل البطارية|Battery cable
كابل البوجيهات|Ignition wires|أسلاك إشعال
كابل فرامل اليد|Parking brake cable
كابل فتح الكبوت|Hood release cable
كاربيراتير|Carburetor|كربراتير
لوحة تحكم التكييف|Climate control panel
مبرد زيت المحرك|Engine oil cooler
مبرد زيت الفتيس|Transmission oil cooler
مبخر التكييف|A/C evaporator|سربنتينة داخلية
محول حفاز|Catalytic converter|علبة البيئة,كتلايزر
محول عزم|Torque converter|تورك كونفرتر
مخمد اهتزاز|Vibration damper
مراية جانبية|Side mirror|مرآة جانبية
مروحة الردياتير|Radiator fan
مروحة التكييف الداخلية|Blower motor|مروحة المقصورة
مسمار عجل|Wheel stud
مساحات الزجاج|Wiper blades|ريش المساحات,مساحة
مساعد شنطة كهربائي|Power liftgate actuator
مفتاح زجاج|Power window switch
مقص تعليق|Control arm|مقص العفشة
مكبس محرك|Engine piston|بستم
مكثف التكييف|A/C condenser|سربنتينة أمامية
مقبض باب|Door handle|أكرة الباب
موتور الزجاج|Window motor|مكنة زجاج,مكنة إزاز
موتور المساحات|Wiper motor
موتور بادئ الحركة|Starter motor|مارش,سلف
مولد الكهرباء|Alternator|دينامو
مجمع سحب الهواء|Intake manifold|مانيفولد سحب
مفصل كرة|Ball joint|بيضة مقص
مفصل توجيه|Steering knuckle|شمعدان
مفصل طرف الدركسيون|Outer tie rod end|بيضة دركسيون
وصلة عمود الاتزان|Sway bar link|تيش ميزان
وصلة دركسيون داخلية|Inner tie rod|تيش دركسيون
وصلة مرنة للعادم|Exhaust flex pipe
وحدة التحكم بالمحرك|Engine control module|ECU,كمبيوتر موتور
وحدة تحكم ناقل الحركة|Transmission control module|TCM
وحدة الفرامل المانعة للانغلاق|ABS module|وحدة ABS
وحدة الوسائد الهوائية|Airbag module|SRS
وحدة شحن داخلية|Onboard charger|OBC
وحدة تحويل التيار|DC-DC converter
بطارية الجر|Traction battery|بطارية هايبرد,بطارية كهربائية
مدخل شحن المركبة|EV charge port|سوكت الشحن
عاكس محرك الجر|Traction inverter|انفرتر
محرك الجر|Traction motor|موتور كهربائي
ناقل حركة الدراجة|Motorcycle drive assembly
سلسلة الدفع للدراجة|Motorcycle drive chain|جنزير الموتوسيكل
ترس أمامي للدراجة|Motorcycle front sprocket
ترس خلفي للدراجة|Motorcycle rear sprocket
سير سكوتر|Scooter CVT belt
بكرات السكوتر|Scooter variator rollers|رولات سكوتر
قابض سكوتر|Scooter centrifugal clutch
شوكة الدراجة الأمامية|Motorcycle front fork
زيت الشوكة الأمامية|Fork oil
فلتر هواء السكوتر|Scooter air filter
حامل الدراجة الجانبي|Motorcycle side stand
فحص ضغط الإطارات|Tire pressure check
زيت المحرك وفلتر الزيت|Engine oil and oil filter
ترصيص العجل|Wheel balancing
ضبط زوايا العجل|Wheel alignment
تدوير الإطارات|Tire rotation
شداد سير المجموعة|Accessory belt tensioner|شداد سير,شداد دينامو
بكرة محرك التوقيت المتغير|Camshaft phaser|VVT
قنطرة أمامية|Front subframe|سبفريم,حاملة المحرك
`.trim().split('\n').map(line=>line.split('|'));
const MAINTENANCE_LABELS=new Map(MAINTENANCE_CATALOG.map(([ar,en])=>[ar,en]));
function maintenanceSearchKey(value){return String(value||'').normalize('NFD').replace(/[\p{M}\u0640]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function maintenanceCatalogRows(ar=currentLang==='ar',query=''){
 const tokens=maintenanceSearchKey(query).split(' ').filter(Boolean),collator=new Intl.Collator(ar?'ar':'en',{sensitivity:'base'});
 return MAINTENANCE_CATALOG.filter(row=>{const searchable=maintenanceSearchKey(row.join(' '));return tokens.every(token=>searchable.includes(token))}).map(([key,en])=>({key,label:ar?key:en})).sort((a,b)=>collator.compare(a.label,b.label));
}
function canonicalMaintenanceName(input){
 const norm=maintenanceSearchKey(input);if(!norm)return String(input||'').trim();
 return MAINTENANCE_CATALOG.find(([ar,en,aliases=''])=>[ar,en,...aliases.split(',')].some(x=>maintenanceSearchKey(x)===norm))?.[0]||String(input).trim();
}

function maintDisplayName(x,ar){if(ar)return x||'صيانة';let map={'زيت المحرك':'Engine Oil','زيت المحرك وفلتر الزيت':'Engine Oil & Oil Filter','فلتر الزيت':'Oil Filter','فحص ضغط الإطارات':'Tire Pressure Check','تيل فرامل خلفي':'Rear Brake Pads','تيل الفرامل':'Brake Pads','فلتر الهواء':'Air Filter','فلتر التكييف':'Cabin Air Filter','البوجيهات':'Spark Plugs','زيت الفرامل':'Brake Fluid','زيت الفتيس':'Transmission Fluid','الإطارات':'Tires','سائل التبريد':'Coolant','البطارية':'Battery','السيور':'Belts'};return map[x]||MAINTENANCE_LABELS.get(x)||UI_EN[x]||x||'Maintenance'}

const maintenanceStandardNames=()=>[...MAINTENANCE_LABELS.keys()];
function maintenanceRecordName(row,ar=currentLang==='ar'){if(row.smartKey){let rule=TablohSmart.ruleFor(row.smartKey);if(rule)return ar?rule.ar:rule.en}return row.maintenanceKind==='repair'||!maintenanceStandardNames().includes(row.type)?row.type:maintDisplayName(row.type,ar)}
function maintenanceInputValue(value){return currentLang==='ar'?value:maintenanceStandardNames().find(x=>maintDisplayName(x,false)===value||MAINT_EN[MAINT_ITEMS.indexOf(x)]===value)||canonicalMaintenanceName(value)}

function editMaintenanceDue(v,plan){
 if(!plan)return;
 bottomSheet(T('تعديل موعد الصيانة','Edit service due point'),`<form id="editServiceDue" class="form sheet-form">
  <strong data-user-text>${esc(maintenanceRecordName(plan))}</strong>
  <label>${T('قراءة العداد المستحقة (كم)','Due odometer (km)')}<input type="number" min="1" max="9999999" step="1" name="km" value="${esc(plan.nextDueOdometer||'')}"></label>
  <label>${T('التاريخ المستحق','Due date')}<input type="date" name="day" value="${esc(plan.nextDueDate||'')}"></label>
  <button class="primary" type="submit">${T('حفظ الموعد','Save due point')}</button></form>`);
 const form=document.getElementById('editServiceDue');
 form.onsubmit=e=>guardSubmit(e,async()=>{
  const km=form.elements.km.valueAsNumber||null,day=form.elements.day.value||null;
  if((!day&&!km)||(day&&!TablohCore.validDate(day)))return toast(T('حدد موعد الصيانة','Set the maintenance due point'));
  const tx=db.transaction('maintenanceEntries','readwrite'),dest=tx.objectStore('maintenanceEntries');
  const row=await req(dest.get(plan.originId||plan.id));
  if(row?.vehicleId!==v.id||row.status!==(plan.originId?'completed':'planned')||row.nextDueOdometer!==plan.nextDueOdometer||row.nextDueDate!==plan.nextDueDate)
   return toast(T('اتغيّر البند. افتح الجدول مرة تانية.','This item changed. Reopen the schedule.'));
  dest.put({...row,nextDueOdometer:km,nextDueDate:day,...(row.status==='planned'?{dueMode:km&&day?'both':km?'km':'date'}:{})});
  await dataServices.complete(tx);closeSheet();await maintenanceHub(v);
 });
}
function maintenanceCard(v,m){let st=maintState(v,m),labels={overdue:'متأخرة',soon:'قريبا',upcoming:'قادمة'},km=m.nextDueOdometer?m.nextDueOdometer-v.currentOdometer:null,days=m.nextDueDate?Math.ceil((new Date(m.nextDueDate)-new Date())/864e5):null,dueText='',delta='';if(st==='overdue'){if(km!==null&&km<0){dueText=`${num(m.nextDueOdometer)} ${T('كم','km')}`;delta=T(`متأخرة ${num(-km)} كم`,`${num(-km)} km overdue`)}else if(days!==null&&days<0){dueText=date(m.nextDueDate);delta=T(`متأخرة ${-days} يوم`,`${-days} days overdue`)}}else if(km!==null&&(days===null||km<=1000)){dueText=`${num(m.nextDueOdometer)} ${T('كم','km')}`;delta=km===0?T('حان موعدها','Due now'):T(`متبقي ${num(km)} كم`,`${num(km)} km remaining`)}else if(days!==null){dueText=date(m.nextDueDate);delta=days===0?T('حان موعدها اليوم','Due today'):T(`بعد ${days} يوم`,`in ${days} days`)}if(m.smartKey&&m.needsCalibration){dueText=T('تحتاج إدخال آخر صيانة أو موعد مؤكد','Needs actual service history or confirmed due point');delta='';}let action=T('تنفيذ الآن','Do now');return `<article class="maint-card maint-row-new ${st} ${m.smartKey?'is-smart':''}" data-state="${st}"><span class="maint-item-icon">${maintIcon(m.type)}</span><div class="maint-row-copy"><div><h3 data-user-text>${esc(maintenanceRecordName(m,currentLang==='ar'))}</h3><span class="status-pill">${T(labels[st],{overdue:'Overdue',soon:'Soon',upcoming:'Upcoming'}[st])}</span></div><p>${dueText}${delta?' • '+delta:''}${Number(m.estimatedTotal)>0? ' • '+T('تقديري: ','Estimate: ')+money(m.estimatedTotal):''}${m.smartKey?` · <small class="smart-provenance ${m.sourceKind==='manufacturer'?'is-verified':''}">${m.sourceKind==='manufacturer'?T('دليل المصنع','Manual source'):m.sourceKind==='reference'?T('مرجع وكيل – راجع الكتيّب','Dealer ref — verify'):m.sourceKind==='manual'?T('مخصص يدويًا','Customized'):T('تقديري','Estimated')}</small>`:''}</p></div>${m.smartKey?TablohSmartUI.cardEditButton(m,currentLang==='ar'):`<button type="button" class="smart-edit" data-edit-due="${esc(m.id)}">${T('تعديل','Edit')}</button>`}<button class="maint-inline-action" data-complete="${esc(m.id)}">${action}</button></article>`}
async function saveExpense(e,v,picker=null,existing=null){e.preventDefault();let f=new FormData(e.target),a=Number(f.get('amount'));if(!Number.isFinite(a)||a<=0)return toast(T('راجع المبلغ','Check amount'));if(f.get('category')==='أخرى'&&!String(f.get('otherName')||'').trim())return toast(T('اكتب اسم المصروف','Enter expense name'));if(picker&&!picker.ready())return toast(T('انتظر تجهيز المرفقات','Wait for attachments'));let day=f.get('date')||localDay();if(!TablohCore.validDate(day))return toast(T('راجع التاريخ','Check date'));let t=existing&&localDay(new Date(existing.recordedAt))===day?existing.recordedAt:new Date(day+'T12:00:00').toISOString();let row={...existing,id:existing?existing.id:uid(),vehicleId:v.id,recordedAt:t,category:f.get('category')==='أخرى'?String(f.get('otherName')).trim():f.get('category'),categoryType:f.get('category'),amount:a,description:f.get('description'),notes:f.get('notes'),source:'manual',auto:false,recurring:f.get('recurring')==='on',repeatEvery:f.get('repeatEvery')||null,nextDueDate:f.get('nextDueDate')||null,remindDays:Number(f.get('remindDays'))||30,attachments:picker?picker.values():[]};try{if(existing)await dataServices.expense(row,existing);else await put('expenseEntries',row)}catch(error){if(error.message==='inconsistent-odometer')return toast(odometerSaveWarning(error));throw error}if(!existing)telemetryAdded('expense');closeSheet();toast(T('تم حفظ المصروف','Expense saved'));await render()}
function docDays(value){return alertDays(value)}

function docStatus(d,ar=currentLang==='ar'){let n=docDays(d);if(n===null)return{key:'none',label:ar?'بدون تاريخ انتهاء':'No expiry'};if(n<0)return{key:'expired',label:ar?`منتهي منذ ${-n} يوم`:`Expired ${-n}d ago`};if(n===0)return{key:'expired',label:ar?'ينتهي اليوم':'Expires today'};if(n<=30)return{key:'soon',label:ar?`متبقي ${n} يوم`:`${n} days left`};return{key:'ok',label:ar?`متبقي ${n} يوم`:`${n} days left`}}

function docIcon(type){return type==='رخصة السيارة'?'▣':type==='تأمين'?'◆':type==='فحص / شهادة'?'◉':'▤'}

function detailRow(k,v){return `<article><small>${esc(k)}</small><strong>${esc(v==null||v===''?'—':v)}</strong></article>`}

function documentForm(v,doc=null,renew=false){if(doc?.driverProfileId||(renew&&doc?.type==='رخصة قيادة')){toast(T('رخص القيادة تدار من ملفات السائقين','Manage driving licences in driver profiles'));return routePath('#/settings/drivers')}let ar=currentLang==='ar',edit=!!doc&&!renew,title=renew?(ar?'تجديد المستند':'Renew document'):edit?(ar?'تعديل المستند':'Edit document'):(ar?'إضافة مستند':'Add document'),base=doc||{},kind=base.type||'رخصة السيارة';bottomSheet(title,`<form id="documentForm" class="form sheet-form document-form"><label>${ar?'النوع':'Type'}<select name="type"><option ${kind==='رخصة السيارة'?'selected':''}>رخصة السيارة</option><option ${kind==='تأمين'?'selected':''}>تأمين</option><option ${kind==='فحص / شهادة'?'selected':''}>فحص / شهادة</option>${edit&&kind==='رخصة قيادة'?`<option value="رخصة قيادة" selected>${ar?'رخصة قيادة':'Driving licence'}</option>`:''}<option value="ضمان" ${kind==='ضمان'?'selected':''}>${ar?'ضمان':'Warranty'}</option><option ${kind==='مستند آخر'?'selected':''}>مستند آخر</option></select></label><a class="secondary" href="#/settings/drivers">${ar?'رخص القيادة وملفات السائقين':'Driving licences & driver profiles'}</a><label>${ar?'رقم المستند':'Document number'}<input name="number" value="${esc(base.number||'')}"></label><div class="two"><label>${ar?'تاريخ الإصدار':'Issue date'}<input name="issue" type="date" value="${renew?'':esc(base.issueDate||'')}"></label><label>${ar?'تاريخ الانتهاء':'Expiry date'}<input name="expiry" type="date" value="${renew?'':esc(base.expiryDate||'')}"></label></div><label>${ar?'التكلفة':'Cost'}<input name="cost" type="number" min="0" step=".01" value="${renew?0:(+base.cost||0)}"></label><label>${ar?'ملاحظات':'Notes'}<textarea name="notes">${esc(renew?'':base.notes||'')}</textarea></label>${TablohGarajProUI.docFields(base,ar)}<div id="docAttachments"></div><button class="primary">${renew?(ar?'حفظ التجديد':'Save renewal'):edit?(ar?'حفظ التعديلات':'Save changes'):(ar?'حفظ المستند':'Save document')}</button></form>`);let picker=attachmentPicker(document.getElementById('docAttachments'),edit?(base.attachments||[]):[]),f=document.getElementById('documentForm');f.onsubmit=e=>guardSubmit(e,async()=>{e.preventDefault();if(!picker.ready())return toast(ar?'انتظر تجهيز المرفقات':'Wait for attachments');let fd=new FormData(f);if(fd.get('type')==='رخصة قيادة'&&(!edit||base.type!=='رخصة قيادة'))return routePath('#/settings/drivers');if(fd.get('issue')&&fd.get('expiry')&&fd.get('expiry')<fd.get('issue'))return toast(T('الانتهاء يجب ألا يسبق الإصدار','Expiry must not precede issue'));let leadDays;try{leadDays=TablohGarajPro.parseDays(fd.get('reminderLeadDays'))}catch{return toast(T('أدخل أيامًا صحيحة من 0 إلى 365','Enter whole days from 0 to 365'))}if(renew&&base.expiryDate&&(!fd.get('expiry')||fd.get('expiry')<=base.expiryDate))return toast(T('التجديد يجب أن يمد تاريخ الانتهاء','Renewal must extend expiry'));let t=now(),row={...(edit?base:{}),reminderEnabled:fd.get('reminderEnabled')==='on',reminderLeadDays:leadDays,id:edit?base.id:uid(),vehicleId:v.id,recordedAt:edit?(base.recordedAt||t):t,type:fd.get('type'),number:fd.get('number'),issueDate:fd.get('issue'),expiryDate:fd.get('expiry'),cost:+fd.get('cost')||0,notes:fd.get('notes'),attachments:picker.values(),status:'current',renewalGroupId:base.renewalGroupId||base.id||uid(),createdAt:edit?(base.createdAt||t):t,updatedAt:t};try{await saveDocumentAtomic(row,renew?base.id:null,edit?base:null)}catch(error){if(error.message==='inconsistent-odometer')return toast(odometerSaveWarning(error));throw error}if(!edit)telemetryAdded('document');void syncNativeReminders(v).catch(()=>{});closeSheet();toast(renew?(ar?'تم تسجيل التجديد':'Renewal saved'):edit?(ar?'تم تحديث المستند':'Document updated'):(ar?'تم حفظ المستند':'Document saved'));routePath('#/cars/'+encodeURIComponent(v.id)+'?tab=docs')})}
function incidentForm(v){wrap('عطل / حادث',`<form id="f" class="form"><label>العداد<input name="odo" type="number" value="${v.currentOdometer}"></label><label>النوع<select name="type"><option>عطل</option><option>حادث</option></select></label><label>الوصف<textarea name="description" required></textarea></label><label>تكلفة الإصلاح<input name="cost" type="number" value="0"></label><label>مكان الإصلاح<input name="place"></label><button class="primary">حفظ</button></form>`);document.getElementById('f').onsubmit=e=>guardSubmit(e,()=>saveIncident(e,v))}
async function saveIncident(e,v){e.preventDefault();let f=new FormData(e.target),o=Number(f.get('odo')),cost=Number(f.get('cost')||0);if(!validReading(o,v)||!Number.isFinite(cost)||cost<0)return toast(readingWarning());let t=now(),tx=db.transaction(dataServices.odometerStores,'readwrite'),done=dataServices.complete(tx);tx.objectStore('incidents').add({id:uid(),vehicleId:v.id,recordedAt:t,odometer:o,type:f.get('type'),description:f.get('description'),cost,place:f.get('place')});recordOdo(tx,v,o,'incident',t);try{await done}catch(error){return toast(odometerSaveWarning(error))}closeSheet();toast(T('تم تسجيل الحالة','Incident saved'));await render()}
async function showLog(){let ar=currentLang==='ar',v=await activeVehicle();if(!v)return render();let sets=await Promise.all(['fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','odometerReadings'].map(n=>list(n,v.id))),[f,m,e,d,i,o]=sets,items=[...f.map(x=>[x.recordedAt,'وقود',`${fuelName(x.fuelType)} • ${num(fuelQuantity(x))} ${fuelUnitLabel(fuelUnit(x.fuelType))}`,x.total]),...m.map(x=>[x.recordedAt,'صيانة',maintenanceRecordName(x,ar),x.total]),...e.filter(x=>!x.auto).map(x=>[x.recordedAt,'مصروف',x.categoryType==='أخرى'?x.category:T(x.category,UI_EN[x.category]||x.category),x.amount]),...d.map(x=>[x.recordedAt,'مستند',x.type,x.cost]),...i.map(x=>[x.recordedAt,x.type,x.description,x.cost]),...o.filter(x=>['manual','vehicle_create'].includes(x.source)).map(x=>[x.recordedAt,'عداد',`${num(x.reading)} ${T('كم','km')}`,null])].sort((a,b)=>b[0].localeCompare(a[0]));shell(`${appHeader('السجل')}<section class="timeline">${items.map(x=>`<article class="logitem"><div><strong>${esc(x[1])}</strong><small data-user-text>${esc(x[2])}<br>${date(x[0])}</small></div>${x[3]!=null?`<b>${money(x[3])}</b>`:''}</article>`).join('')||'<div class="panel">لا توجد عمليات.</div>'}</section>`,'log')}
async function showReports(){let v=await activeVehicle();if(!v)return render();let s=await data(v),x=financialMetrics(s),fuelCost=x.fuel,maintCost=x.maintenance,total=x.total,odos=await list('odometerReadings',v.id),min=odos.length?Math.min(...odos.map(x=>x.reading)):v.currentOdometer,km=Math.max(0,v.currentOdometer-min);shell(`${appHeader('التقارير')}<section class="report-grid"><article class="card"><span>إجمالي المسجل</span><strong class="metric">${money(total)}</strong></article><article class="card"><span>تكلفة / كم</span><strong class="metric">${km?money(total/km):'—'}</strong></article><article class="card"><span>وقود</span><strong>${money(fuelCost)}</strong></article><article class="card"><span>صيانة</span><strong>${money(maintCost)}</strong></article><article class="card"><span>استهلاك</span><strong>${s.consumption?num(s.consumption)+' '+T('كم','km')+'/'+fuelUnitLabel(s.fuelMetrics.unit):'بيانات غير كافية'}</strong></article><article class="card"><span>مصروف الشهر</span><strong>${money(s.monthly)}</strong></article></section><section class="panel"><h3>عربيتي كلفتني كام؟</h3><p>إجمالي المصروفات المسجلة منذ بدء استخدام التطبيق: <strong>${money(total)}</strong></p><p class="mini">لا يشمل انخفاض قيمة السيارة أو أي مصروف لم يتم تسجيله.</p></section>`,'reports')}
function vehicleKindCopy(v){
 const type=v?.vehicleKind||'car';
 const map={car:{name:'السيارة',your:'سيارتك',current:'السيارة الحالية',previous:'سيارة سابقة',en:'car'},
 motorcycle:{name:'الموتوسيكل',your:'موتوسيكلك',current:'الموتوسيكل الحالي',previous:'موتوسيكل سابق',en:'motorcycle'},
 scooter_petrol:{name:'السكوتر',your:'سكوترك',current:'السكوتر الحالي',previous:'سكوتر سابق',en:'scooter'},
 scooter_electric:{name:'السكوتر',your:'سكوترك',current:'السكوتر الحالي',previous:'سكوتر سابق',en:'scooter'}};
 return map[type]||map.car;
}
function vehicleStatusCopy(v){const k=vehicleKindCopy(v);return currentLang==='ar'?(v?.status==='active'?k.current:k.previous):(v?.status==='active'?'Current ':'Previous ')+k.en}
function vehicleGoodCopy(v){const k=vehicleKindCopy(v);return currentLang==='ar'?'حالة '+k.your+' جيدة':'Your '+k.en+' is in good condition'}
let garageDoorMotion=null;
function mountGarageDoor(direction){
 const frame=app.querySelector('.app-frame'),area=frame?.querySelector(':scope > .app-scroll');
 if(!area||document.visibilityState==='hidden'||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return null;
 garageDoorMotion?.finish();
 const door=document.createElement('div');door.className='garage-shutter';door.setAttribute('aria-hidden','true');door.inert=true;
 door.innerHTML=`<div class="garage-shutter-mark"><span class="garage-shutter-icon">${garageVehicleMark()}</span><img class="garage-shutter-logo" src="assets/studio/header-logo.webp" alt="" width="720" height="240" draggable="false"></div><i></i>`;
 const clip=document.createElement('div');clip.className='garage-shutter-clip';clip.dataset.direction=direction;clip.setAttribute('aria-hidden','true');clip.inert=true;
 const tools=area.querySelector('.tabloh-garage-head'),areaTop=area.getBoundingClientRect().top;
 const visibleTop=Math.max(0,Math.ceil((tools?.getBoundingClientRect().bottom??areaTop)-areaTop));
 if(visibleTop>=area.clientHeight)return null;
 clip.style.insetBlockStart=(area.scrollTop+visibleTop)+'px';
 clip.style.insetBlockEnd='auto';clip.style.blockSize=(area.clientHeight-visibleTop)+'px';
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 let done=false,resolve,timer;
 const promise=new Promise(r=>{resolve=r});
 const finish=()=>{
  if(done)return;
  done=true;clearTimeout(timer);clip.remove();
  area.classList.remove('garage-reveal-active');
  document.removeEventListener('visibilitychange',onVisibility);
  reduced?.removeEventListener?.('change',onMotion);
  if(garageDoorMotion?.finish===finish)garageDoorMotion=null;
  resolve();
 };
 const onVisibility=()=>{if(document.visibilityState==='hidden')finish()};
 const onMotion=e=>{if(e.matches)finish()};
 door.addEventListener('animationend',finish,{once:true});door.addEventListener('animationcancel',finish,{once:true});
 document.addEventListener('visibilitychange',onVisibility);reduced?.addEventListener?.('change',onMotion);
 clip.append(door);area.classList.add('garage-reveal-active');area.append(clip);
 garageDoorMotion={direction,promise,finish};
 timer=setTimeout(finish,direction==='close'?430:1210);
 return garageDoorMotion;
}
function openGarageDoor(){mountGarageDoor('open')}
function closeGarageDoor(){
 if(garageDoorMotion?.direction==='close')return garageDoorMotion.promise;
 return mountGarageDoor('close')?.promise;
}
function cancelGarageDoorClose(){if(garageDoorMotion?.direction==='close')garageDoorMotion.finish()}
async function showCars(){
 const requested=location.hash;
 const vs=(await all('vehicles')).sort((a,b)=>Number(b.status==='active')-Number(a.status==='active')),ar=currentLang==='ar';
 if(location.hash!==requested)return;
 const entering=!app.querySelector('nav [data-nav="cars"].active');
 shell(`${appHeader()}<div class="tabloh-garage-room"><header class="tabloh-garage-banner"><span class="tabloh-parking-symbol" aria-hidden="true">${garageVehicleMark()}</span><h1>${T('الجراچ','The Garage')}</h1></header>
 <div class="module-action pg7-garage-tools tabloh-garage-head"><div class="tabloh-garage-actions"><a class="secondary" href="#/tools">${TablohGarajProUI.semanticIcon('directory')} ${T('أدوات المركبة','Vehicle tools')}</a><button id="addCar" class="circle-add" aria-label="${T('إضافة مركبة','Add vehicle')}">＋</button></div></div>
 <section class="vehicle-list pg7-garage" aria-label="${T('مركبات الجراچ','Garage vehicles')}">${vs.length?'':TablohGarajProUI.empty('emptygarage',ar,'لا توجد مركبات بعد','No vehicles yet')}
 ${vs.map((v,i)=>{const id=esc(v.id),current=v.status==='active',media=vehiclePhoto(v,'list-photo'),photoAction=media.startsWith('<div class="vehicle-photo default-car ');return `<article class="vehicle-card gj-garage-card pg7-vehicle tabloh-garage-bay ${current?'current':''}">
 <div class="tabloh-bay-scene"><span class="tabloh-bay-number" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>
 <div class="vehicle-card-media tabloh-bay-media">${media}${photoAction?`<button type="button" class="tabloh-garage-photo" data-garage-photo="${id}">＋ ${T('إضافة صورة','Add photo')}</button>`:''}</div>
 <div class="vehicle-info tabloh-bay-info"><div class="vehicle-name-row">${TablohGarajUI.brandLogoHtml(v)||TablohBrand.html(v.make)}<h3 dir="auto" data-user-text>${esc(v.make)} ${esc(v.model)}</h3></div>
 <p><bdi>${esc(v.year||'—')}</bdi> · <bdi dir="auto">${num(v.currentOdometer)} ${T('كم','km')}</bdi></p><span class="pg7-vehicle-state">${current?T('المركبة الحالية','Current vehicle'):T('غير نشطة','Inactive vehicle')}</span></div></div>
 <div class="vehicle-card-actions tabloh-garage-row"><button type="button" data-view="${id}" class="pg7-view">${T('عرض','View')}</button><button type="button" data-edit="${id}" class="edit-car">${T('تعديل','Edit')}</button></div>
 ${current?'':`<button type="button" data-activate="${id}" class="pg7-activate tabloh-garage-set-current">${T('تعيين كحالية','Set as current')}</button>`}</article>`}).join('')}</section></div>`,'cars');
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>routePath('#/cars/'+encodeURIComponent(b.dataset.view)));
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editVehicle(b.dataset.edit));
 document.querySelectorAll('[data-garage-photo]').forEach(b=>b.onclick=()=>editVehicle(b.dataset.garagePhoto));
 document.querySelectorAll('[data-activate]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await setActiveVehicle(b.dataset.activate);await showCars()}catch{b.disabled=false;toast(T('تعذر اختيار المركبة','Could not select vehicle'))}});
 document.getElementById('addCar').onclick=addAnotherCar;
 if(entering)openGarageDoor();
}
async function editVehicle(id){let v=await req(store('vehicles').get(id));if(!v)return;vehicleSheet(v)}
function addAnotherCar(){vehicleSheet(null)}
function prepareGarageWizard(form){
 const ar=currentLang==='ar',title=[T('نوع المركبة','Vehicle type'),T('اختيار الماركة','Choose make'),T('الموديل والسنة','Model & year'),T('العداد والصورة والمظهر','Odometer, photo & appearance'),T('مراجعة وتفاصيل اختيارية','Review & optional details')];
 const steps=title.map((name,i)=>{const el=document.createElement('section');el.className='vehicle-wizard-step';el.dataset.wizardStep=String(i);const h=document.createElement('h2');h.textContent=name;el.append(h);return el});
 const directField=n=>{let e=form.querySelector('[name="'+n+'"]');if(!e)return null;while(e.parentElement!==form&&e.parentElement)e=e.parentElement;return e.parentElement===form?e:null};
 const move=(i,n)=>{const e=directField(n);if(e)steps[i].append(e)};
 steps[0].append(form.querySelector('.moto-vehicle-picker'));
 move(1,'make');for(const n of ['model','trim','year','generation'])move(2,n);
 for(const n of ['odometer','preferredFuel','color'])move(3,n);
 const media=form.querySelector('.vehicle-profile');if(media)steps[3].append(media);
 for(const n of ['market','engineCode'])move(4,n);
 for(const d of [...form.querySelectorAll(':scope > .vehicle-optional-section')])steps[4].append(d);
 for(const h of form.querySelectorAll(':scope > h3.form-section'))h.remove();
 const submit=form.querySelector('button.sticky-submit');submit.type='submit';submit.classList.remove('sticky-submit');submit.classList.add('vehicle-create-submit');
 const progress=document.createElement('div');progress.className='vehicle-wizard-progress pg6-progress';progress.setAttribute('role','status');
 const nav=document.createElement('div');nav.className='vehicle-wizard-actions';
 const back=document.createElement('button'),next=document.createElement('button');back.type=next.type='button';back.className='secondary';next.className='primary';back.textContent=T('السابق','Back');next.textContent=T('التالي','Next');nav.append(back,next,submit);
 const summary=document.createElement('p');summary.className='pg6-review';steps[4].prepend(summary);
 form.prepend(progress,...steps);form.append(nav);form.classList.add('pg6-garage-wizard');
 let current=0;
 const show=i=>{current=Math.max(0,Math.min(4,i));steps.forEach((e,j)=>{e.hidden=j!==current;e.classList.toggle('active',j===current)});progress.textContent=T('المرحلة ','Step ')+(current+1)+' / 5 · '+title[current];back.hidden=current===0;next.hidden=current===4;submit.hidden=current!==4;const f=new FormData(form);summary.textContent=[f.get('make'),f.get('model'),f.get('year'),f.get('odometer')?f.get('odometer')+' '+T('كم','km'):''].filter(Boolean).join(' · ');form.closest('.bottom-sheet')?.scrollTo(0,0)};
 const validate=()=>{for(const e of steps[current].querySelectorAll('input,select,textarea'))if(!e.disabled&&!e.closest('.moto-vehicle-picker')&&!e.checkValidity()){e.reportValidity();e.focus();return false}return true};
 back.onclick=()=>show(current-1);next.onclick=()=>{if(validate())show(current+1)};
 form.addEventListener('submit',e=>{if(current!==4){e.preventDefault();e.stopImmediatePropagation();if(validate())show(current+1)}},true);
 form.addEventListener('invalid',e=>{const step=e.target.closest('[data-wizard-step]');if(step&&+step.dataset.wizardStep!==current)show(+step.dataset.wizardStep);const details=e.target.closest('details');if(details)details.open=true},true);
 show(0);
 return {steps,show};
}
function vehicleSheet(v){let edit=!!v,ar=currentLang==='ar';bottomSheet(edit?(ar?'تعديل بيانات المركبة':'Edit vehicle'):(ar?'إضافة مركبة':'Add vehicle'),`<form id="vehicleSheetForm" class="form sheet-form vehicle-full-form">${TablohMotorcycleUI.pickerHtml(v,currentLang)}<div class="vehicle-profile"><label class="vehicle-photo-picker small-picker" id="vehiclePhotoBox"><img src="${safeMedia(v?.photoData)||(v?.vehicleKind&&v.vehicleKind!=='car'?'assets/motorcycle-placeholder.svg':'assets/car-sedan-generic.jpg')}" alt="${v?.vehicleKind&&v.vehicleKind!=='car'?(ar?'دراجة':'Motorcycle'):(ar?'سيارة':'Car')}"><b>${v?.vehicleKind&&v.vehicleKind!=='car'?(ar?'اختيار / تغيير صورة الدراجة':'Choose / change motorcycle photo'):(ar?'اختيار / تغيير صورة السيارة':'Choose / change car photo')}</b><input id="vehiclePhotoInput" type="file" accept="image/*"></label></div><h3 class="form-section">${ar?'البيانات الأساسية':'Basic information'}</h3><label>${ar?'الماركة':'Make'}<input name="make" value="${esc(v?.make||'')}" required></label><label>${ar?'الموديل':'Model'}<input name="model" value="${esc(v?.model||'')}" required></label><div class="two"><label>${ar?'الفئة':'Trim'}<input name="trim" value="${esc(v?.trim||'')}"></label><label>${ar?'سنة الموديل':'Model year'}<input name="year" type="number" value="${v?.year||new Date().getFullYear()}" required></label></div><label>${ar?'الجيل / كود الموديل (اختياري)':'Generation / model code (optional)'}<input name="generation" value="${esc(v?.generation||'')}" placeholder="${ar?'مثال: CN7':'e.g. CN7'}"></label><div class="two"><label>${ar?'سوق السيارة':'Vehicle market'}<select name="market"><option value="" ${!v?.market?'selected':''}>${ar?'غير محدد':'Unknown'}</option><option value="EG" ${v?.market==='EG'?'selected':''}>${ar?'مصر':'Egypt'}</option><option value="other" ${v?.market==='other'?'selected':''}>${ar?'سوق آخر':'Other market'}</option></select></label><label>${ar?'كود المحرك (اختياري)':'Engine code (optional)'}<input name="engineCode" value="${esc(v?.engineCode||'')}" placeholder="1.6 / G2.5 GDi"></label></div><div class="two"><label>${ar?'اللون':'Color'}<input name="color" value="${esc(v?.color||'')}"></label><label>${ar?'الوقود المفضل':'Preferred fuel'}<select name="preferredFuel">${FUEL_TYPES.map(x=>`<option value="${x}" ${x===preferredFuelType(v)?'selected':''}>${fuelName(x)}</option>`).join('')}</select></label></div><details class="vehicle-optional-section" ${edit?'open':''}><summary>${ar?'البيانات الفنية (اختياري)':'Technical details (optional)'}</summary><div class="vehicle-optional-content"><h3 class="form-section">${ar?'البيانات الفنية':'Technical details'}</h3><label>${ar?'رقم اللوحة':'Plate number'}<input name="plateNumber" value="${esc(v?.plateNumber||'')}"></label><label>VIN / ${ar?'رقم الشاسيه':'Chassis number'}<input name="vin" value="${esc(v?.vin||'')}"></label><div class="two"><label>${ar?'رقم المحرك':'Engine number'}<input name="engineNumber" value="${esc(v?.engineNumber||'')}"></label><label>${ar?'سعة المحرك':'Engine capacity'}<input name="engineCapacity" value="${esc(v?.engineCapacity||'')}"></label></div><label>${ar?'ناقل الحركة':'Transmission'}<select name="transmission"><option value="">—</option><option ${v?.transmission==='أوتوماتيك'?'selected':''}>أوتوماتيك</option><option ${v?.transmission==='يدوي'?'selected':''}>يدوي</option></select></label></div></details><details class="vehicle-optional-section" ${edit?'open':''}><summary>${ar?'الشراء والملكية (اختياري)':'Purchase & ownership (optional)'}</summary><div class="vehicle-optional-content"><h3 class="form-section">${ar?'الشراء والملكية':'Purchase & ownership'}</h3><div class="two"><label>${ar?'تاريخ الشراء':'Purchase date'}<input name="purchaseDate" type="date" value="${esc(v?.purchaseDate||'')}"></label><label>${ar?'حالة الشراء':'Purchase condition'}<select name="purchaseCondition"><option value="">—</option><option value="new" ${v?.purchaseCondition==='new'?'selected':''}>${ar?'جديدة':'New'}</option><option value="used" ${v?.purchaseCondition==='used'?'selected':''}>${ar?'مستعملة':'Used'}</option></select></label></div><div class="two"><label>${ar?'عداد الشراء':'Purchase odometer'}<input name="purchaseOdometer" type="number" min="0" value="${v?.purchaseOdometer??''}"></label><label>${ar?'سعر الشراء':'Purchase price'}<input name="purchasePrice" type="number" min="0" value="${v?.purchasePrice??''}"></label></div><label>${ar?'ملاحظات الملكية':'Ownership notes'}<textarea name="ownershipNotes">${esc(v?.ownershipNotes||'')}</textarea></label></div></details><h3 class="form-section">${ar?'العداد الحالي':'Current odometer'}</h3><label>${ar?'قراءة العداد':'Odometer reading'}<input name="odometer" type="number" min="0" value="${v?.currentOdometer??''}" required><small>${ar?'أي تغيير سيُحفظ كسجل قراءة جديد':'Any change is saved as a new odometer entry'}</small></label><button class="primary sticky-submit">${edit?(ar?'حفظ التعديلات':'Save changes'):(ar?'إضافة المركبة':'Add vehicle')}</button>${edit?`<button type="button" id="deleteVehicle" class="danger-button">${ar?'حذف المركبة':'Delete vehicle'}</button>`:''}</form>`);let photo=v?.photoData||null,form=document.getElementById('vehicleSheetForm');TablohSmart.bindCatalog(form,currentLang);TablohEgyptBridge.bindForm(form,currentLang,v?.egyptResearchId||'');if(!edit){const wizard=prepareGarageWizard(form);for(const item of form.querySelectorAll('.egypt-bridge-open,.egypt-bridge-status'))wizard.steps[2].append(item)}TablohGarajUI.bind(form,v,currentLang);document.getElementById('vehiclePhotoInput').onchange=async e=>{try{photo=await fileToImage(e.target.files[0]);document.querySelector('#vehiclePhotoBox img').src=photo}catch{toast(ar?'تعذر قراءة الصورة':'Could not read image')}};form.onsubmit=e=>guardSubmit(e,async()=>{e.preventDefault();let f=new FormData(form),n=+f.get('odometer');if(!Number.isSafeInteger(n)||n<0||n>9999999||(edit&&n<Number(v.currentOdometer)))return toast(readingWarning());let fields=['make','model','trim','generation','market','engineCode','egyptResearchId','vehicleKind','motorcycleCatalogId','garajShape','garajColor','color','plateNumber','vin','engineNumber','engineCapacity','transmission','purchaseDate','purchaseCondition','ownershipNotes','preferredFuel'];if(edit){let old=+v.currentOdometer||0;fields.forEach(k=>v[k]=f.get(k)||'');v.motorcycleEngineCc=window.TablohMotorcycles?.byId(v.motorcycleCatalogId)?.engine_cc??null;v.motorPowerW=window.TablohMotorcycles?.byId(v.motorcycleCatalogId)?.motor_power_w??null;v.year=+f.get('year');v.purchaseOdometer=+f.get('purchaseOdometer')||0;v.purchasePrice=+f.get('purchasePrice')||0;v.photoData=photo;v.updatedAt=now();if(n!==old){let t=now(),tx=db.transaction(dataServices.odometerStores,'readwrite');recordOdo(tx,v,n,'manual',t,v);try{await dataServices.complete(tx);v.currentOdometer=n}catch(error){return toast(odometerSaveWarning(error))}}else await put('vehicles',v);toast(ar?'تم تحديث بيانات المركبة':'Vehicle updated')}else{let x=await addVehicle({make:f.get('make'),model:f.get('model'),vehicleKind:f.get('vehicleKind'),motorcycleCatalogId:f.get('motorcycleCatalogId'),trim:f.get('trim'),year:f.get('year'),odometer:n,preferredFuel:f.get('preferredFuel'),photoData:photo,garajShape:f.get('garajShape'),garajColor:f.get('garajColor')});fields.forEach(k=>x[k]=f.get(k)||'');x.color=f.get('color')||'';x.plateNumber=f.get('plateNumber')||'';x.vin=f.get('vin')||'';x.engineNumber=f.get('engineNumber')||'';x.engineCapacity=f.get('engineCapacity')||'';x.transmission=f.get('transmission')||'';x.purchaseDate=f.get('purchaseDate')||'';x.purchaseCondition=f.get('purchaseCondition')||'';x.purchaseOdometer=+f.get('purchaseOdometer')||0;x.purchasePrice=+f.get('purchasePrice')||0;x.ownershipNotes=f.get('ownershipNotes')||'';x.motorcycleEngineCc=window.TablohMotorcycles?.byId(x.motorcycleCatalogId)?.engine_cc??null;x.motorPowerW=window.TablohMotorcycles?.byId(x.motorcycleCatalogId)?.motor_power_w??null;await put('vehicles',x);v=x;toast(ar?'تمت إضافة المركبة':'Vehicle added')}closeSheet();routePath('#/cars/'+v.id)});document.getElementById('deleteVehicle')?.addEventListener('click',async()=>{if(!confirm(ar?'سيتم حذف المركبة وكل البيانات المرتبطة بها. متابعة؟':'Delete this vehicle and all linked data?'))return;let left;try{left=await deleteVehicleAtomic(v.id)}catch{return toast(T('تعذر الحذف؛ لم تتغير البيانات','Delete failed; no data changed'))}closeSheet();left.length?routePath('#/cars'):render()})}
async function vehicleProfile(id){let v=await req(store('vehicles').get(id));if(!v)return routePath('#/cars');let ar=currentLang==='ar',s=await data(v),odos=await list('odometerReadings',v.id),attachments=s.maint.flatMap(x=>(x.attachments?.length?x.attachments:x.receiptData?[{name:x.type,type:'image/jpeg',data:x.receiptData}]:[]));let issues=dataHealth(v,s,odos),cost=ownershipStats(v,s,odos),egyptGuide=await TablohEgyptBridge.status(v,currentLang).catch(()=>null);shell(`${appHeader(v.vehicleKind&&v.vehicleKind!=='car'?(ar?'ملف الدراجة':'Motorcycle profile'):(ar?'ملف السيارة':'Vehicle profile'))}<section class="vehicle-profile-page">${vehiclePhoto(v,'profile-hero')}<div class="profile-title"><div><small>${v.status==='active'?(v.vehicleKind&&v.vehicleKind!=='car'?(ar?'الدراجة الحالية':'Current motorcycle'):(ar?'السيارة الحالية':'Current car')):''}</small><h2>${TablohBrand.html(v.make)} ${esc(v.make)} ${esc(v.model)}</h2><p>${esc(v.trim||'')} ${esc(v.generation||'')} ${v.year||''}</p>${v.vehicleKind&&v.vehicleKind!=='car'?'':`<small class="egypt-car-evidence">${esc(egyptGuide?.label||T('دليل مصر غير متاح الآن؛ جدول المصنع غير معتمد','Egypt directory unavailable; manufacturer schedule not approved'))}</small>`}</div><a href="#/tools" class="secondary">${T('أدوات المركبة والتشخيص','Vehicle tools & diagnostics')}</a>${v.vehicleKind&&v.vehicleKind!=='car'?'':`<a href="#/module/egypt-market" class="secondary" style="display:inline-block;padding:8px 12px;text-decoration:none;border-radius:12px">${ar?'دليل سيارات مصر':'Egypt car guide'}</a>`}<button id="editProfile" class="secondary">${ar?'تعديل البيانات':'Edit'}</button></div><div class="profile-tabs"><button data-vtab="overview" class="active">${ar?'نظرة عامة':'Overview'}</button><button data-vtab="data">${ar?'البيانات':'Data'}</button><button data-vtab="docs">${ar?'المستندات':'Documents'}</button><button data-vtab="stats">${ar?'الإحصائيات':'Stats'}</button></div><section id="profileBody"></section></section>`,'cars');let body=document.getElementById('profileBody');const draw=tab=>{tab=['overview','data','docs','stats'].includes(tab)?tab:'overview';body.replaceChildren();document.querySelectorAll('.profile-tabs [data-vtab]').forEach(b=>{b.classList.toggle('active',b.dataset.vtab===tab);b.setAttribute('aria-selected',b.dataset.vtab===tab?'true':'false')});if(tab==='overview')body.innerHTML=renderProfileOverview(v,s,cost,issues,ar);else if(tab==='data')body.innerHTML=renderProfileData(v,ar);else if(tab==='docs'){let current=s.docs.filter(isCurrentDocument),previous=s.docs.filter(x=>!isCurrentDocument(x)).sort((a,b)=>String(b.renewedAt||b.recordedAt).localeCompare(String(a.renewedAt||a.recordedAt)));body.innerHTML=renderProfileDocuments(v,s,current,previous,ar);body.querySelectorAll('[data-doc-delete]').forEach(b=>b.onclick=()=>deleteDocument(v,b.dataset.docDelete));let allAtt=[...s.docs,...s.maint].flatMap(x=>x.attachments||[]);body.querySelectorAll('[data-doc-attachment]').forEach(b=>b.onclick=()=>attachPreview(allAtt[+b.dataset.docAttachment]));body.querySelectorAll('[data-doc-edit]').forEach(b=>b.onclick=()=>documentForm(v,s.docs.find(x=>x.id===b.dataset.docEdit),false));body.querySelectorAll('[data-doc-renew]').forEach(b=>b.onclick=()=>documentForm(v,s.docs.find(x=>x.id===b.dataset.docRenew),true));body.querySelectorAll('[data-doc-view]').forEach(b=>b.onclick=()=>{let x=s.docs.find(d=>d.id===b.dataset.docView);viewDocument(x);return;let st=docStatus(x.expiryDate,ar);bottomSheet(ar?'تفاصيل المستند':'Document details',`<div class="doc-detail"><h3>${esc(x.type)}</h3><p><b>${ar?'الحالة':'Status'}:</b> ${esc(st.label)}</p><p><b>${ar?'رقم المستند':'Document no.'}:</b> ${esc(x.number||'—')}</p><p><b>${ar?'تاريخ الإصدار':'Issue date'}:</b> ${x.issueDate?date(x.issueDate):'—'}</p><p><b>${ar?'تاريخ الانتهاء':'Expiry date'}:</b> ${x.expiryDate?date(x.expiryDate):'—'}</p><p><b>${ar?'التكلفة':'Cost'}:</b> ${money(x.cost||0)}</p><p>${esc(x.notes||'')}</p></div>`)});document.getElementById('addDoc')?.addEventListener('click',()=>documentForm(v))}else{let x=financialMetrics(s),fuelCost=x.fuel,maintCost=x.maintenance,otherCost=x.expenses+x.documents+x.incidents,totalCost=x.total,energyTotals=fuelQuantities(s.fuels),km=distanceForPeriod(v,odos,null),kml=s.fuelMetrics.kmPerL,l100=s.fuelMetrics.l100;body.innerHTML=renderProfileStats(v,s,fuelCost,maintCost,otherCost,totalCost,energyTotals,km,kml,l100,ar);document.getElementById('statsFullReport')?.addEventListener('click',()=>{localStorage.setItem('3at-activity-tab','reports');routePath('#/activity')});document.getElementById('statsPdf')?.addEventListener('click',()=>printVehicleReport(v))};body.querySelectorAll('[data-saved-attachment]').forEach(b=>b.onclick=()=>attachPreview(attachments[+b.dataset.savedAttachment]));document.getElementById('quickOdo')?.addEventListener('click',()=>routePath('#/odometer'));document.getElementById('profilePdf')?.addEventListener('click',()=>printVehicleReport(v));document.getElementById('addDoc')?.addEventListener('click',()=>openForm('document',v))};const tabs=document.querySelector('.profile-tabs');tabs.addEventListener('click',e=>{const b=e.target.closest('[data-vtab]');if(!b||!tabs.contains(b))return;e.preventDefault();e.stopPropagation();history.replaceState(null,'','#/cars/'+encodeURIComponent(v.id)+'?tab='+b.dataset.vtab);draw(b.dataset.vtab)});document.getElementById('editProfile').onclick=()=>vehicleSheet(v);draw(new URLSearchParams(location.hash.split('?')[1]||'').get('tab')||'overview')}
async function showActivity(tab,historyType=''){let ar=currentLang==='ar';tab=tab||localStorage.getItem('3at-activity-tab')||'reports';let v=await activeVehicle();if(!v)return render();shell(`${appHeader()}${moduleHeader(ar?'التقارير والسجل':'Reports & History',v)}<section class="activity-switch"><button data-tab="reports" class="${tab==='reports'?'active':''}">${ar?'التقارير':'Reports'}</button><button data-tab="log" class="${tab==='log'?'active':''}">${ar?'السجل':'History'}</button></section><div class="pg7-report-links"><a class="secondary" href="#/module/trips">${TablohGarajProUI.semanticIcon('trip')} ${T('الرحلات والتكاليف','Trips & costs')}</a></div><section id="activityBody"></section>`,'activity');document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{localStorage.setItem('3at-activity-tab',b.dataset.tab);showActivity(b.dataset.tab)});let host=document.getElementById('activityBody');if(tab==='log'){let sets=await Promise.all(['fuelEntries','maintenanceEntries','expenseEntries','documents','incidents','odometerReadings'].map(n=>list(n,v.id))),[f,m,e,d,i,o]=sets,items=[...f.map(x=>[x.recordedAt,'وقود',`${fuelName(x.fuelType)} • ${num(fuelQuantity(x))} ${fuelUnitLabel(fuelUnit(x.fuelType))}`,x.total]),...m.map(x=>[x.recordedAt,'صيانة',maintenanceRecordName(x,ar),x.total]),...e.filter(x=>!x.auto).map(x=>[x.recordedAt,'مصروف',x.categoryType==='أخرى'?x.category:T(x.category,UI_EN[x.category]||x.category),x.amount,!['fuel','maintenance'].includes(x.source)?x.id:null]),...d.map(x=>[x.recordedAt,'مستند',x.type,x.cost]),...i.map(x=>[x.recordedAt,x.type,x.description,x.cost]),...o.filter(x=>['manual','vehicle_create','vehicle_edit'].includes(x.source)).map(x=>[x.recordedAt,'عداد',`${num(x.reading)} ${T('كم','km')}`,null])].sort((a,b)=>b[0].localeCompare(a[0]));host.innerHTML=`<div class="history-tools"><input id="historySearch" placeholder="${ar?'ابحث في السجل...':'Search history...'}"><select id="historyType"><option value="">${ar?'كل الأنواع':'All types'}</option>${['وقود','صيانة','مصروف','مستند','حادث','عطل','عداد'].map(x=>`<option>${x}</option>`).join('')}</select></div><section class="timeline" id="historyTimeline">${items.map(x=>`<article class="logitem" data-search="${esc((x[1]+' '+x[2]).toLowerCase())}" data-type="${esc(x[1])}"><div><strong>${esc(x[1])}</strong><small data-user-text>${esc(x[2])}<br>${date(x[0])}</small>${x[4]?`<div class="row-actions"><button class="secondary" data-expense-edit="${esc(x[4])}">${T('تعديل','Edit')}</button><button class="secondary" data-expense-delete="${esc(x[4])}">${T('حذف','Delete')}</button></div>`:''}</div>${x[3]!=null?`<b>${money(x[3])}</b>`:''}</article>`).join('')||'<div class="panel">لا توجد عمليات.</div>'}</section>`;host.querySelectorAll('[data-expense-edit]').forEach(b=>b.onclick=()=>expenseForm(v,e.find(x=>x.id===b.dataset.expenseEdit)));host.querySelectorAll('[data-expense-delete]').forEach(b=>b.onclick=()=>deleteExpense(e.find(x=>x.id===b.dataset.expenseDelete)));let filter=()=>{let q=document.getElementById('historySearch').value.toLowerCase(),t=document.getElementById('historyType').value;document.querySelectorAll('#historyTimeline .logitem').forEach(x=>x.classList.toggle('hidden',!!((q&&!x.dataset.search.includes(q))||(t&&x.dataset.type!==t))))};document.getElementById('historySearch').oninput=filter;document.getElementById('historyType').onchange=filter;if(historyType){document.getElementById('historyType').value=historyType;filter()}}else renderReportsDashboard(v,host,'month')}
async function renderReportsDashboard(v,host,period='month'){
 let ar=currentLang==='ar',allData=await data(v),odos=allData.odos,nowD=new Date(),start=TablohCore.periodStart(period);
 const {rows:windowRows,finances,distance}=TablohCore.recordedVehicleReport(v.id,{...allData,odos},start,nowD);
 let {fuels,maint,exp,docs,inc,odos:periodOdos}=windowRows;
 let fuelCost=finances.fuel,maintCost=finances.maintenance,manual=finances.expenses,docCost=finances.documents,incCost=finances.incidents,other=manual+docCost+incCost,total=finances.total;
 let km=distance.km;
 let fuelMetrics=await fuelConsumptionMetrics(v,fuels,periodOdos),cons=fuelMetrics.l100,quality=fuelMetrics.quality,consumptionCycles=fuelMetrics.cycles,kmPerL=fuelMetrics.kmPerL,cost100=fuelMetrics.cost100;
 let completed=maint.filter(x=>x.status==='completed'),highest=[...completed].sort((a,b)=>Number(b.total||0)-Number(a.total||0))[0],plans=allData.maint.filter(x=>x.status==='planned'||(x.status==='completed'&&(x.nextDueOdometer||x.nextDueDate))),over=plans.filter(x=>maintState(v,x)==='overdue').length,soon=plans.filter(x=>maintState(v,x)!=='overdue').length;
 let commitments=[...allData.exp.filter(x=>x.recurring&&x.nextDueDate).map(x=>({name:x.category,date:x.nextDueDate,amount:x.amount,kind:'expense'})),...allData.docs.filter(isCurrentDocument).filter(x=>x.expiryDate||x.expiry).map(x=>({name:x.type,date:x.expiryDate||x.expiry,amount:x.cost,kind:'doc'})),...plans.map(x=>({name:x.type,date:x.nextDueDate,odo:x.nextDueOdometer,kind:'maint',raw:x}))].filter(x=>x.date||x.odo).map(x=>{let overdue=x.date?new Date(x.date)<new Date(new Date().toDateString()):x.odo!=null&&Number(x.odo)<Number(v.currentOdometer||0);return{...x,overdue}}).sort((a,b)=>Number(b.overdue)-Number(a.overdue)||String(a.date||'9999').localeCompare(String(b.date||'9999'))).slice(0,4);
 let pFuel=total>0?Math.round(fuelCost/total*100):0,pMaint=total>0?Math.min(100-pFuel,Math.round(maintCost/total*100)):0,pOther=total>0?Math.max(0,100-pFuel-pMaint):0;

 // The intelligence comparison is independent of the selected report period:
 // two complete 30-day windows, excluding today, from the same vehicle's actual records.
 const insight=TablohCore.intelligencePeriods(v,{...allData,odos},nowD);
 const usage=TablohCore.maintenanceUsageEstimate(v,odos,allData.maint,+nowD);
 const scheduleOutlook=TablohCore.maintenanceScheduleOutlook(v,allData.maint,usage,localDay(nowD));
 const smartOutlook=TablohCore.smartMaintenanceOutlook(v,allData.smartMaint,usage,localDay(nowD));
 const observedCost=part=>part.entries&&!part.invalidCosts?money(part.totals.total):T('غير متاح','Unavailable');
 const observedRate=part=>part.energy?num(part.energy.per100)+' '+fuelRateLabel(part.energy.unit):T('بيانات غير كافية','Insufficient data');
 const insightHtml=insight?`<details class="report-card clean-disclosure"><summary><strong>${T('تحليل الوقود والمصروفات الذكي','Fuel & expense intelligence')}</strong></summary><p class="report-note">${T('آخر 30 يومًا مكتملة مقابل الـ30 يومًا السابقة. التكاليف المسجلة فقط وليست تقديرًا للاستهلاك الفعلي أو إثباتًا لزيادة غير طبيعية.','Last 30 complete days versus the preceding 30 days. Recorded costs only; not actual fuel use or proof of an abnormal increase.')}</p><div class="report-stats three"><div><b>${observedCost(insight.recent)}</b><small>${T('آخر 30 يومًا','Last 30 days')}</small></div><div><b>${observedCost(insight.previous)}</b><small>${T('الفترة السابقة','Previous period')}</small></div><div><b>${insight.costChange===null?'—':(insight.costChange>0?'+':'')+money(insight.costChange)}</b><small>${T('فرق المصروف المسجل','Recorded cost change')}</small></div></div><p>${T('الوقود المسجل في الفترة الأخيرة: ','Recorded fuel cost, recent: ')}${insight.recent.entries&&!insight.recent.invalidCosts?money(insight.recent.totals.fuel):'—'} · ${T('الصيانة المسجلة: ','Recorded maintenance: ')}${insight.recent.entries&&!insight.recent.invalidCosts?money(insight.recent.totals.maintenance):'—'}</p><p>${T('استهلاك محسوب من دورات تعبئة مكتملة: ','Consumption calculated from complete fill cycles: ')}${observedRate(insight.recent)} · ${T('السابق: ','Previous: ')}${observedRate(insight.previous)}</p><p class="report-note">${T('لا تُقارن معدلات استهلاك مصادر الطاقة المختلفة. ظروف القيادة غير معروفة؛ لا يُستنتج عطل من تغير الاستهلاك.','Different energy sources are not compared. Driving conditions are unknown; a change does not diagnose a fault.')}</p>${insight.consumptionChange===null?'':`<p>${T('فرق المعدل المحسوب: ','Calculated rate difference: ')}${insight.consumptionChange>0?'+':''}${num(insight.consumptionChange)} ${fuelRateLabel(insight.recent.energy.unit)}</p>`}</details>`:'';
 const usageHtml=`<details class="report-card clean-disclosure"><summary><strong>${T('تقدير الاستخدام والصيانة','Usage & maintenance estimate')}</strong></summary>${usage?`<p>${T('متوسط الاستخدام من قراءات العداد: ','Average use from odometer readings: ')}${num(usage.kmPerDay)} ${T('كم/يوم','km/day')} (${num(usage.sampleDays)} ${T('يومًا من السجل','days of history')})</p>${usage.estimatedDays===null?'':`<p>${T('أقرب صيانة مخططة حسب المسافة: ','Nearest distance-based planned service: ')}${num(usage.remainingKm)} ${T('كم، نحو ','km, approximately ')}${num(usage.estimatedDays)} ${T('يومًا','days')}</p>`}`:`<p>${T('لا توجد قراءات حديثة كافية لتقدير معدل الاستخدام.','Insufficient recent odometer evidence to estimate usage.')}</p>`}${scheduleOutlook?`<p>${T('خطط الصيانة اليدوية المسجلة: ','Recorded manual maintenance plans: ')}${num(scheduleOutlook.planned)} · ${T('حان موعدها أو متأخرة: ','Due now or overdue: ')}${num(scheduleOutlook.due)} · ${T('متوقع خلال 30 يومًا: ','Expected within 30 days: ')}${num(scheduleOutlook.within30)}</p>${scheduleOutlook.unknown||scheduleOutlook.unestimatedDistance?`<p>${T('خطط دون توقيت متحقق: ','Plans without verified timing: ')}${num(scheduleOutlook.unknown)} · ${T('حدود مسافة دون تقدير زمني: ','Distance limits without time estimate: ')}${num(scheduleOutlook.unestimatedDistance)}</p>`:''}`:''}<p class="report-note">${T('تقدير مشروط باستمرار نفس معدل الاستخدام؛ لا يغيّر موعد الصيانة المحدد ولا يتنبأ بعطل.','Conditional on similar usage; does not change the scheduled service or predict a failure.')}</p></details>`;
 const smartOutlookHtml=smartOutlook?.suggestions?`<details class="report-card clean-disclosure"><summary><strong>${T('توقعات الصيانة الذكية','Smart maintenance outlook')}</strong></summary><p>${T('اقتراحات منفصلة عن الخطط اليدوية: ','Suggestions separate from manual plans: ')}${num(smartOutlook.suggestions)} · ${T('تحتاج ضبط الموعد: ','Need calibration: ')}${num(smartOutlook.needsCalibration)}</p><p>${T('اقتراحات مضبوطة حان موعدها أو متأخرة: ','Calibrated suggestions due or overdue: ')}${num(smartOutlook.due)} · ${T('متوقع خلال 30 يومًا: ','Expected within 30 days: ')}${num(smartOutlook.within30)}</p>${smartOutlook.unknown||smartOutlook.unestimatedDistance?`<p>${T('اقتراحات دون توقيت متحقق: ','Suggestions without verified timing: ')}${num(smartOutlook.unknown)} · ${T('حدود مسافة دون تقدير زمني: ','Distance limits without time estimate: ')}${num(smartOutlook.unestimatedDistance)}</p>`:''}<p class="report-note">${T('تقديرات غير معتمدة رسميًا للمركبة؛ لا تنشئ خططًا أو مصروفات ولا تتنبأ بعطل. راجع كتيب المركبة.','Estimates not officially approved for this vehicle; they do not create plans or costs or predict faults. Consult the vehicle manual.')}</p></details>`:'';
 let labels={month:ar?'هذا الشهر':'This month','3m':ar?'3 أشهر':'3 months',year:ar?'هذا العام':'This year',all:ar?'الكل':'All'};
 host.innerHTML=`<section class="report-mobile"><div class="report-periods">${Object.entries(labels).map(([k,l])=>`<button type="button" data-period="${k}" aria-pressed="${period===k}" class="${period===k?'active':''}">${l}</button>`).join('')}</div><article class="report-card report-summary"><header><div><h3>${ar?'ملخص السيارة':'Vehicle summary'}</h3><small>${ar?'نظرة سريعة على الفترة المحددة':'Quick view for selected period'}</small></div><span class="report-icon">${TablohGarajProUI.semanticIcon('car')}</span></header><div class="report-stats three"><div><b>${km===null?'—':num(km)}</b><small>${ar?'المسافة المسجلة داخل الفترة':'Distance recorded in period'} · ${ar?'كم':'km'}</small></div><div><b>${money(total)}</b><small>${ar?'إجمالي التكلفة':'Total cost'}</small></div><div><b>${km>0&&!distance.conflicts&&!finances.invalidCosts?num(total/km):'—'}</b><small>${ar?'جنيه / كم':'EGP / km'}</small></div></div></article>
 <article class="report-card fuel-consumption"><header><div><h3>${ar?'استهلاك الوقود':'Fuel consumption'}</h3><small>${ar?'متوسط الاستهلاك والكفاءة والتكلفة':'Consumption, efficiency and cost'}</small></div><span class="report-icon">${TablohGarajProUI.semanticIcon('fuel')}</span></header>${cons?`<div class="report-stats three"><div><b>${num(cons)}</b><small>${fuelRateLabel(fuelMetrics.unit)}</small></div><div><b>${num(kmPerL)}</b><small>${T('كم','km')+' / '+fuelUnitLabel(fuelMetrics.unit)}</small></div><div><b>${cost100!==null?num(cost100):'—'}</b><small>${ar?'جنيه / 100 كم':'EGP / 100 km'}</small></div></div><p class="report-note">${quality==='full'?(ar?'محسوب من دورات تفويل كاملة':'Calculated from full-tank cycles'):(ar?`متوسط تقديري من ${consumptionCycles.length} فترة تسجيل وقود وعداد`:`Estimated average from ${consumptionCycles.length} refuelling and odometer intervals`)}</p>`:`<div class="report-empty">${quality==='mixed'?T('لا نحسب استهلاكًا موحدًا لمصادر طاقة أو أنواع وقود غير متجانسة.','Incompatible energy sources or fuel types are not combined into one consumption rate.'):T('سجّل الوقود أو الشحن ثم حدّث العداد بعد القيادة.','Record fuel or charging, then update the odometer after driving.')}</div>`}</article>
 <div class="report-pair"><article class="report-card"><header><div><h3>${ar?'الوقود':'Fuel'}</h3><small>${ar?'التفويلات والكميات والتكلفة':'Refuels, volume and cost'}</small></div><span class="report-icon blue">${TablohGarajProUI.semanticIcon('fuel')}</span></header><div class="report-stats three compact"><div><b>${fuels.length}</b><small>${ar?'تفويلات':'Refuels'}</small></div><div><b>${esc(energyPurchasesText(fuels))}</b><small>${T('الكميات','Quantities')}</small></div><div><b>${money(fuelCost)}</b><small>${ar?'التكلفة':'Cost'}</small></div></div></article>
 <article class="report-card"><header><div><h3>${ar?'الصيانة':'Maintenance'}</h3><small>${ar?'العمليات والتكلفة والحالة':'Records, cost and status'}</small></div><span class="report-icon green">${TablohGarajProUI.semanticIcon('maintenance')}</span></header><div class="report-stats three compact"><div><b>${completed.length}</b><small>${ar?'تمت':'Completed'}</small></div><div><b>${money(maintCost)}</b><small>${ar?'التكلفة':'Cost'}</small></div><div><b>${over}</b><small>${ar?'متأخرة':'Overdue'}</small></div></div>${highest?`<div class="highest-cost"><small>${ar?'أعلى تكلفة':'Highest cost'}</small><b data-user-text>${esc(maintenanceRecordName(highest,ar))}</b><strong>${money(highest.total||0)}</strong></div>`:''}</article></div>
 <article class="report-card expenses-card"><header><div><h3>${ar?'مصروفات السيارة':'Vehicle expenses'}</h3><small>${ar?'توزيع التكاليف خلال الفترة':'Cost distribution for the period'}</small></div><span class="report-icon orange">${TablohGarajProUI.semanticIcon('expense')}</span></header>${total>0?`<div class="expense-layout"><div class="donut" style="--fuel:${pFuel};--maint:${pMaint}"><b>${money(total)}</b></div><div class="expense-legend"><p><i class="fuel-dot"></i><span>${ar?'الوقود':'Fuel'}</span><b>${pFuel}%</b><small>${money(fuelCost)}</small></p><p><i class="maint-dot"></i><span>${ar?'الصيانة':'Maintenance'}</span><b>${pMaint}%</b><small>${money(maintCost)}</small></p><p><i class="other-dot"></i><span>${ar?'أخرى':'Other'}</span><b>${pOther}%</b><small>${money(other)}</small></p></div></div>`:`<p class="report-empty">${ar?'مفيش تكاليف مسجلة في الفترة دي':'No costs recorded for this period'}</p>`}</article>
 ${insightHtml}${usageHtml}${smartOutlookHtml}
 <article class="report-card commitments-card"><header><div><h3>${ar?'الالتزامات القادمة':'Upcoming commitments'}</h3><small>${ar?'الصيانات والتجديدات والمصروفات المتكررة':'Maintenance, renewals and recurring expenses'}</small></div><span class="report-icon purple">${TablohGarajProUI.semanticIcon('calendar')}</span></header><div class="commitment-list">${commitments.map(x=>`<div><span><b data-user-text>${esc(x.kind==='maint'?maintenanceRecordName(x.raw,ar):T(x.name,UI_EN[x.name]||x.name))}</b><small>${x.date?date(x.date):(ar?`عند ${num(x.odo)} كم`:`At ${num(x.odo)} km`)}</small></span><em class="commitment-state ${x.overdue?'overdue':'upcoming'}">${x.overdue?(ar?'متأخرة':'Overdue'):(ar?'قادمة':'Upcoming')}</em>${x.amount?`<strong>${money(x.amount)}</strong>`:'<strong>›</strong>'}</div>`).join('')||`<p class="report-empty">${ar?'لا توجد التزامات قادمة مسجلة':'No upcoming commitments recorded'}</p>`}</div></article>
 <button id="vehiclePdf" class="report-pdf">▣ <span>${ar?'تقرير السيارة PDF':'Vehicle PDF report'}<small>${ar?'إنشاء تقرير شامل للفترة المحددة':'Create a complete report for the selected period'}</small></span><b>›</b></button></section>`;
 host.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>renderReportsDashboard(v,host,b.dataset.period));document.getElementById('vehiclePdf').onclick=()=>printVehicleReport(v,period)
}
function dataHealth(v,s,odos){let a=[];if(!v.plateNumber)a.push(T('رقم اللوحة غير مضاف','Plate number is missing'));if(!v.vin)a.push(T('رقم الشاسيه VIN غير مضاف','VIN is missing'));if(s.docs.filter(isCurrentDocument).some(x=>!x.expiryDate&&(x.type==='رخصة السيارة'||x.type==='تأمين')))a.push(T('يوجد مستند مهم بدون تاريخ انتهاء','An important document has no expiry date'));if(s.maint.some(x=>x.maintenanceKind!=='repair'&&x.status==='completed'&&x.recurrenceMode!=='none'&&!x.nextDueOdometer&&!x.nextDueDate))a.push(T('توجد صيانة دورية بدون موعد قادم','Periodic maintenance has no next due date'));if(odos.some(x=>+x.reading>+v.currentOdometer))a.push(T('توجد قراءة عداد أعلى من العداد الحالي','An odometer reading exceeds the current odometer'));return a}
function comingUp(v,s){let a=[];for(let m of [...s.maint,...(s.smartMaint||[])]){if(m.smartKey&&m.needsCalibration)continue;let title=maintenanceRecordName(m,currentLang==='ar'),km=m.nextDueOdometer?m.nextDueOdometer-v.currentOdometer:null;if(km!=null&&km<=1500)a.push({title,detail:km<0?T(`متأخرة ${num(-km)} كم`,`${num(-km)} km overdue`):T(`متبقي ${num(km)} كم`,`${num(km)} km remaining`)});if(m.nextDueDate){let d=Math.ceil((new Date(m.nextDueDate)-new Date())/864e5);if(d<=45)a.push({title,detail:d<0?T(`متأخرة ${-d} يوم`,`${-d} days overdue`):T(`بعد ${d} يوم`,`in ${d} days`)})}}for(let d of s.docs.filter(isCurrentDocument)){if(d.expiryDate){let n=Math.ceil((new Date(d.expiryDate)-new Date())/864e5);if(n<=45)a.push({title:T(d.type,UI_EN[d.type]||d.type),detail:n<0?T(`منتهي منذ ${-n} يوم`,`Expired ${-n} days ago`):T(`ينتهي بعد ${n} يوم`,`Expires in ${n} days`)})}}for(let e of s.exp){if(e.recurring&&e.nextDueDate){let n=Math.ceil((new Date(e.nextDueDate)-new Date())/864e5);if(n<=45)a.push({title:e.categoryType==='أخرى'?e.category:T(e.category,UI_EN[e.category]||e.category),detail:n<0?T(`متأخر ${-n} يوم`,`${-n} days overdue`):T(`بعد ${n} يوم`,`in ${n} days`)})}}return a.slice(0,8)}
function ownershipStats(v,s,odos){let x=financialMetrics(s),n=new Date(),cut=new Date(n);cut.setFullYear(cut.getFullYear()-1);let month=financialMetrics(s,new Date(n.getFullYear(),n.getMonth(),1)).total,year=financialMetrics(s,cut).total,readings=odos.map(o=>Number(o.reading)).filter(Number.isFinite),km=Math.max(0,Number(v.currentOdometer)-(readings.length?Math.min(...readings):Number(v.currentOdometer)));return{total:x.total,month,year,per1000:km?x.total/km*1000:0}}
// Search only changes which existing settings are visible, not their routes.
function settingsQueryMatches(value,query){
 const norm=x=>String(x??'').toLowerCase().replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const text=norm(value);return norm(query).split(/\s+/).filter(Boolean).every(token=>text.includes(token));
}
async function showMore(){
 const gp=(await getSetting('googleProfile'))?.value||null;
 uiGoogleProfile=gp;
 const userSub=gp?`${esc(gp.name||'Google')} · ${T('حساب Google مرتبط','Google account linked')}`:T('مستخدم محلي · بدون حساب','Local user · No account');
 const row=(key,icon,title,desc)=>`<button type="button" class="settings-tile" data-settings="${key}"><b aria-hidden="true">${TablohGarajProUI.semanticIcon(icon)}</b><span><strong>${title}</strong><small>${desc}</small></span><i aria-hidden="true">${drawerIcon('chevron')}</i></button>`;
 const group=(title,rows)=>`<section class="settings-group"><h2>${title}</h2><div class="settings-group-rows">${rows.join('')}</div></section>`;
 const groups=[
  group(T('الحساب والخصوصية','Account and privacy'),[
   row('backup','user',T('الحساب والنسخ الاحتياطي','Account & backups'),userSub),
   row('tabloh-chat','telegram','Tabloh Chat',T('ربط تليجرام ومشاركة بيانات المركبة','Link Telegram and share vehicle summaries')),
   row('privacy-controls','insurance',T('الخصوصية والبيانات','Privacy and data'),T('تسجيل الجهاز والتشخيص وحذف البيانات','Device registration, diagnostics and data deletion'))
  ]),
  group(T('المركبات والسائقون','Vehicles and drivers'),[
   row('cars','car',tr('cars'),T('إدارة المركبات والوقود المفضل','Manage vehicles and preferred fuel')),
   row('drivers','license',T('ملفات السائقين','Driver profiles'),T('رخص القيادة والتذكيرات','Driving licences and reminders')),
   row('fuel','fuel',T('أسعار الوقود والشحن','Fuel and charging prices'),T('البنزين والسولار والغاز وشحن الكهرباء','Petrol, diesel, CNG and electric charging'))
  ]),
  group(T('تفضيلات التطبيق','App preferences'),[
   row('appearance','sun',T('المظهر','Appearance'),T('مظهر التطبيق والخلفية واللون','App appearance, background and accent')),
   row('language','language',T('اللغة','Language'),T('العربية','English')),
   row('notifications','bell',T('الإشعارات والتذكيرات','Notifications and reminders'),T('إذن الإشعارات ومواعيد التذكير','Notification permission and reminder timing')),
   ...(cockpitShortcutBridge()?[row('cockpit-shortcuts','car',T('اختصارات الشاشة الرئيسية','Home screen shortcuts'),T('إضافة اختصارات وضع القيادة وAutoHome للموبايل','Add Drive Mode and AutoHome shortcuts to your phone'))]:[])
  ]),
  group(T('معلومات التطبيق','App information'),[
   row('about','about',T('حول التطبيق','About'),T('الإصدار والتحديثات والدعم','Version, updates and support'))
  ])
 ];
 const ordered=[groups[2],groups[1],groups[0],groups[3]];
 const offlineRow=row('offline-maps','map',T('خرائط دون إنترنت','Offline maps'),T('تنزيل حزم الخرائط والبحث والطرق من الملاحة','Map, search and routing packages in Navigation'));
 shell(`${appHeader()}<section class="settings-home settings-organized" aria-labelledby="settingsHomeTitle"><header class="settings-section-header"><h1 id="settingsHomeTitle">${T('الإعدادات','Settings')}</h1><label class="settings-search-box"><span aria-hidden="true">⌕</span><input id="settingsSearch" type="search" autocomplete="off" placeholder="${T('ابحث في الإعدادات','Search settings')}" aria-label="${T('ابحث في الإعدادات','Search settings')}"></label></header><p id="settingsSearchEmpty" class="settings-search-empty" role="status" hidden>${T('لا توجد نتائج مطابقة','No matching settings')}</p><div class="settings-category-grid">${ordered.join('')}<section id="settingsNavigationResult" class="settings-group" hidden><h2>${T('الملاحة','Navigation')}</h2><div class="settings-group-rows">${offlineRow}</div></section></div></section>`,'settings');
 const search=document.getElementById('settingsSearch'),empty=document.getElementById('settingsSearchEmpty'),offline=document.getElementById('settingsNavigationResult'),sections=[...document.querySelectorAll('.settings-home .settings-group:not(#settingsNavigationResult)')];
 const aliases={appearance:'ثيم الوان لون theme design customization studio',fuel:'بنزين سولار غاز شحن fuel petrol',backup:'نسخه احتياطيه google drive account sync',drivers:'رخصه سائق driver licence',notifications:'اشعار تنبيه notification','cockpit-shortcuts':'autohome drive mode لانشر قياده','privacy-controls':'بيانات حذف privacy delete','tabloh-chat':'telegram تليجرام تلجرام'};
 function filterSettings(){
  let total=0;for(const section of sections){
   const group=section.querySelector('h2').textContent;let visible=0;
   for(const row of section.querySelectorAll('[data-settings]')){
    row.hidden=!settingsQueryMatches([group,row.textContent,row.dataset.settings,aliases[row.dataset.settings]||''].join(' '),search.value);
    if(!row.hidden)visible++;
   }
   section.hidden=!visible;total+=visible;
  }
  const query=search.value.trim();
  const offlineWords=T('خرائط خريطة دون انترنت بدون نت اوفلاين ملاحة تنزيل تحميل تخزين حزم توجيه الطرق بحث مركز المحتويات','offline maps navigation download packages map search routing storage content center')+' offline maps navigation download';
  offline.hidden=!(query.length>=2&&settingsQueryMatches(offlineWords,query));
  empty.hidden=total>0||!offline.hidden;
 }
 search.addEventListener('input',filterSettings);
 search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();document.querySelector('.settings-home .settings-group:not([hidden]) .settings-tile:not([hidden])')?.click()}});
 document.querySelectorAll('.settings-organized [data-settings]').forEach(b=>b.onclick=()=>{
  const x=b.dataset.settings;if(x==='offline-maps'){location.assign('cockpit/index.html?mode=drive&panel=navigation&navigationSettings=1&offlineMaps=1');return}routePath(x==='cars'?'#/cars':'#/settings/'+x);
 });
}
function cockpitShortcutBridge(){
 if(window.Capacitor?.isNativePlatform?.()!==true)return null;
 const bridge=window.Capacitor?.Plugins?.TablohDrive;
 return typeof bridge?.pinCockpitShortcut==='function'&&typeof bridge?.shortcutSetupStatus==='function'?bridge:null;
}
function settingsCockpitShortcuts(){
 const bridge=cockpitShortcutBridge();
 const title=T('اختصارات الشاشة الرئيسية','Home screen shortcuts');
 const unavailable=T('إضافة الاختصارات مش متاحة على اللانشر الحالي.','Pinning shortcuts is not available on the current launcher.');
 if(!bridge)return settingsBack(title,`<p class="panel">${T('الاختصارات متاحة في تطبيق أندرويد فقط.','Shortcuts are available in the Android app only.')}</p>`);
 settingsBack(title,`<section class="settings-data-stack"><article class="settings-privacy-card">
 <h2>${T('افتح الوضع مباشرة','Open a mode directly')}</h2>
 <p>${T('اضغط مطوّلًا على أيقونة «ع التابلوه» الأصلية عشان تختار الوضع، أو ضيف أيقونة مستقلة من هنا.','Touch and hold the main 3al-Tabloh icon to choose a mode, or pin a separate icon here.')}</p>
 <div class="settings-account-actions">
 <button type="button" class="secondary" data-cockpit-pin="drive" data-managed-section="drive" disabled>${T('إضافة وضع القيادة','Add Drive Mode')}</button>
 <button type="button" class="secondary" data-cockpit-pin="autohome" data-managed-section="autohome" disabled>${T('إضافة AutoHome','Add AutoHome')}</button>
 </div><p id="cockpitPinStatus" role="status" aria-live="polite"></p></article></section>`);
 const status=document.getElementById('cockpitPinStatus');
 const buttons=[...document.querySelectorAll('[data-cockpit-pin]')];
 let supported=false,busy=false;
 const controls=()=>buttons.forEach(button=>{button.disabled=!supported||busy});
 Promise.resolve().then(()=>bridge.shortcutSetupStatus()).then(value=>{
  supported=value?.pinSupported===true;
  if(!supported)status.textContent=unavailable;
 }).catch(()=>{status.textContent=unavailable}).finally(controls);
 buttons.forEach(button=>{button.onclick=async()=>{
  const mode=button.dataset.cockpitPin;
  if(busy||!supported||(mode!=='drive'&&mode!=='autohome')||!managedSectionOpen(mode))return;
  busy=true;controls();
  try{
   const result=await bridge.pinCockpitShortcut({mode});
   status.textContent=result?.requested===true
    ?T('أكّد الإضافة من نافذة أندرويد لو ظهرت.','Confirm the pin request in Android if prompted.')
    :unavailable;
  }catch(error){
   status.textContent=error?.message==='PIN_UNSUPPORTED'?unavailable:T('ما قدرناش نطلب إضافة الاختصار. جرّب تاني.','Could not request the shortcut. Try again.');
  }finally{busy=false;controls()}
 }});
}
function settingsAppearance(){const ar=currentLang==='ar';settingsBack(T('مظهر التطبيق','App appearance'),TablohGarajProUI.settings(ar,localStorage.getItem('3at-theme')||'system',localStorage.getItem('3at-gpro-accent')||'orange',localStorage.getItem('3at-gpro-background')||'none'));window.TablohAppearanceRuntime?.controls(document.getElementById('appAppearanceTools'),'app',{apply:applyTheme});const legacyAppearance=()=>{const R=window.TablohAppearanceRuntime;if(R?.current('app')&&!R.deactivate('app'))return false;document.querySelector('[data-p7-controls]')?.dispatchEvent(new Event('p7-refresh'));return true};const modeControls=document.getElementById('gproMode');modeControls.onchange=event=>{const mode=event.target.value;if(!['auto','light','dark'].includes(mode))return;if(!legacyAppearance()){const previous=localStorage.getItem('3at-theme');modeControls.querySelector('input[value="'+(['light','dark'].includes(previous)?previous:'auto')+'"]').checked=true;return}if(mode==='auto')localStorage.removeItem('3at-theme');else localStorage.setItem('3at-theme',mode);applyTheme()};const backgroundControls=document.getElementById('gproBackground');backgroundControls.querySelectorAll('[data-pg7-background]').forEach(btn=>btn.onclick=()=>{const value=btn.dataset.pg7Background;if(!['none','glow','titanium'].includes(value)||!legacyAppearance())return;localStorage.setItem('3at-gpro-background',value);applyTheme();backgroundControls.querySelectorAll('[data-pg7-background]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)))});document.querySelectorAll('button[data-gpro-accent]').forEach(btn=>btn.onclick=()=>{if(!Object.hasOwn(TablohGarajPro.accents,btn.dataset.gproAccent)||!legacyAppearance())return;localStorage.setItem('3at-gpro-accent',btn.dataset.gproAccent);applyTheme();document.querySelectorAll('button[data-gpro-accent]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)))})}
function settingsBack(title,body,{parent='#/settings',parentLabel=T('الإعدادات','Settings')}={}){
 shell(`${appHeader()}<section class="settings-sub settings-organized" aria-labelledby="settingsSubTitle"><header class="settings-section-header">
 <button type="button" class="settings-back" id="settingsBack">${drawerIcon('back')}${parentLabel}</button><h1 id="settingsSubTitle">${title}</h1>
 </header>${body}</section>`,'settings');
 document.getElementById('settingsBack').onclick=()=>routePath(parent);
}
function findWorkshopMaintenance(query,vehicle,rows,smartRows=[]){
 const connectorWords=/^(ما|هي|هو|فى|في|من|عن|على|هل|ايه|اخر|امتي|امتى|متي|متى|ميعاد|موعد|تم|تمت|تغيير|غيرت|قبل|الصيانه|صيانه|الجاي|القادم|القادمه|المقبل|بعد|مره|last|next|when|was|the|is|my|did|i|change|changed|replace|replaced|service|maintenance|due|upcoming)$/;
 const tokens=value=>maintenanceSearchKey(value).split(' ').filter(Boolean).map(word=>word.replace(/^ال(?=.{2,})/,''));
 const normalization=value=>tokens(value).join(' ');
 const catalogAliases=row=>[row[0],row[1],...(row[2]||'').split(',')].map(normalization).filter(Boolean);
 const aliasesByName=new Map(MAINTENANCE_CATALOG.map(entry=>[entry[0],catalogAliases(entry)]));
 const queryTerms=tokens(query).filter(word=>word.length>1&&!connectorWords.test(word)&&!connectorWords.test('ال'+word));
 const queryKey=queryTerms.join(' ');
 const contains=(text,phrase)=>(' '+text+' ').includes(' '+phrase+' ');
 const termMatch=(name)=>{const words=normalization(name).split(' ');return queryTerms.length>0&&queryTerms.every(q=>words.includes(q))};
 const exactPart=MAINTENANCE_CATALOG.find(entry=>catalogAliases(entry).includes(queryKey));
 const targetNames=exactPart?aliasesByName.get(exactPart[0]):[];
 const matching=row=>{
  const label=maintenanceRecordName(row,currentLang==='ar'),candidate=String(row.type||label||'');
  const values=[candidate,label,maintDisplayName(candidate,false),...(aliasesByName.get(candidate)||[])];
  if(!targetNames.length)return values.some(termMatch);
  // A known but different catalog part (e.g. filter housing) isn't a filter replacement.
  if(exactPart[0]==='فلتر الزيت'&&candidate==='زيت المحرك وفلتر الزيت')return true;
  if(aliasesByName.has(candidate)&&candidate!==exactPart[0])return false;
  return values.some(value=>{
   const key=normalization(value);
   return targetNames.some(alias=>key===alias||(!aliasesByName.has(candidate)&&contains(key,alias)));
  });
 };
 const vehicleRows=records=>records.filter(row=>row?.vehicleId===vehicle?.id&&matching(row));
 const observed=vehicleRows(rows),stamp=value=>Number.isFinite(Date.parse(value))?Date.parse(value):null;
 const completed=observed.filter(row=>row.status==='completed'&&stamp(row.recordedAt)!==null)
  .sort((a,b)=>stamp(b.recordedAt)-stamp(a.recordedAt));
 const last=completed[0]||null;
 const dueKm=row=>Number.isFinite(Number(row.nextDueOdometer))&&Number(row.nextDueOdometer)>0?Number(row.nextDueOdometer):null;
 const dueDate=row=>stamp(row.nextDueDate);
 const rank=row=>[dueDate(row)??Infinity,dueKm(row)??Infinity];
 const upcoming=[...observed.filter(row=>row.status==='planned'||(row===last&&(dueDate(row)!==null||dueKm(row)!==null))),
  ...vehicleRows(smartRows).filter(row=>!row.needsCalibration&&(dueDate(row)!==null||dueKm(row)!==null)).map(row=>({...row,workshopEstimate:true}))]
  .filter(row=>row.status!=='planned'||!last||stamp(row.recordedAt)===null||stamp(row.recordedAt)>=stamp(last.recordedAt))
  .sort((a,b)=>Number(a.workshopEstimate===true)-Number(b.workshopEstimate===true)||rank(a)[0]-rank(b)[0]||rank(a)[1]-rank(b)[1])[0]||null;
 return{last,upcoming,part:exactPart?.[0]||null};
}
async function openWorkshopAssistant(){
 const v=await activeVehicle();
 if(location.hash!=='#/tools/assistant')return;
 if(!managedSectionOpen('assistant'))return managedUnavailable('assistant');
 const trialEnabled=window.AppCoreConfig?.flag('workshop_ai_trial')===true;
 shell(`${appHeader()}${moduleHeader(T('مساعد الصيانة','Maintenance assistant'),v)}
 <section class="workshop-assistant-page" aria-label="${T('محادثة مساعد الصيانة','Maintenance assistant chat')}">
 <div class="workshop-assistant-top"><a href="#/tools">${drawerIcon('back')}${T('أدوات السيارة','Car tools')}</a><span data-managed-beta>${T('تجريبي','Beta')}</span></div>
 <form class="form workshop-chat" id="workshopChat">
  <header><h2>${T('اسأل عن عربيتك','Ask about your vehicle')}</h2><p>${T('آخر صيانة والموعد الجاي من سجل عربيتك، حتى من غير إنترنت.','See the last service and the next due date from your records, even offline.')}</p></header>
  <div class="workshop-messages" role="log" aria-live="polite"></div>
  <div class="workshop-prompts"><button type="button" class="secondary" data-prompt="${T('فلتر الزيت','Oil filter')}">${T('فلتر الزيت','Oil filter')}</button><button type="button" class="secondary" data-prompt="${T('تيل الفرامل','Brake pads')}">${T('تيل الفرامل','Brake pads')}</button></div>
  <div class="workshop-composer"><label><span class="sr-only">${T('سؤالك','Your question')}</span><input name="question" type="text" maxlength="700" required autocomplete="off" placeholder="${T('اسأل عن قطعة أو صيانة…','Ask about a part or service…')}"></label><button type="submit" class="primary">${T('إرسال','Send')}</button></div>
  <small role="status"></small>
  <details class="workshop-connection"><summary>${T('خيارات المساعد','Assistant options')}</summary>
  <label>${T('طريقة الإجابة','Answer mode')}<select name="source">
  <option value="local">${T('سجل الصيانة على الجهاز','Maintenance records on this device')}</option>
  <option value="trial" ${trialEnabled?'':'disabled'}>${T('المساعد المجاني · بدون مفتاح','Free assistant · No key')}${trialEnabled?'':T(' (لم يُفعّل بعد)',' (not yet enabled)')}</option>
  <option value="personal">${T('ربط مساعد شخصي','Connect a personal assistant')}</option></select></label>
  <small>${T('الأسئلة المرسلة للمساعد السحابي تخرج من الجهاز. سجل الصيانة لا يُرسل. ما تكتبش بيانات شخصية في السؤال.','Questions sent to a cloud assistant leave this device. Your service records are not sent. Do not include personal information in the question.')}</small>
  <fieldset hidden><label>${T('مفتاح OpenRouter لهذه الجلسة فقط','OpenRouter key for this session only')}<input name="credential" type="password" autocomplete="off" spellcheck="false"></label></fieldset>
  </details>
 </form></section>`,'home');
 const form=document.getElementById('workshopChat'),{source,credential,question}=form.elements;
 const log=form.querySelector('[role=log]'),status=form.querySelector('[role=status]'),send=form.querySelector('[type=submit]');
 const controller=new AbortController();
 const removed=new MutationObserver(()=>{if(!form.isConnected){controller.abort();removed.disconnect()}});
 removed.observe(app,{childList:true,subtree:true});
 function message(label,words,kind='answer'){
  if(!form.isConnected)return;
  const entry=document.createElement('article'),title=document.createElement('b'),p=document.createElement('p');
  entry.dataset.kind=kind;title.textContent=label;p.textContent=words;entry.append(title,p);log.append(entry);
  log.scrollTop=log.scrollHeight;
 }
 const describeDue=row=>row?[row.nextDueDate?date(row.nextDueDate):null,Number(row.nextDueOdometer)>0?T('عند ','at ')+num(row.nextDueOdometer)+' '+T('كم','km'):null].filter(Boolean).join(T(' أو ',' or '))||T('مجدولة بدون موعد أو مسافة محددة','Scheduled without a set date or mileage'):T('مفيش موعد قادم مسجل','No upcoming service recorded');
 source.onchange=()=>{const personal=source.value==='personal';form.querySelector('fieldset').hidden=!personal;credential.required=personal;if(!personal)credential.value='';status.textContent=''};
 form.querySelectorAll('[data-prompt]').forEach(button=>button.onclick=()=>{question.value=button.dataset.prompt;question.focus()});
 form.onsubmit=async e=>{
  e.preventDefault();const query=question.value.trim(),mode=source.value;if(!query||send.disabled||!managedSectionOpen('assistant'))return;
  send.disabled=source.disabled=true;message(T('أنت','You'),query,'user');status.textContent=T('جارٍ البحث…','Looking up…');
  try{
   if(mode==='local'){
    const active=await activeVehicle();
    if(!active){message(T('سجل الصيانة','Maintenance records'),T('اختار مركبة من الجراچ الأول.','Select a vehicle in the Garage first.'));return}
    const rows=await list('maintenanceEntries',active.id),plans=await smartMaintenancePlans(active,rows);
    const {last,upcoming,part}=findWorkshopMaintenance(query,active,rows,plans||[]);
    const name=part?maintDisplayName(part,currentLang==='ar'):null,vehicleLabel=[active.make,active.model].filter(Boolean).join(' ');
    const done=last?[date(last.recordedAt),last.odometer!=null&&Number.isFinite(Number(last.odometer))?num(last.odometer)+' '+T('كم','km'):null].filter(Boolean).join(' · '):T('مفيش صيانة تمت ومسجلة للبند ده','No completed service recorded for this item');
    const due=upcoming?.workshopEstimate?T('تقدير من خطة الصيانة: ','Maintenance-plan estimate: ')+describeDue(upcoming):describeDue(upcoming);
    message(name?[name,vehicleLabel].filter(Boolean).join(' · '):[T('سجل الصيانة','Maintenance records'),vehicleLabel].filter(Boolean).join(' · '),
     `${T('آخر مرة:','Last service:')} ${done}\n${T('المرة الجاية:','Next service:')} ${due}`);
   }else{
    const api=await import('./workshop-models.mjs'),signal=AbortSignal.any([controller.signal,AbortSignal.timeout(45000)]);
    const answer=mode==='trial'?await api.askWorkshopTrial({query,language:currentLang,signal}):
     await api.askModel({model:api.router,key:credential.value.trim(),signal,messages:[
      {role:'system',content:'Answer vehicle maintenance questions briefly in the user’s language. Explain uncertainty and separate general advice from verified vehicle specifications. You cannot access records or sensors.'},{role:'user',content:query}]});
    message(mode==='trial'?T('المساعد المجاني','Free assistant'):T('المساعد الشخصي','Personal assistant'),answer.answer);
   }
   question.value='';status.textContent='';
  }catch(error){
   if(!controller.signal.aborted)status.textContent=error.message==='401'?T('راجع مفتاح المساعد الشخصي.','Check your personal assistant key.'):
    error.message==='429'?T('الحد المجاني اتملأ. البحث في سجل العربية لسه شغّال.','The free limit has been reached. Local record search is still available.'):
    T('تعذر إكمال الطلب. جرّب تاني أو ابحث في السجل المحلي.','Request failed. Try again or use the local records.');
  }finally{if(status.textContent===T('جارٍ البحث…','Looking up…'))status.textContent='';send.disabled=source.disabled=false}
 };
}

async function vehicleToolsHub(){
 const icon=TablohGarajProUI.semanticIcon;
 const cards=[
  ['diagnostics?panel=codes','search',T('موسوعة الأعطال','Fault code library')],
  ['egypt-market','egypt-market',T('دليل سيارات مصر','Egypt car directory')],
  ['roadside','roadside',T('السلامة على الطريق','Roadside assistance')],
  ['trips','trips',T('الرحلات والتكاليف','Trips and costs')]
 ];
 shell(`${appHeader()}${moduleHeader(T('أدوات السيارة','Car tools'),null)}
  <section class="vehicle-tools-hub">
   <a href="#/module/diagnostics" class="tools-primary"><span class="tools-glyph">${icon('gauge')}</span>
    <span><strong>${T('التشخيص وقراءات OBD','OBD diagnostics and readings')}</strong><small>${T('اتصال المحوّل، الأعطال والبيانات الحية','Adapter connection, fault scan and live data')}</small></span>${icon('chevron')}</a>
   <div class="tools-secondary-grid">${cards.map(([route,key,label])=>`<a href="#/module/${route}"><span>${icon(key)}</span><strong>${label}</strong></a>`).join('')}</div>
   <a href="#/tools/assistant" class="tools-assistant" data-managed-section="assistant">${icon('maintenance')} ${T('اسأل عن الصيانة','Ask about maintenance')} <span data-managed-beta>· ${T('تجريبي','Beta')}</span></a>
  </section>`,'home');
}
function installBrandIcon(kind){const icons={web:'<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="9" width="34" height="28" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M7 17h34" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="31" cy="28" r="7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M24 28h14M31 21c2 2 3 4 3 7s-1 5-3 7M31 21c-2 2-3 4-3 7s1 5 3 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>',play:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#00d2ff" d="M8 6l21 18L8 42z"/><path fill="#00d084" d="M8 6l25 14-4 4z"/><path fill="#ffcf35" d="M8 42l25-14-4-4z"/><path fill="#ff4b3e" d="M29 24l4-4 8 4-8 4z"/></svg>',app:'<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="4" width="40" height="40" rx="10" fill="#168df4"/><path d="M17 34 29 13M14 29h20M31 34l-5-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',drive:'<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#0f9d58" d="M19 6h10l13 23H32z"/><path fill="#fbbc04" d="M19 6 6 29l5 9 13-23z"/><path fill="#4285f4" d="M11 38h26l5-9H16z"/></svg>'};return icons[kind]||''}
const INSTALL_LINKS={playStore:'',appStore:'',googleDrive:''};
function pwaInstalled(){return window.TablohNativeApp===true||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true||window.TablohPWAInstall?.installed===true}
function installUnavailable(kind){let ar=currentLang==='ar',names={playStore:'Google Play',appStore:'App Store',googleDrive:'Google Drive'};bottomSheet(ar?'غير متاح حاليا':'Not available yet',`<div class="install-unavailable"><div class="install-brand-icon">${installBrandIcon(kind==='playStore'?'play':kind==='appStore'?'app':'drive')}</div><h3>${names[kind]}</h3><p>${ar?'هذا الخيار غير متاح حاليا وسيتم تفعيله بمجرد إضافة الرابط الرسمي.':'This option is not available yet and will activate when its official link is added.'}</p></div>`)}
async function runWebInstall(){let ar=currentLang==='ar';if(pwaInstalled()){toast(ar?'التطبيق مثبت بالفعل':'App is already installed');return}let api=window.TablohPWAInstall;if(api?.prompt){let result=await api.prompt();if(result==='accepted')toast(ar?'تم بدء تثبيت التطبيق':'App installation started');else if(result==='unavailable')toast(ar?'استخدم خيار تثبيت التطبيق من قائمة المتصفح':'Use Install app from your browser menu');settingsInstall();return}toast(ar?'استخدم خيار تثبيت التطبيق من قائمة المتصفح':'Use Install app from your browser menu')}
function installFeatureIcon(kind){const icons={offline:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 8.8A15.5 15.5 0 0 1 5.8 7M9 5.7A15.5 15.5 0 0 1 21.5 8.8M5.5 12.4A10.4 10.4 0 0 1 8.2 10.9M11.5 9.8a10.5 10.5 0 0 1 7 2.6M8.9 15.8a5 5 0 0 1 6.2 0M12 19h.01M3 3l18 18"/></svg>',safe:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5.1-3.3 8.5-8 10-4.7-1.5-8-4.9-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>',fast:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 5 13h6l-1 9 8.5-11h-6l1-9Z"/></svg>'};return icons[kind]||''}

async function settingsNotifications(){
 const ar=currentLang==='ar',state=await webNotificationState(),saved=(await getSetting('reminderLeadDays'))?.value;
 const leads=Array.isArray(saved)?saved.filter(x=>[30,15,7,3,1,0].includes(Number(x))).map(Number):[7,1,0];
 const queue=(await getSetting('driverReminderQueueStatus'))?.value||{},nativeQueue=window.TablohPlatform?.reminderQueue,queueAvailable=nativeQueue?.available()===true,background=(await getSetting('driverBackgroundReminders'))?.value===true,actual=queueAvailable&&background?await nativeQueue.status().catch(()=>null):null;
 const granted=state.permission==='granted',blocked=state.permission==='denied',available=state.supported&&state.permission!=='unsupported';
 const permissionLabel=!available?T('غير متاح','Unavailable'):granted?T('مسموح','Allowed'):blocked?T('غير مسموح','Blocked'):T('لم يُمنح بعد','Not granted');
 const pushPlugin=window.Capacitor?.Plugins?.TablohAppCore;
 const delivery=await pushPlugin?.updateNotificationStatus?.().catch(()=>null);
 const channelLabel=!delivery?.allowed?T('غير مسموحة','Blocked'):delivery.importance===0?T('متوقفة','Off'):delivery.importance<3?T('صامتة','Silent'):T('مسموحة','Allowed');
 const choices=[[30,T('٣٠ يومًا','30 days')],[15,T('١٥ يومًا','15 days')],[7,T('٧ أيام','7 days')],[3,T('٣ أيام','3 days')],[1,T('يوم واحد','1 day')],[0,T('يوم الاستحقاق','Due day')]];
 const openAdvanced=document.querySelector('.notification-settings-v5 details')?.open===true;
 shell(`${appHeader()}${moduleHeader(T('الإشعارات والتذكيرات','Notifications & reminders'),null)}<section class="settings-detail notification-settings-v5">
 <article class="settings-card notify-status-card"><header><h3>${T('إشعارات الجهاز','Device notifications')}</h3><span class="notify-state" data-state="${granted?'allowed':blocked?'blocked':'pending'}">${permissionLabel}</span></header>
 ${available&&!granted?(blocked?`<small>${state.mode==='native'?T('السماح من إعدادات إشعارات التطبيق في أندرويد.','Allow notifications from Android app settings.'):T('السماح من أذونات الموقع في المتصفح.','Allow notifications from site permissions.')}</small>`:`<button type="button" id="notificationDevicePermission" class="secondary">${T('السماح بالإشعارات','Allow notifications')}</button>`):''}
 ${delivery?`<div class="notify-row"><span><strong>${T('تنبيهات التحديثات','Update notifications')}</strong><small>${channelLabel}</small></span>${Number.isInteger(delivery.importance)&&typeof pushPlugin.openUpdateChannel==='function'?`<button type="button" class="secondary" id="updateChannel">${T('إعدادات التنبيهات','Notification settings')}</button>`:''}</div>`:''}</article>
 <article class="settings-card">
 <label class="notify-row notify-toggle"><span><strong>${T('تذكيرات الصيانة والمستندات','Maintenance & document reminders')}</strong></span><input type="checkbox" role="switch" id="notificationPermission" ${state.enabled?'checked':''}></label>
 <h3>${T('موعد التذكير','Reminder timing')}</h3>
 <small>${T('اختار قبل الاستحقاق بقد إيه. ينفع تختار أكتر من موعد.','Choose how far in advance. You can select more than one.')}</small>
 <div class="reminder-choice-grid">${choices.map(([value,label])=>`<label><input type="checkbox" value="${value}" ${leads.includes(value)?'checked':''}><span>${label}</span></label>`).join('')}</div>
 <button type="button" id="saveReminderLeads" class="primary">${T('حفظ المواعيد','Save timing')}</button>
 </article>
 <details class="settings-card clean-disclosure notify-advanced" ${openAdvanced?'open':''}><summary>${T('خيارات متقدمة','Advanced options')}</summary>
 <div class="notify-advanced-body">
 <button type="button" id="notificationTest" class="secondary" ${granted?'':'disabled'}>${T('إرسال إشعار تجريبي','Send a test notification')}</button>
 ${!granted?`<small>${T('اسمح بإشعارات الجهاز علشان تجرب الإرسال.','Allow device notifications to send a test.')}</small>`:''}
 <label class="notify-row notify-toggle"><span><strong>${T('جدولة التذكيرات في الخلفية','Schedule reminders in the background')}</strong><small>${queueAvailable?T('تجريبي؛ أندرويد ممكن يأخر التذكير.','Experimental; Android may delay delivery.'):T('غير متاح في النسخة دي.','Unavailable in this build.')}</small></span><input type="checkbox" role="switch" id="g3Background" ${background?'checked':''} ${queueAvailable?'':'disabled'}></label>
 <button id="g3Resync" type="button" class="secondary">${T('إعادة جدولة التذكيرات','Reschedule reminders')}</button>
 <details class="clean-disclosure notify-technical"><summary>${T('حالة الجدولة','Scheduling status')}</summary>
 ${actual?.lastRun?'<small>'+esc(T('آخر فحص: ','Last check: ')+new Date(actual.lastRun).toLocaleString(currentLang))+'</small>':''}
 <dl><div><dt>${T('الوضع','Mode')}</dt><dd>${esc(queue.mode||state.mode||'—')}</dd></div><div><dt>${T('المخطط','Planned')}</dt><dd>${Number.isFinite(queue.planned)?queue.planned:'—'}</dd></div><div><dt>${T('المجدول','Scheduled')}</dt><dd>${Number.isFinite(queue.scheduled)?queue.scheduled:'—'}</dd></div><div><dt>${T('آخر تحديث','Last update')}</dt><dd>${queue.updatedAt?date(queue.updatedAt):'—'}</dd></div></dl>
 ${delivery?.subscription?`<small>${delivery.subscription==='accepted'?T('اشتراك التحديثات مسجّل.','Update subscription registered.'):T('اشتراك التحديثات لسه مش مؤكّد.','Update subscription not yet confirmed.')}</small>`:''}
 </details></div></details>
 </section>`,'settings');
 document.getElementById('updateChannel')?.addEventListener('click',()=>pushPlugin.openUpdateChannel().catch(()=>toast(T('تعذر فتح إعدادات النظام','System settings unavailable'))));
 const scheduler=document.getElementById('g3Background');
 scheduler.onchange=async()=>{scheduler.disabled=true;try{await saveSetting('driverBackgroundReminders',scheduler.checked);await syncNativeReminders(null);await settingsNotifications()}catch{scheduler.disabled=false;toast(T('تعذر تعديل المجدول','Could not change scheduler'))}};
 document.getElementById('g3Resync').onclick=async()=>{await syncNativeReminders(null);await settingsNotifications()};
 document.getElementById('notificationDevicePermission')?.addEventListener('click',async()=>{await requestDeviceNotifications();await settingsNotifications()});
 const reminderToggle=document.getElementById('notificationPermission');
 reminderToggle.onchange=async()=>{reminderToggle.disabled=true;try{await setWebNotificationsEnabled(reminderToggle.checked);await settingsNotifications()}catch{reminderToggle.checked=state.enabled;reminderToggle.disabled=false;toast(T('تعذر حفظ التذكيرات','Could not save reminders'))}};
 document.getElementById('notificationTest').onclick=async()=>{const ok=await sendWebNotification({id:'manual-test-'+Date.now(),title:T('اختبار عَ التابلوه','3al-Tabloh test'),detail:T('ده إشعار تجريبي من عَ التابلوه.','This is a test notification from 3al-Tabloh.')},{force:true});toast(ok?T('تم إرسال طلب الاختبار','Test request sent'):T('تعذر الإرسال؛ راجع إذن الإشعارات','Could not send; check notification permission'))};
 document.getElementById('saveReminderLeads').onclick=async()=>{const values=[...document.querySelectorAll('.reminder-choice-grid input:checked')].map(x=>Number(x.value)).filter(x=>Number.isInteger(x)).sort((a,b)=>b-a);if(!values.length)return toast(T('اختر موعدًا واحدًا على الأقل','Choose at least one timing'));await saveSetting('reminderLeadDays',values);await syncNativeReminders(null);toast(T('تم حفظ مواعيد التذكير','Reminder timing saved'))};
}
function installOptionsScreen(source='settings',slide=onboardingIndex){let ar=currentLang==='ar',installed=pwaInstalled(),option=(kind,title,sub,key)=>`<button type="button" class="install-option ${kind==='web'?'primary-install':''} ${kind==='drive'?'drive-install':''}" data-install="${key}"><span class="install-brand-icon">${installBrandIcon(kind)}</span><span class="install-option-copy"><strong>${title}</strong><small>${sub}</small></span><i>${key==='web'?(installed?(ar?'مثبت بالفعل ✓':'Installed ✓'):'›'):(INSTALL_LINKS[key]?'›':(ar?'قريبا':'Soon'))}</i></button>`;app.innerHTML=`<main class="install-experience"><section class="install-experience-card"><div class="install-brand"><img src="assets/logo-horizontal.png" alt="3al-Tabloh"></div><header><h2>${ar?'خيارات التثبيت':'Install options'}</h2><p>${ar?'اختر الطريقة المناسبة لاستخدام عَ التابلوه على جهازك':'Choose the best way to use 3al-Tabloh on your device'}</p></header>${option('web',ar?'تثبيت كتطبيق ويب':'Install as a web app',installed?(ar?'التطبيق مثبت على هذا الجهاز':'App installed on this device'):(ar?'الأسرع • يعمل بدون إنترنت • لا يحتاج متجر':'Fast • works offline • no store required'),'web')}${option('play',ar?'Google Play':'Google Play',ar?'نسخة Android الرسمية':'Official Android version','playStore')}${option('app',ar?'App Store':'App Store',ar?'نسخة iPhone و iPad':'iPhone & iPad version','appStore')}${option('drive',ar?'Google Drive':'Google Drive',ar?'تحميل ملف APK مباشرة':'Direct APK download','googleDrive')}<button type="button" class="install-resume" id="installResume">${ar?'الاستئناف باستخدام المتصفح':'Continue in browser'}</button><div class="install-benefits"><span>${installFeatureIcon('offline')}<small>${ar?'يعمل بدون إنترنت':'Works offline'}</small></span><span>${installFeatureIcon('safe')}<small>${ar?'بياناتك محفوظة على جهازك':'Your data stays on device'}</small></span><span>${installFeatureIcon('fast')}<small>${ar?'تثبيت سريع وسهل':'Fast and easy install'}</small></span></div></section></main>`;finalizeUI();document.getElementById('installResume').onclick=()=>source==='onboarding'?welcome(slide):routePath('#/home');document.querySelectorAll('[data-install]').forEach(b=>b.onclick=async()=>{let k=b.dataset.install;if(k==='web')return runWebInstall();let u=INSTALL_LINKS[k];if(u)location.href=u;else installUnavailable(k)});window.addEventListener('tabloh-pwa-install-state',()=>installOptionsScreen(source,slide),{once:true})}
function settingsInstall(opts={}){
 if(window.TablohNativeApp!==true){
  if(typeof opts!=='object'||opts===null)opts={};
  return installOptionsScreen(opts.source||'settings',opts.slide??onboardingIndex);
 }
 const fromAbout=globalThis.location?.hash==='#/settings/install?from=about';
 // Old links still resolve, but the update controls are never a separate page.
 history.replaceState(history.state,'',fromAbout?'#/settings/about':'#/settings');
 const page=fromAbout?settingsAbout():showMore();
 return Promise.resolve(page).then(()=>openAppCoreUpdate());
}
// The task belongs to the app, not the disposable update sheet.
let appCoreUpdateTask=null;
function openAppCoreUpdate(approved=null){
 if(window.TablohNativeApp!==true||document.getElementById('settingsUpdate'))return;
 const update=window.TablohAppCoreUpdate;
 bottomSheet(approved?T('تحديث جديد متاح','New update available'):T('تحديث التطبيق','App update'),`<section class="settings-update" id="settingsUpdate" data-state="idle">
  <div class="settings-update-heading"><span class="settings-about-icon" aria-hidden="true">${drawerIcon('install')}</span><div><h3>${T('تحديث عَ التابلوه','Update 3al-Tabloh')}</h3><p>${T('نزّل وثبّت التحديث من نفس النافذة.','Download and install from this window.')}</p></div></div>
  <dl class="settings-update-versions"><div><dt>${T('الإصدار الحالي','Installed version')}</dt><dd><bdi>${esc(APP_VERSION)}</bdi></dd></div><div id="updateAvailable" hidden><dt>${T('الإصدار الجديد','New version')}</dt><dd><bdi id="updateVersion"></bdi></dd></div></dl>
  <div class="settings-update-progress" id="updateProgress" hidden><progress id="updateMeter" aria-label="${T('تقدم التنزيل','Download progress')}" dir="ltr"></progress><bdi id="updatePercent"></bdi></div>
  <p class="settings-update-size" id="updateBytes" hidden></p>
  <p class="settings-update-status" id="updateStatus" role="status" aria-atomic="true"></p>
  <div class="settings-update-actions"><button type="button" class="primary" id="updateAction"></button><button type="button" class="secondary" id="updateCheckAgain" hidden>${T('إعادة التحقق','Check again')}</button><button type="button" class="secondary" id="updateLater">${T('لاحقًا','Later')}</button></div>
 </section>`);
 document.getElementById('settingsUpdate')?.closest('.sheet-shade')?.classList.add('appcore-foreground-update','appcore-update-modal');
 const get=id=>document.getElementById(id);
 const view=get('settingsUpdate'),action=get('updateAction'),checkAgain=get('updateCheckAgain'),status=get('updateStatus'),available=get('updateAvailable'),version=get('updateVersion');
 const progress=get('updateProgress'),meter=get('updateMeter'),percent=get('updatePercent'),bytesLabel=get('updateBytes'),later=get('updateLater');
 let release=null,busy=false,tracking=0;
 const ongoing=s=>['downloading','waiting','verifying'].includes(s);
 const same=(a,b)=>!!a&&!!b&&['code','version','sha256','revision','size'].every(k=>a[k]===b[k]);
 const mib=n=>new Intl.NumberFormat(document.documentElement?.lang==='ar'?'ar-EG':'en',{maximumFractionDigits:2}).format(n/1048576)+' '+T('ميبي','MiB');
 function setBytes(n,total){
  if(!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(n)||n<0||n>total)return;
  const pct=Math.floor(100*n/total);
  bytesLabel.hidden=progress.hidden=false;meter.max=100;meter.value=pct;percent.textContent=pct+'%';
  bytesLabel.textContent=T(`${mib(n)} من ${mib(total)}`,`${mib(n)} of ${mib(total)}`);
 }
 function showSize(next){if(Number.isSafeInteger(next?.size)&&next.size>0){bytesLabel.hidden=false;bytesLabel.textContent=T('حجم التنزيل: ','Download size: ')+mib(next.size)}}
 function drawTransfer(info) {
  if(!view.isConnected||busy||!info)return;
  const state=info.status;
  if(Number.isSafeInteger(info.total)&&Number.isSafeInteger(info.downloaded)&&state!=='idle')setBytes(info.downloaded,info.total);
  if(state==='ready')stage('install',T('تثبيت التحديث','Install update'),install,T('تم التحقق من الملف. التحديث يتم فوق النسخة الحالية.','Update verified. Install it over your current version.'));
  else if(state==='verifying')stage('verifying',null,null,T('جارٍ التحقق من ملف التحديث…','Verifying the update…'));
  else if(state==='waiting')stage('waiting',null,null,T('انقطع الاتصال. بنحاول نكمّل التنزيل…','Connection interrupted. Resuming the download…'));
  else if(state==='downloading')stage('downloading',null,null,T('جارٍ تنزيل التحديث…','Downloading the update…'));
  else if(state==='failed'||state==='partial')stage('retry',T('استئناف التنزيل','Resume download'),download,T('لم يكتمل التنزيل أو لم ينجح التحقق. لم يُثبّت شيء.','The download or verification failed. Nothing was installed.'));
 }
 function sameTask(){return same(release,appCoreUpdateTask?.release)?appCoreUpdateTask:null}
 function track(){
  const tick=++tracking,selected=release;
  const poll=async()=>{
   if(!view.isConnected||tick!==tracking||release!==selected)return;
   const local=sameTask();
   let native=null;
   if(!local||ongoing(local.status)){try{native=await update.downloadStatus?.(selected)}catch{}}
   if(!view.isConnected||tick!==tracking||release!==selected)return;
   const current=sameTask();
   // The active JS job waits for its second release-policy check before showing Install.
   const info=current&&ongoing(current.status)
    ?(native&&ongoing(native.status)?native:current):current||native;
   drawTransfer(info);
   if(ongoing(info?.status))setTimeout(poll,400);
  };
  void poll();
 }

 const stage=(state,label=null,callback=null,detail='')=>{
  view.dataset.state=state;status.textContent=detail;action.hidden=label===null;
  action.textContent=label||'';action.onclick=callback;checkAgain.hidden=!['download','install','retry'].includes(state);
  later.textContent=ongoing(state)?T('كمّل في الخلفية','Continue in background'):T('لاحقًا','Later');
  view.toggleAttribute('aria-busy',busy);
 };
 async function run(task){
  if(busy||!view.isConnected)return;
  busy=true;action.disabled=checkAgain.disabled=true;
  try{await task()}finally{busy=false;action.disabled=checkAgain.disabled=false;view.removeAttribute('aria-busy')}
 }
 function showRelease(next){
  release=next;
  if(!release){stage('current',T('التحقق من جديد','Check again'),check,T('أنت على أحدث إصدار متاح.','You’re on the latest available version.'));return}
  version.textContent=release.version;available.hidden=false;
  if(release.sha256){showSize(release);stage('download',T('تنزيل التحديث','Download update'),download,T('سيتم التحقق من الملف قبل التثبيت.','The update will be verified before installation.'));track();return}
  stage('link',T('فتح صفحة التنزيل','Open download page'),()=>window.open(release.url,'_blank','noopener,noreferrer'),T('هذا الإصدار متاح من صفحة التنزيل.','This version is available from the download page.'));
 }
 function check(){return run(async()=>{
  release=null;tracking++;available.hidden=progress.hidden=bytesLabel.hidden=true;
  stage('checking',null,null,T('جارٍ التحقق من التحديث…','Checking for updates…'));
  try{showRelease(await (window.TablohAppCoreUpdate||update).check());
  }catch{stage('error',T('حاول مرة أخرى','Try again'),check,T('تعذر التحقق من التحديث. راجع اتصال الإنترنت وحاول تاني.','Could not check for updates. Check your connection and try again.'))}
  finally{setTimeout(()=>{if(view.isConnected&&release?.sha256&&!busy)track()},0)}
 })}
 function download(){
  if(busy||!view.isConnected||!release?.sha256)return;
  if(ongoing(appCoreUpdateTask?.status)){if(sameTask())track();return}
  const selected=release,task={release:selected,status:'downloading',downloaded:0,total:selected.size};
  appCoreUpdateTask=task;drawTransfer(task);track();
  void (async()=>{
   try{
    await update.download(release,(bytes,total)=>{
     if(!Number.isSafeInteger(bytes)||!Number.isSafeInteger(total)||total<=0||bytes<0||bytes>total)return;
     task.downloaded=bytes;task.total=total;task.status=bytes===total?'verifying':'downloading';
     if(sameTask()===task)drawTransfer(task);
    });
    task.status='ready';
   }catch{task.status='failed'}
   if(sameTask()===task)drawTransfer(task);
  })();
 }
 function install(){return run(async()=>{
  stage('installing',null,null,T('جارٍ فتح مثبت أندرويد…','Opening Android installer…'));
  try{
   const result=await update.install(release);
   stage('install',T('تثبيت التحديث','Install update'),install,result==='permission_required'
    ?T('اسمح بالتثبيت من هذا التطبيق في إعدادات أندرويد، ثم اضغط «تثبيت التحديث» مرة تانية.','Allow installation from this app in Android settings, then tap Install update again.')
    :T('تم فتح مثبت أندرويد. أكمل التثبيت من نافذة النظام.','Android installer opened. Continue in the system dialog.'));
  }catch{stage('install',T('إعادة محاولة التثبيت','Retry installation'),install,T('تعذر فتح المثبت. حاول تاني أو أعد التحقق من التحديث.','Could not open the installer. Try again or check for updates again.'))}
 })}
 checkAgain.onclick=check;
 later.onclick=()=>closeSheet();
 if(approved)showRelease(approved);else if(appCoreUpdateTask&&ongoing(appCoreUpdateTask.status))showRelease(appCoreUpdateTask.release);else void check();
}

const DRIVER_STORE='driverProfilesV1';
async function getDriverProfiles(){const row=await getSetting(DRIVER_STORE);return TablohCore.validateDrivers(row?.value??{version:1,drivers:[]})}
async function mutateDriverProfiles(edit,source=null){
 // Keep the original vehicle document and its historical costs. Copy the licence
 // and disable its old reminder in the same IndexedDB transaction, or abort both.
 const tx=db.transaction(source?['settings','documents']:['settings'],'readwrite');
 const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('driver-write-aborted'));tx.onerror=()=>reject(tx.error||Error('driver-write-failed'))});
 try{
  const settings=tx.objectStore('settings'),stored=await req(settings.get(DRIVER_STORE));
  const current=TablohCore.validateDrivers(stored?.value??{version:1,drivers:[]});
  let original=null;
  if(source){
   original=await req(tx.objectStore('documents').get(source.id));
   if(!original||!isCurrentDocument(original)||original.type!=='رخصة قيادة'||JSON.stringify(original)!==JSON.stringify(source))throw Error('driver-source-changed');
   if(current.drivers.some(x=>x.sourceDocumentId===source.id))throw Error('duplicate-driver-source');
  }
  const next=TablohCore.validateDrivers({version:1,drivers:edit(current.drivers,original)});
  settings.put({id:DRIVER_STORE,value:next,updatedAt:now()});
  if(original){const row={...original,reminderEnabled:false,driverProfileId:next.drivers.find(d=>d.sourceDocumentId===original.id).id,updatedAt:now()};TablohCore.validateRow('documents',row);tx.objectStore('documents').put(row)}
  await done;return next;
 }catch(e){try{tx.abort()}catch{}await done.catch(()=>{});throw e}
}
async function settingsDrivers(){
 const ar=currentLang==='ar',data=await getDriverProfiles(),vehicles=await all('vehicles'),docs=(await all('documents')).filter(x=>x.type==='رخصة قيادة'&&isCurrentDocument(x)&&!data.drivers.some(d=>d.sourceDocumentId===x.id));
 const panel=data.drivers.map((d,i)=>{
  const l=d.licence,st=TablohGarajPro.state(l,localDay()),prefs=TablohGarajPro.prefs(l);
  const reminder=prefs.enabled&&prefs.days.length?prefs.days.map(n=>n===0?T('يوم الانتهاء','Due day'):n===1?T('قبل بيوم','1 day before'):T('قبل ','')+num(n)+T(' أيام',' days before')).join(' · '):T('التذكيرات متوقفة','Reminders off');
  const state=st.days===null?T('بدون تاريخ','No expiry date'):st.days<0?T('منتهية','Expired'):st.days===0?T('تنتهي اليوم','Expires today'):T('متبقي ','Remaining ')+num(st.days)+T(' يوم',' days');
  const tone=st.days===null?'neutral':st.days<0?'expired':st.days<=30?'soon':'valid';
  const linked=vehicles.filter(v=>d.vehicleIds.includes(v.id)).map(v=>v.make+' '+v.model).join(' · ');
  return `<article class="settings-privacy-card settings-driver-card g3-driver">
   <header class="settings-driver-head"><div class="settings-control-title"><h3>${esc(d.name)}</h3></div><span class="settings-licence-status" data-tone="${tone}">${esc(state)}</span></header>
   <dl class="settings-driver-details"><div><dt>${T('رقم الرخصة','Licence number')}</dt><dd><bdi>${esc(l.number||'—')}</bdi></dd></div><div><dt>${T('تاريخ الانتهاء','Expiry date')}</dt><dd><bdi>${esc(l.expiryDate||'—')}</bdi></dd></div></dl>
   <div class="settings-driver-meta"><p class="settings-driver-reminder">${esc(reminder)}</p><p>${esc(linked||T('غير مرتبطة بمركبة','Not linked to a vehicle'))}</p></div>
   <div class="settings-account-actions"><button type="button" class="secondary" data-g3-edit="${i}">${T('تعديل','Edit')}</button><button type="button" class="secondary settings-driver-delete" data-g3-delete="${i}">${T('حذف','Delete')}</button></div>
  </article>`;
 }).join('');
 settingsBack(T('ملفات السائقين','Driver profiles'),`<section class="settings-data-stack settings-driver-list driver-settings-clean">
  <div class="settings-driver-overview"><strong>${data.drivers.length?T('السائقون','Drivers')+' · '+num(data.drivers.length):T('السائقون','Drivers')}</strong><button type="button" id="g3AddDriver" class="primary"><span aria-hidden="true">＋</span> ${T('إضافة سائق','Add driver')}</button></div>
  ${panel||`<div class="settings-privacy-card settings-driver-empty"><strong>${T('لسه مفيش ملفات سائقين','No driver profiles yet')}</strong><p>${T('احفظ بيانات الرخصة وحدّد تذكير التجديد.','Save licence details and set a renewal reminder.')}</p></div>`}
  ${docs.length?`<details class="settings-privacy-card settings-driver-import"><summary>${T('نقل رخصة مسجلة سابقًا','Move an existing licence')} <bdi>(${num(docs.length)})</bdi></summary><p>${T('المستند وتكاليفه هيفضلوا في سجل المركبة. لو أكدت النقل، التذكير القديم هيتوقف.','The original document and its costs stay in vehicle history. Confirming the move turns off its previous reminder.')}</p>${docs.map((d,i)=>`<button type="button" class="secondary" data-g3-import="${i}">${esc([vehicles.find(v=>v.id===d.vehicleId)?.make,d.number,d.expiryDate].filter(Boolean).join(' · ')||T('رخصة قيادة','Driving licence'))}</button>`).join('')}</details>`:''}
 </section>`);
 document.getElementById('g3AddDriver').onclick=()=>driverProfileForm(null,null,vehicles);
 document.querySelectorAll('[data-g3-edit]').forEach(b=>b.onclick=()=>driverProfileForm(data.drivers[Number(b.dataset.g3Edit)],null,vehicles));
 document.querySelectorAll('[data-g3-import]').forEach(b=>b.onclick=()=>driverProfileForm(null,docs[Number(b.dataset.g3Import)],vehicles));
 document.querySelectorAll('[data-g3-delete]').forEach(b=>b.onclick=async()=>{if(!confirm(T('حذف ملف السائق ورخصته؟ التذكير القديم المنقول لن يعود تلقائيًا.','Delete driver and licence? A migrated vehicle reminder will not resume automatically.')))return;b.disabled=true;try{const old=data.drivers[Number(b.dataset.g3Delete)];await mutateDriverProfiles(rows=>{if(!rows.some(x=>JSON.stringify(x)===JSON.stringify(old)))throw Error('driver-changed');return rows.filter(x=>x.id!==old.id)});void syncNativeReminders(null).catch(()=>{});await settingsDrivers()}catch{b.disabled=false;toast(T('تعذر الحذف','Delete failed'))}});
}
function driverProfileForm(existing,source,vehicles){
 const ar=currentLang==='ar',base=existing?.licence||source||{},prefs=TablohGarajPro.prefs(base),selected=existing?.vehicleIds||(source?[source.vehicleId]:[]);
 const title=existing?T('تعديل ملف السائق','Edit driver'):source?T('نقل رخصة مسجلة','Move an existing licence'):T('إضافة سائق','Add driver');
 bottomSheet(title,`<form id="g3DriverForm" class="form sheet-form driver-form-clean">
  <label>${T('اسم السائق','Driver name')}<input name="name" required maxlength="120" value="${esc(existing?.name||'')}"></label>
  <label>${T('رقم الرخصة','Licence number')}<input name="number" maxlength="200" value="${esc(base.number||'')}"></label>
  <div class="driver-form-dates">
   <label>${T('تاريخ الإصدار','Issue date')}<input name="issueDate" type="date" value="${esc(base.issueDate||'')}"></label>
   <label>${T('تاريخ الانتهاء','Expiry date')}<input name="expiryDate" type="date" value="${esc(base.expiryDate||'')}"></label>
  </div>
  ${TablohGarajProUI.docFields({...base,reminderEnabled:prefs.enabled,reminderLeadDays:prefs.days},ar)}
  <details class="driver-form-more clean-disclosure"><summary>${T('المركبات والمرفقات والملاحظات','Vehicles, attachments & notes')}</summary>
   ${vehicles.length?`<fieldset><legend>${T('ربط بالمركبات (اختياري)','Vehicle links (optional)')}</legend>${vehicles.map(v=>`<label class="gpro-check"><input type="checkbox" name="vehicleIds" value="${esc(v.id)}" ${selected.includes(v.id)?'checked':''}>${esc(v.make+' '+v.model)}</label>`).join('')}</fieldset>`:''}
   <div id="g3DriverAttachments"></div>
   <label>${T('ملاحظات','Notes')}<textarea name="notes" maxlength="2000">${esc(existing?.notes||'')}</textarea></label>
  </details>
  <button type="submit" class="primary">${T('حفظ السائق','Save driver')}</button>
 </form>`);

 const form=document.getElementById('g3DriverForm'),picker=attachmentPicker(document.getElementById('g3DriverAttachments'),base.attachments||[]);
 form.onsubmit=e=>guardSubmit(e,async()=>{if(!picker.ready())return toast(T('انتظر تجهيز المرفقات','Wait for attachments'));const f=new FormData(form);let leadDays;try{leadDays=TablohGarajPro.parseDays(f.get('reminderLeadDays'))}catch{return toast(T('أيام تذكير غير صحيحة','Invalid reminder days'))}
 const record={id:existing?.id||uid(),name:String(f.get('name')).trim(),notes:String(f.get('notes')),vehicleIds:f.getAll('vehicleIds'),licence:{number:String(f.get('number')).trim(),issueDate:String(f.get('issueDate')),expiryDate:String(f.get('expiryDate')),reminderEnabled:f.get('reminderEnabled')==='on',reminderLeadDays:leadDays,attachments:picker.values()}};
 if(source||existing?.sourceDocumentId)record.sourceDocumentId=source?.id||existing.sourceDocumentId;
 if(source&&!confirm(T('نسخ الرخصة وإيقاف تذكير سجل المركبة القديم؟ سيبقى السجل الأصلي محفوظًا.','Copy licence and disable the old vehicle reminder? The original record stays saved.')))return;
 if(!record.name)return toast(T('اكتب اسم السائق','Enter driver name'));
 if(record.licence.issueDate&&record.licence.expiryDate&&record.licence.issueDate>record.licence.expiryDate)return toast(T('تاريخ الانتهاء قبل تاريخ الإصدار','Expiry is before issue date'));
 try{await mutateDriverProfiles(rows=>{if(existing&&!rows.some(x=>JSON.stringify(x)===JSON.stringify(existing)))throw Error('driver-changed');return [...rows.filter(x=>x.id!==record.id),record]},source)}catch(error){return toast(error?.message==='duplicate-driver-licence'?T('رقم الرخصة مسجل لسائق آخر','Licence number belongs to another driver'):T('تعذر الحفظ: راجع البيانات والمرفقات.','Save failed: check details and attachments.'))}
 void syncNativeReminders(null).catch(()=>{});closeSheet();await settingsDrivers();toast(T('تم حفظ السائق','Driver saved'))
 });
}

function settingsUser(){return settingsBackup()}
async function settingsFuel(){
 const prices=await fuelPrices();
 const row=x=>`<label class="fuel-settings-row"><span><b>${fuelUnit(x)==='L'?fuelName(x):T('السعر','Price')}</b></span><div class="price-input"><input name="${x}" type="number" inputmode="decimal" step=".01" min="0" max="99999" placeholder="—" value="${prices[x]||''}" aria-label="${esc(T('سعر ','Price for ')+fuelName(x))}"><em>${T('ج','EGP')}/${fuelUnitLabel(fuelUnit(x))}</em></div></label>`;
 const group=(title,types)=>`<section class="panel fuel-settings-group"><h2>${title}</h2>${types.map(row).join('')}</section>`;
 settingsBack(T('أسعار الوقود والشحن','Fuel and charging prices'),`<section class="fuel-price-panel fuel-settings-compact">
  <p class="muted">${T('بالجنيه المصري. التعديل ما بيغيّرش السجلات القديمة.','In Egyptian pounds. Edits don’t change past records.')}</p>
  <form id="fuelSettings" class="fuel-settings fuel-settings-form">
   ${group(T('البنزين والسولار','Petrol & diesel'),FUEL_TYPES.filter(x=>fuelUnit(x)==='L'))}
   ${group(T('الغاز الطبيعي','Natural gas'),FUEL_TYPES.filter(x=>fuelUnit(x)==='m3'))}
   ${group(T('الشحن الكهربائي','Electric charging'),FUEL_TYPES.filter(x=>fuelUnit(x)==='kWh'))}
   <button type="submit" class="primary settings-save">${T('حفظ الأسعار','Save prices')}</button>
  </form>
 </section>`);
 const form=document.getElementById('fuelSettings'),dirty=new Set();
 for(const key of FUEL_TYPES)form.elements.namedItem(key).addEventListener('input',()=>dirty.add(key));
 const display=(values,preserveDirty)=>{for(const key of FUEL_TYPES)if(!preserveDirty||!dirty.has(key))form.elements.namedItem(key).value=values[key]||''};
 watchFuelPriceForm(form,values=>display(values,true));
 form.onsubmit=async e=>{
  e.preventDefault();
  const submit=form.querySelector('[type=submit],button'),changes={};
  for(const key of dirty){const value=Number(form.elements.namedItem(key).value);if(validFuelPrice(value))changes[key]=value}
  if(submit.disabled||!Object.keys(changes).length)return;
  submit.disabled=true;
  try{
   const result=await updateFuelPriceSettings({type:'manual',changes,editedAt:Date.now()});
   dirty.clear();display(result.values,false);toast(T('تم حفظ الأسعار','Prices saved'));
  }catch{toast(T('تعذر حفظ الأسعار، حاول تاني.','Could not save prices. Please try again.'))}
  finally{submit.disabled=false}
 };
}
function settingsLanguage(){let ar=currentLang==='ar';settingsBack(ar?'اللغة':'Language',`<div class="language-options"><button data-lang="ar" class="${currentLang==='ar'?'selected':''}"><b>ع</b><span><strong>العربية</strong><small>RTL</small></span><i>${currentLang==='ar'?'✓':''}</i></button><button data-lang="en" class="${currentLang==='en'?'selected':''}"><b>EN</b><span><strong>English</strong><small>LTR</small></span><i>${currentLang==='en'?'✓':''}</i></button></div>`);document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{currentLang=b.dataset.lang;localStorage.setItem('3at-lang',currentLang);if(window.TablohNativeApp===true)Promise.resolve(window.Capacitor?.Plugins?.TablohAppCore?.updateNoticeLanguage?.({language:currentLang})).catch(()=>{});applyLocale();settingsLanguage()})}
const accountRegistryModule=()=>import(new URL('assets/appcore-registered-accounts.mjs',document.baseURI).href);
let googleRegistryEpoch=0;
const googleWebStates=new WeakMap();
function queueGoogleAccountRegistration({credential,profile,appAccountSignIn,epoch},loadRegistry=accountRegistryModule){
 if(appAccountSignIn!==true||profile.emailVerified!==true||!profile.email)return;
 const isCurrent=()=>googleRegistryEpoch===epoch&&uiGoogleProfile?.sub===profile.sub&&uiGoogleProfile?.linkedAt===profile.linkedAt;
 void Promise.resolve().then(async()=>{
  if(!isCurrent())return;
  const registry=await loadRegistry();
  if(!isCurrent())return;
  await registry.executeRegisteredAccountAction({action:'app-account-sign-in',credential,sub:profile.sub,email:profile.email,isCurrent});
 }).catch(()=>{}); // Account support registration must not block sign-in or Drive.
}
function mountGoogleAccountNotice(element,{fromSettings=false,inline=false}={}){
 if(element.previousElementSibling?.classList.contains('google-privacy-choice'))return;
 const box=document.createElement('div');box.className='google-privacy-choice';
 box.innerHTML=`<p>${T('أنشئ حساب عَ التابلوه أو سجّل الدخول باستخدام Google. نستخدم اسمك وبريدك للتعرّف على حسابك وتقديم الدعم. ربط Drive اختياري وإذنه منفصل.','Create or sign in to your 3al-Tabloh account with Google. We use your name and email to identify your account and provide support. Drive is optional and requires separate permission.')} <a href="privacy/">${T('سياسة الخصوصية','Privacy policy')}</a></p>`;
 box.querySelector('a').addEventListener('click',()=>sessionStorage.setItem('3at-legal-return',JSON.stringify({url:location.href,mode:inline?'login':'route',slide:onboardingIndex,fromSettings})));
 element.before(box);
}
async function settingsBackup(){
 const gp=(await getSetting('googleProfile'))?.value||null;
 const last=gp?(await getSetting('lastDriveBackup'))?.value||null:null;
 uiGoogleProfile=gp;
 const icon=(name)=>`<span class="settings-about-icon" aria-hidden="true">${drawerIcon(name)}</span>`;
 const section=(name,title)=>`<div class="settings-control-title">${icon(name)}<h2>${title}</h2></div>`;
 settingsBack(T('الحساب والنسخ الاحتياطي','Account & backups'),`<section class="settings-data-stack settings-account account-settings-clean">
  <article class="settings-privacy-card">
   <div class="settings-control-title">${gp?.picture?`<img class="settings-account-avatar" src="${esc(gp.picture)}" alt="">`:icon('user')}<div>
    <h2>${gp?esc(gp.name||'Google'):T('مستخدم محلي','Local user')}</h2>
    <p class="settings-account-meta">${gp?esc(gp.email||T('حساب Google مرتبط','Google account linked')):T('بياناتك محفوظة على الجهاز.','Your data is stored on this device.')}</p>
   </div></div>
   <div class="settings-account-actions"><button type="button" id="${gp?'accountLogout':'accountLogin'}" class="${gp?'secondary':'primary'}">${gp?T('تسجيل الخروج','Sign out'):T('الدخول باستخدام Google','Sign in with Google')}</button><a href="privacy/" data-legal-link>${T('سياسة الخصوصية','Privacy policy')}</a></div>
  </article>
  <article class="settings-privacy-card">
   ${section('documents',T('النسخ المحلي','Local backup'))}
   <p>${T('النسخة العادية مش مشفّرة. استخدم التصدير المشفّر لو هتشارك الملف.','Plain backups are not encrypted. Use encrypted export if you share the file.')}</p>
   <div class="settings-account-actions"><button type="button" id="export" class="primary">${T('تصدير نسخة','Export backup')}</button><label class="secondary filelabel">${T('استيراد نسخة','Import backup')}<input id="import" class="hidden" type="file" accept="application/json"></label></div>
   <div class="settings-account-actions"><button type="button" id="exportEncrypted" class="secondary">${T('تصدير مشفّر','Encrypted export')}</button><a href="#/module/transfer">${T('نقل مشفّر بين جهازين','Encrypted device transfer')}</a></div>
  </article>
  <article class="settings-privacy-card">
   ${section('backup','Google Drive')}
   ${gp?`<p>${T('إذن Drive منفصل عن تسجيل الدخول.','Drive access is separate from sign-in.')}</p>
    ${last?`<p>${T('آخر نسخة: ','Last backup: ')}${esc(date(last.modifiedTime||last.createdAt))}</p>`:''}
    <div class="settings-account-actions"><button type="button" id="driveBackup" class="primary">${T('نسخ إلى Drive','Back up to Drive')}</button><button type="button" id="driveRestore" class="secondary">${T('استعادة من Drive','Restore from Drive')}</button>
    <button type="button" id="driveSync" class="secondary">${T('مزامنة الآن','Sync now')}</button></div><p>${T('المزامنة يدوية، والتعارضات بتراجعها قبل التغيير. النسخ السابقة بتفضل محفوظة.','Sync is manual with conflict review. Earlier backups are kept.')}</p>`
   :`<p>${T('سجّل الدخول لاستخدام Drive. النسخ المحلي متاح من غير حساب.','Sign in to use Drive. Local backups work without an account.')}</p>`}
  </article>
  <details class="settings-privacy-card settings-account-storage clean-disclosure"><summary>${T('التخزين على الجهاز','Device storage')}</summary>
   <p>${T('تغيير حساب Google ما بيغيّرش العربيات والبيانات على الجهاز.','Changing Google accounts does not switch local vehicles or data.')}</p>
   <p id="storageEstimate"></p><button type="button" id="persistStorage" class="secondary">${T('طلب الاحتفاظ بالبيانات','Request persistent storage')}</button>
  </details>
 </section>`);
 if(navigator.storage?.estimate)navigator.storage.estimate().then(s=>document.getElementById('storageEstimate')?.append(T('المستخدم: ','Used: ')+num((s.usage||0)/1048576)+' MB / '+num((s.quota||0)/1048576)+' MB')).catch(()=>{});
 document.getElementById('persistStorage').onclick=async()=>toast(await navigator.storage?.persist?.()?T('تم تفعيل الاحتفاظ بالبيانات','Persistent storage granted'):T('المتصفح لم يمنح الاحتفاظ الدائم؛ احتفظ بنسخة احتياطية','Browser did not grant persistent storage; keep a backup'));
 document.getElementById('exportEncrypted').onclick=exportEncryptedBackup;
 document.getElementById('export').onclick=exportBackup;
 document.getElementById('import').onchange=importBackup;
 if(gp){
  document.getElementById('accountLogout').onclick=openGoogleSignOutChoices;
  document.getElementById('driveBackup').onclick=driveBackup;
  document.getElementById('driveRestore').onclick=driveRestore;
  document.getElementById('driveSync').onclick=driveSynchronize;
 }else document.getElementById('accountLogin').onclick=()=>googleSignIn({fromSettings:true});
 bindLegalLinks();
}

function chatKey(create=false){let token=localStorage.getItem("3at-chat-device-v1");if(!token&&create){token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");localStorage.setItem("3at-chat-device-v1",token);}return /^[A-Za-z0-9_-]{43}$/.test(token||"")?token:null;}

function chatEndpoint(){
 if(location.protocol!=="https:")return null;
 const native=window.TablohNativeApp===true||window.Capacitor?.isNativePlatform?.()===true;
 if(!native)return location.origin==="https://al-tabloh.web.app"?"https://tabloh-chat.dr-karimelshenawy.workers.dev":null;
 const configured=document.querySelector('meta[name="tabloh-chat-origin"]')?.content;
 try{const u=new URL(configured);return u.protocol==="https:"&&u.origin===configured&&u.hostname!=="localhost"?u.origin:null;}catch{return null;}
}
function chatAvailable(){return !!chatEndpoint();}

async function chatRequest(token,action,body={}){
 if(!chatAvailable()||!token)throw Error("chat-unavailable");
 const response=await fetch(chatEndpoint()+"/tabloh-chat-api/"+action,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!response.ok||!response.headers.get("content-type")?.includes("application/json"))throw Error("chat-unavailable");
 return response.json();
}

let chatUploadPlugin;
function chatNativeUpload(){const c=window.Capacitor;if(!c?.isNativePlatform?.())return null;return c.Plugins?.TablohChatUpload||(c.isPluginAvailable?.("TablohChatUpload")&&c.registerPlugin?chatUploadPlugin||(chatUploadPlugin=c.registerPlugin("TablohChatUpload")):null);}
async function chatClearUpload(){const native=chatNativeUpload();if(native?.clear)await native.clear();}
async function chatForget(){
 const token=chatKey();localStorage.removeItem("3at-chat-auto-v1");try{await chatClearUpload();}catch{}
 if(!token)return;
 localStorage.removeItem("3at-chat-auto-v1");
 localStorage.removeItem("3at-chat-device-v1");
 try{await chatRequest(token,"revoke");}catch{alert(T("تعذر إلغاء الربط على الخادم. أرسل /unlink في بوت Tabloh Chat لحذف البيانات المتزامنة؛ تنتهي صلاحية النسخة بعد 7 أيام كحد أقصى.","Remote unlink failed. Send /unlink in Tabloh Chat to delete synced data; the snapshot expires within 7 days."));}
}

async function chatProjection(vehicleId=null){
 const capturedAt=new Date().toISOString();const v=vehicleId?await req(store("vehicles").get(vehicleId)):await activeVehicle();if(!v)throw Error("chat-no-vehicle");
 const [fuels,maint,exp,docs,inc]=await dataServices.vehicleRows(v.id,["fuelEntries","maintenanceEntries","expenseEntries","documents","incidents"]);
 const label=[v.make,v.model,v.year].filter(Boolean).join(" ").slice(0,120);
 const m=maint.filter(x=>!["planned","fulfilled","generated"].includes(x.status));
 const finance=TablohCore.finance({fuels,maint:m,exp,docs,inc});
 const amount=n=>Number.isFinite(n)?n.toFixed(2)+" EGP":"—";
 const reports={vehicles:label+" (المركبة التي تمت مشاركتها فقط)",status:label+"\nقراءة العداد: "+Number(v.currentOdometer||0)+" كم",maintenance:"عدد سجلات الصيانة المنفذة: "+m.length+"\nالتكلفة المسجلة: "+amount(finance.maintenance),fuel:"عدد عمليات الوقود/الشحن: "+fuels.length+"\nالتكلفة المسجلة: "+amount(finance.fuel),expenses:"المصروفات الأخرى: "+amount(finance.expenses)+"\nإجمالي التكاليف المسجلة: "+amount(finance.total),reports:"إجمالي تكاليف المركبة المسجلة: "+amount(finance.total)+"\nوقود: "+amount(finance.fuel)+"\nصيانة: "+amount(finance.maintenance)+"\nمصروفات أخرى: "+amount(finance.expenses)+"\nمستندات وحوادث: "+amount(finance.documents+finance.incidents)};
 // Only aggregate alerts; no driver names, locations, vehicle identifiers from documents or raw OBD.
 const alerts=(await notificationEngine(v)).filter(a=>a.action!=="driver-docs");
 reports.alerts="عدد التنبيهات المسجلة: "+alerts.length+"\nعاجلة أو متأخرة: "+alerts.filter(a=>["urgent","overdue"].includes(a.severity)).length;
 const urgent=alerts.filter(a=>["urgent","overdue"].includes(a.severity)).length;
 try{const journal=(await getSetting("tripJournal:"+v.id))?.value;const checked=globalThis.TablohTripsCore.validateJournal(journal,v.id);if(!checked.invalidCount){const sum=globalThis.TablohTripsCore.summary(checked.entries);reports.trips="الرحلات اليدوية المسجلة: "+sum.count+"\nالمسافة من العداد: "+sum.confirmedKm+" كم\nالمسافة التقديرية: "+sum.estimatedKm+" كم\nرحلات بلا مسافة: "+sum.unknownCount;}}catch{}
 try{const inspections=await globalThis.TablohObdProfiles.listInspections(v.id);const latest=inspections[0];if(latest&&Number.isSafeInteger(latest.at)&&latest.at<=Date.now()){const modes=[["storedDtc","أعطال محفوظة"],["pendingDtc","أعطال معلقة"],["permanentDtc","أعطال دائمة"]];reports.diagnostics="آخر فحص محفوظ: "+new Date(latest.at).toISOString()+"\n"+modes.map(([k,title])=>title+": "+(Array.isArray(latest[k])?(latest[k].length?latest[k].slice(0,20).join(" "):"لا توجد أكواد في القراءة"):"لم تُقرأ")+(latest.dtcEvidence?.[k]?.partial?" (قراءة جزئية)":"")).join("\n")+"\nليس فحصاً حياً ولا تأكيداً لسلامة المركبة.";}}catch{}
 return {vehicleId:v.id,label,reports,urgent,capturedAt};
}

let chatAutoBusy=false,chatAutoLast=0,chatAutoFailed=false;
function chatAutoConsent(){try{const c=JSON.parse(localStorage.getItem("3at-chat-auto-v1")||"null");return c&&c.token===chatKey()&&typeof c.vehicleId==="string"&&c.vehicleId&&/^[A-Za-z0-9_-]{32}$/.test(c.autoId||"")?c:null;}catch{return null;}}
async function chatAutoSync(closing=false,recovery=false){
 if(chatAutoBusy||!db||!chatAvailable()||(!closing&&document.visibilityState!=="visible"))return;
 const c=chatAutoConsent();if(!c||(!closing&&!recovery&&Date.now()-chatAutoLast<300000))return;
 chatAutoBusy=true;chatAutoLast=Date.now();
 try{
  const projection=await chatProjection(c.vehicleId),current=chatAutoConsent();
  if(current?.token!==c.token||current?.autoId!==c.autoId)return;
  const payload={...projection,autoId:c.autoId},native=chatNativeUpload();
  if(native?.stage){await native.stage({origin:chatEndpoint(),token:c.token,projection:payload});chatAutoFailed=false;}
  else if(navigator.onLine&&!closing&&document.visibilityState==="visible"){await chatRequest(c.token,"sync",payload);chatAutoFailed=false;}
  else if(!closing)chatAutoFailed=true;
 }catch{chatAutoFailed=true;}finally{chatAutoBusy=false;}
}
if(globalThis.TablohServiceRecovery)TablohServiceRecovery.online.register("chat-sync",{allowed:()=>!!chatAutoConsent()&&!!db&&chatAvailable()&&!chatAutoBusy&&document.visibilityState==="visible"&&(chatAutoFailed||Date.now()-chatAutoLast>=300000),run:()=>chatAutoSync(false,true)});
else window.addEventListener("online",()=>void chatAutoSync());
document.addEventListener("visibilitychange",()=>void chatAutoSync(document.visibilityState==="hidden"&&!!chatNativeUpload()));
setInterval(()=>void chatAutoSync(),300000);

async function settingsTablohChat(){
 const available=chatAvailable(),token=chatKey();
 settingsBack("Tabloh Chat",`<section class="settings-data-stack chat-settings-clean">
 <article class="settings-privacy-card">
  <div class="settings-control-title"><span class="settings-about-icon" aria-hidden="true">${TablohGarajProUI.semanticIcon('telegram')}</span><h2 dir="ltr">@TablohChatBot</h2></div>
  <p>${T("الربط اختياري. بيتشارك ملخص المركبة المختارة فقط عند المزامنة، من غير المستندات أو النسخ الاحتياطية أو بيانات دخول Google.","Linking is optional. Sync shares only a summary of the selected vehicle, not documents, backups or Google credentials.")}</p>
  <details class="clean-disclosure chat-info"><summary>${T("إيه اللي بيتشارك؟","What gets shared?")}</summary>
   <p>${T("الملخص يشمل إجمالي الرحلات وأكواد آخر فحص OBD. محادثات البوت مش مشفرة من طرف لطرف. البيانات المشتركة بتنتهي بعد ٧ أيام من غير مزامنة، وإلغاء الربط ما بيمسحش الرسائل القديمة من تليجرام.","Summaries include trip totals and last OBD codes. Bot chats are not end-to-end encrypted. Shared data expires after 7 days without sync, and unlinking does not erase Telegram messages.")}</p>
  </details>
  <p id="tablohChatState" role="status"></p>
  <div class="settings-account-actions"><button type="button" class="primary" id="chatStart">${T("بدء الربط","Start linking")}</button><button type="button" class="secondary" id="chatCheck">${T("تحقق من الربط","Check link")}</button></div>
  <a id="chatOpen" target="_blank" rel="noopener noreferrer" hidden>${T("افتح البوت وأرسل Start","Open bot and press Start")}</a>
  <div id="chatApprove" hidden><p id="chatActor"></p><label><input id="chatWrite" type="checkbox"> ${T("السماح بطلب تسجيل المصروفات","Allow expense requests")}</label><button type="button" class="primary" id="chatConfirm">${T("تأكيد الحساب بعد مطابقته","Confirm matching account")}</button></div>
 </article>
 <article class="settings-privacy-card">
  <h2>${T("المزامنة والطلبات","Sync & requests")}</h2>
  <p id="chatAutoState"></p>
  <div class="settings-account-actions"><button type="button" class="secondary" id="chatSync">${T("مزامنة ملخص المركبة","Sync vehicle summary")}</button><button type="button" class="secondary" id="chatPending">${T("مراجعة طلبات التسجيل","Review write requests")}</button></div>
  <details class="clean-disclosure chat-info"><summary>${T("المزامنة التلقائية","Automatic sync")}</summary>
   <p>${T("اختيارية للمركبة اللي وافقت عليها. أندرويد ممكن يكمل إرسال ملخص جاهز بعد إغلاق التطبيق، من غير قراءة سجلات جديدة.","Optional for the approved vehicle. Android can send a previously captured summary after the app closes without reading new records.")}</p>
   <div class="settings-account-actions"><button type="button" id="chatAuto" class="secondary">${T("تفعيل للمركبة الحالية","Enable for current vehicle")}</button><button type="button" id="chatAutoOff" class="secondary">${T("إيقاف المزامنة التلقائية","Stop automatic sync")}</button></div>
  </details>
 </article>
 <details class="settings-privacy-card clean-disclosure chat-settings-fold"><summary>${T("الصلاحيات والتنبيهات والتقارير","Permissions, alerts & reports")}</summary>
  <div class="chat-choices">
   <label><input type="checkbox" id="chatNotice"> ${T("تنبيه عند تغيّر عدد التنبيهات العاجلة","Notify on changed urgent alert count")}</label>
   <label><input type="checkbox" id="chatServiceWrite"> ${T("السماح بطلب تسجيل الوقود والإصلاحات","Allow fuel and repair requests")}</label>
   <label><input type="checkbox" id="chatExpenseWrite"> ${T("السماح بطلب تسجيل المصروفات","Allow expense requests")}</label>
   <label>${T("التقرير المجدول (توقيت القاهرة)","Scheduled summary (Cairo time)")}<select id="chatDigest"><option value="off">${T("متوقف","Off")}</option><option value="daily">${T("يومي","Daily")}</option><option value="weekly">${T("أسبوعي يوم الجمعة","Weekly on Friday")}</option></select></label>
   <label>${T("ساعة الإرسال (0–23)","Delivery hour (0–23)")}<input id="chatDigestHour" type="number" min="0" max="23" step="1" value="9"></label>
   <p>${T("التقرير بيبعت آخر ملخص لو اتزامن خلال ٤٨ ساعة، حتى لو التطبيق مقفول. مش إجمالي مصروفات اليوم أو الأسبوع.","Reports send the last summary if synced within 48 hours, even when closed. They are not daily or weekly spending totals.")}</p>
   <button type="button" id="chatNoticeSave" class="secondary">${T("حفظ التفضيلات","Save preferences")}</button>
  </div>
 </details>
 <details class="settings-privacy-card clean-disclosure chat-settings-fold"><summary>${T("الأجهزة وإلغاء الربط","Devices & unlinking")}</summary>
  <div class="chat-choices">
   <p>${T("جهاز أساسي واحد للمزامنة والحفظ، وحتى ٣ للقراءة. النقل يلغي الأجهزة القديمة ويحذف الملخص السابق ويتطلب تأكيد الجهاز الأساسي.","One primary device for sync and writes; up to three read-only devices. Transfer revokes old devices and clears the previous summary with primary confirmation.")}</p>
   <div class="settings-account-actions"><button type="button" id="chatDeviceInvite" class="secondary">${T("دعوة جهاز للقراءة","Invite read-only device")}</button><button type="button" id="chatDeviceTransfer" class="secondary">${T("نقل الجهاز الأساسي","Transfer primary device")}</button><button type="button" id="chatDeviceClaim" class="secondary">${T("إدخال رمز الدعوة","Enter invite code")}</button><button type="button" id="chatDeviceConfirm" class="secondary">${T("تأكيد الجهاز الجديد","Confirm new device")}</button><button type="button" id="chatDeviceOthers" class="secondary">${T("إلغاء الأجهزة الإضافية","Revoke other devices")}</button><button type="button" id="chatDeviceSummary" class="secondary">${T("عرض آخر ملخص","View last summary")}</button></div>
   <pre id="chatDeviceOutput" aria-live="polite"></pre>
   <button type="button" class="secondary settings-driver-delete" id="chatRevoke">${T("إلغاء الربط وحذف بيانات الخادم","Unlink and remove server data")}</button>
  </div>
 </details>
 </section>`);

 const el=id=>document.getElementById(id),panel=el("tablohChatState");let actor=null,busy=false;
 const msg=s=>{if(panel?.isConnected)panel.textContent=s;};
 const work=fn=>async()=>{if(busy||!panel?.isConnected)return;busy=true;try{await fn();}catch{msg(T("الخدمة غير متاحة أو العملية لم تكتمل. لم يتم تأكيد أي تغيير.","Service unavailable or action incomplete. No change confirmed."));}finally{busy=false;}};
 const current=k=>{if(!panel.isConnected||chatKey()!==k)throw Error("chat-context-changed");};
 if(!available){msg(T("الربط غير متاح على هذه النسخة حتى تهيئة عنوان الخادم الآمن. تطبيقك يعمل كالمعتاد.","Linking is unavailable in this build until a secure server is configured. Your app works normally."));for(const id of ["chatStart","chatCheck","chatConfirm","chatSync","chatPending","chatRevoke","chatAuto","chatAutoOff","chatNoticeSave","chatDeviceInvite","chatDeviceTransfer","chatDeviceClaim","chatDeviceConfirm","chatDeviceOthers","chatDeviceSummary"])el(id).disabled=true;return;}
 msg(token?T("تحقق من حالة الربط قبل المزامنة.","Check the link before syncing."):T("غير مرتبط.","Not linked."));
 const deviceOutput=el("chatDeviceOutput");let deviceFingerprint=null;
 const showDevice=async mode=>{const k=chatKey(),r=await chatRequest(k,"device-invite",{mode});current(k);deviceOutput.textContent=T("رمز صالح لعشر دقائق، أدخله على الجهاز الجديد: ","Ten-minute code, enter it on the new device: ")+"\n"+r.code;};
 el("chatDeviceInvite").onclick=work(()=>showDevice("secondary"));
 el("chatDeviceTransfer").onclick=work(async()=>{if(confirm(T("نقل مسؤولية المزامنة سيوقف الأجهزة القديمة. هل تريد إصدار رمز النقل؟","Transfer will revoke old devices. Issue transfer code?")))await showDevice("transfer");});
 el("chatDeviceClaim").onclick=work(async()=>{const code=prompt(T("رمز دعوة الجهاز","Device invite code"));if(code===null||!/^[A-Za-z0-9_-]{43}$/.test(code))return;const k=chatKey(true),r=await chatRequest(k,"device-claim",{code});current(k);deviceOutput.textContent=T("طابق البصمة على الجهاز الأساسي ثم أكد: ","Match this fingerprint on the primary device, then confirm: ")+r.deviceFingerprint;});
 el("chatDeviceConfirm").onclick=work(async()=>{const k=chatKey(),r=await chatRequest(k,"status");current(k);if(!r.deviceClaim)throw Error("no-device-claim");if(!confirm(T("طابق بصمة الجهاز الجديد قبل التأكيد: ","Match the new device fingerprint before confirming: ")+r.deviceClaim))return;const result=await chatRequest(k,"device-confirm",{fingerprint:r.deviceClaim});current(k);deviceOutput.textContent=T("تم تأكيد الجهاز الجديد.","New device confirmed.");if(result.mode==="transfer"){localStorage.removeItem("3at-chat-auto-v1");try{await chatClearUpload();}catch{}localStorage.removeItem("3at-chat-device-v1");msg(T("تم نقل الربط للجهاز الجديد؛ هذا الجهاز غير مرتبط.","Link transferred; this device is unlinked."));showAuto();}});
 el("chatDeviceOthers").onclick=work(async()=>{if(!confirm(T("إلغاء ربط الأجهزة الإضافية؟","Revoke other devices?")))return;const k=chatKey();await chatRequest(k,"device-revoke-others");current(k);deviceOutput.textContent=T("تم إلغاء الأجهزة الإضافية.","Other devices revoked.");});
 el("chatDeviceSummary").onclick=work(async()=>{const k=chatKey(),r=await chatRequest(k,"device-summary");current(k);deviceOutput.textContent=r.syncedAt?Object.values(r.reports||{}).filter(x=>typeof x==="string").join("\n\n")+"\n"+T("آخر مزامنة: ","Last sync: ")+r.syncedAt:T("لا توجد بيانات متزامنة.","No synced data.");});
 const showAuto=()=>{el("chatAutoState").textContent=chatAutoConsent()?T("المزامنة التلقائية مفعلة للمركبة التي وافقت عليها.","Auto sync enabled for the approved vehicle."):T("المزامنة التلقائية متوقفة.","Auto sync off.");};showAuto();
 el("chatAuto").onclick=work(async()=>{const k=chatKey(),projection=await chatProjection();current(k);const r=await chatRequest(k,"status");current(k);if(!r.linked||r.role!=="primary")throw Error("chat-link");if(!confirm(T("مشاركة ملخص هذه المركبة تلقائياً أثناء فتح التطبيق؟ ","Automatically share this vehicle summary while the app is open? ")+projection.label))return;current(k);await chatRequest(k,"sync",projection);current(k);const policy=await chatRequest(k,"auto-policy",{vehicleId:projection.vehicleId});current(k);if(!/^[A-Za-z0-9_-]{32}$/.test(policy.id||""))throw Error("chat-auto-policy");await chatClearUpload();localStorage.setItem("3at-chat-auto-v1",JSON.stringify({token:k,vehicleId:projection.vehicleId,autoId:policy.id}));chatAutoLast=0;showAuto();void chatAutoSync();});
 el("chatAutoOff").onclick=work(async()=>{localStorage.removeItem("3at-chat-auto-v1");showAuto();await chatClearUpload();const k=chatKey();if(k)await chatRequest(k,"auto-policy",{vehicleId:null});msg(T("تم إيقاف المزامنة التلقائية.","Auto sync disabled."));});
 el("chatNoticeSave").onclick=work(async()=>{const k=chatKey(),hour=el("chatDigestHour").valueAsNumber;if(!Number.isInteger(hour)||hour<0||hour>23)throw Error("invalid-hour");const r=await chatRequest(k,"preferences",{notify:el("chatNotice").checked,serviceWrite:el("chatServiceWrite").checked,write:el("chatExpenseWrite").checked,digest:el("chatDigest").value,digestHour:hour});current(k);msg(T("تم حفظ التفضيلات.","Preferences saved."));});
 el("chatStart").onclick=work(async()=>{if(!confirm(T("هل توافق على الربط الاختياري لهذا الجهاز؟","Allow this optional device link?")))return;const k=chatKey(true),r=await chatRequest(k,"start");current(k);if(!/^[A-Za-z0-9_-]{43}$/.test(r.code))throw Error("chat-invalid-code");el("chatOpen").href="https://t.me/TablohChatBot?start="+r.code;el("chatOpen").hidden=false;el("chatApprove").hidden=true;msg(T("افتح رابط البوت خلال 10 دقائق ثم ارجع للتحقق.","Open the bot within 10 minutes, then check the link."));});
 el("chatCheck").onclick=work(async()=>{const k=chatKey(),r=await chatRequest(k,"status");current(k);actor=r.claimed?r.actorId:null;const primary=r.role==="primary";for(const id of ["chatSync","chatPending","chatAuto","chatNoticeSave","chatDeviceInvite","chatDeviceTransfer","chatDeviceConfirm","chatDeviceOthers"])el(id).disabled=!primary;el("chatStart").disabled=r.linked||r.role==="pending";if(r.role==="pending")deviceOutput.textContent=T("بانتظار تأكيد الجهاز الأساسي: ","Awaiting primary device confirmation: ")+r.deviceFingerprint;else if(r.role==="secondary"){localStorage.removeItem("3at-chat-auto-v1");showAuto();deviceOutput.textContent=T("جهاز مرتبط للقراءة فقط.","Linked read-only device.");}el("chatNotice").checked=r.notify===true;el("chatServiceWrite").checked=r.serviceWrite===true;el("chatExpenseWrite").checked=r.write===true;el("chatDigest").value=r.digest||"off";el("chatDigestHour").value=String(r.digestHour??9);el("chatApprove").hidden=!actor;el("chatActor").textContent=actor?T("طابق الرقم الذي عرضه البوت: ","Match the ID shown by the bot: ")+actor:"";msg(r.linked?(r.role==="secondary"?T("مرتبط للقراءة فقط.","Linked read-only."):T("مرتبط. يمكنك المزامنة الآن.","Linked. You can sync now.")):actor?T("بانتظار تأكيدك.","Awaiting your confirmation."):T("لم يتم تأكيد الربط.","Not linked yet."));});
 el("chatConfirm").onclick=work(async()=>{if(!actor||!confirm(T("هل طابقت رقم الحساب مع الرقم المعروض في البوت؟","Does this ID match the one shown in the bot?")))return;const k=chatKey(),r=await chatRequest(k,"confirm",{actorId:actor,write:el("chatWrite").checked,serviceWrite:el("chatServiceWrite").checked});current(k);if(!r.linked)throw Error("chat-confirm");el("chatExpenseWrite").checked=el("chatWrite").checked;el("chatApprove").hidden=true;el("chatOpen").hidden=true;msg(T("تم الربط. شارك ملخص المركبة عند رغبتك.","Linked. Share a vehicle summary when ready."));});
 el("chatSync").onclick=work(async()=>{const k=chatKey(),projection=await chatProjection();current(k);if(!confirm(T("مشاركة ملخص المركبة التالية؟ ","Share the following vehicle summary? ")+projection.label))return;current(k);if(chatAutoConsent()?.vehicleId!==projection.vehicleId){localStorage.removeItem("3at-chat-auto-v1");await chatClearUpload();showAuto();}const r=await chatRequest(k,"sync",projection);current(k);if(!r.syncedAt)throw Error("chat-sync");msg(T("تمت مشاركة الملخص: ","Summary shared: ")+r.syncedAt);});
 el("chatPending").onclick=work(async()=>{const k=chatKey(),rows=await chatRequest(k,"pending");current(k);if(!Array.isArray(rows))throw Error("chat-invalid-pending");let applied=0;for(const item of rows.slice(0,50)){current(k);if(!/^[A-Za-z0-9_-]{32}$/.test(item.id)||!Number.isFinite(item.amount)||item.amount<0||typeof item.description!=="string"||item.description.length>100||!TablohCore.validDate(item.createdAt))throw Error("chat-invalid-expense");const v=await req(store("vehicles").get(item.vehicleId));current(k);if(!v){await chatRequest(k,"ack",{id:item.id,status:"rejected"});continue;}const kind=item.kind||"expense";if(!["expense","refuel","repair"].includes(kind))throw Error("invalid-chat-kind");
  const detail=kind==="expense"?"":kind==="refuel"?"\n"+item.fuelCode+" · "+item.quantity+" @ "+item.price+"\n"+item.odometer+" km":"\n"+item.odometer+" km · "+item.partsCost+" + "+item.laborCost;
  if(!confirm(T("حفظ هذه العملية في السجل الأصلي؟ ","Save this operation to the original ledger? ")+[v.make,v.model,v.year].join(" ")+"\n"+item.amount.toFixed(2)+" EGP\n"+item.description+detail))continue;
  current(k);const row={id:"chat-"+item.id,vehicleId:v.id,recordedAt:item.createdAt,category:item.description,categoryType:"أخرى",amount:item.amount,description:item.description,notes:"",source:"manual",auto:false,recurring:false,repeatEvery:null,nextDueDate:null,remindDays:30,attachments:[]};
  if(kind==="expense")await dataServices.applyChatExpense(row,item.id);else await dataServices.applyChatService(item);current(k);await chatRequest(k,"ack",{id:item.id,status:"applied"});applied++;}
 msg(T("تم تأكيد حفظ الطلبات: ","Confirmed saved requests: ")+applied+T("؛ الطلبات غير المؤكدة تظل معلقة.","; unconfirmed requests remain pending."));});
 el("chatRevoke").onclick=work(async()=>{if(!confirm(T("إلغاء ربط هذا الجهاز؟ إذا كان الجهاز الأساسي سيحذف الربط والملخص والطلبات لجميع الأجهزة.","Unlink this device? A primary device also deletes the shared link, snapshot and pending requests.")))return;const k=chatKey();if(!k){msg(T("لا يوجد ربط محلي.","No local link."));return;}const r=await chatRequest(k,"revoke");if(!r.revoked)throw Error("chat-revoke");if(chatKey()===k){localStorage.removeItem("3at-chat-auto-v1");localStorage.removeItem("3at-chat-device-v1");try{await chatClearUpload();}catch{}showAuto();}actor=null;el("chatOpen").hidden=true;el("chatApprove").hidden=true;msg(T("تم إلغاء الربط.","Unlinked."));});
}

function settingsAbout(){
 const native=window.TablohNativeApp===true;
 const rows=[
  ['mailto:AppCore.web@gmail.com',T('الدعم والتواصل','Support and contact')],
  ['privacy/',T('سياسة الخصوصية','Privacy policy')],
  ['terms/',T('شروط الاستخدام','Terms of service')]
 ];
 settingsBack(T('حول التطبيق','About'),`<section class="settings-about" aria-label="${T('معلومات التطبيق','App information')}">
 <header class="settings-about-hero">
  <h2 class="about-wordmark"><img src="assets/studio/header-logo.webp" width="720" height="240" alt="${T('عَ التابلوه','3al-Tabloh')}"></h2>
  <p class="about-subtitle">${T('مساعدك على الطريق','Your driving companion')}</p>
 </header>
 <div class="settings-about-meta" role="group" aria-label="${T('الإصدار والتحديث','Version and updates')}">
  <span class="settings-about-version">${T('الإصدار','Version')} <bdi>${esc(APP_VERSION)}</bdi></span>
  ${native?`<a href="#/settings/install?from=about" data-appcore-update class="settings-about-update">${T('التحقق من وجود تحديثات','Check for updates')}</a>`:''}
 </div>
 <p class="about-tagline">${T('عربيتك. صيانتها. مشاويرك.','Your vehicle. Its maintenance. Your trips.')}</p>
 <p class="about-description">${T('تابع الصيانة والمصروفات والرحلات، وخلّي أدوات القيادة في مكان واحد.','Track maintenance, expenses and trips, and keep your driving tools in one place.')}</p>
 <section class="settings-about-credit" aria-labelledby="aboutDeveloper">
  <h3 id="aboutDeveloper">${T('تطوير','Developed by')}</h3>
  <div class="about-developer-art" aria-hidden="true">
   <img class="about-developer-light" src="assets/studio/ka-light.webp" width="384" height="384" alt="">
   <img class="about-developer-dark" src="assets/studio/ka-dark.webp" width="384" height="384" alt="">
  </div>
  <strong dir="ltr">K.A</strong>
  <small>${T('© 2026 K.A · جميع الحقوق محفوظة.','© 2026 K.A · All rights reserved.')}</small>
 </section>
 <div class="settings-about-links" role="navigation" aria-label="${T('روابط التطبيق','App links')}">${rows.map(([href,label])=>`<a href="${href}" ${href==='privacy/'||href==='terms/'?'data-legal-link':''}>${label}</a>`).join('')}</div>
 </section>`);
 bindLegalLinks();
}
async function settingsPrivacyControls(){
 const ar=currentLang==='ar',native=globalThis.Capacitor?.isNativePlatform?.()===true;
 settingsBack(T('الخصوصية والبيانات','Privacy and data'),`<section class="settings-privacy-controls settings-data-stack privacy-settings-clean">
 <h2 class="settings-group-label">${T('الخصوصية','Privacy')}</h2>
 <article class="settings-privacy-card"><div class="settings-control-title"><span class="settings-about-icon" aria-hidden="true">${drawerIcon('insurance')}</span><h3>${T('تسجيل هذا الجهاز','Device registration')}</h3></div><p>${T('التسجيل يستخدم معرّفًا عشوائيًا ورقم الإصدار. إيقافه ما بيحذفش بيانات العربيات أو حساب Google.','Registration uses a random ID and version number. Turning it off does not delete vehicle data or the Google account.')}</p><div class="settings-control-actions"><p id="settingsRegistryStatus" role="status"></p><button type="button" id="settingsRegistryAction" class="secondary" disabled>${T('جارٍ قراءة الحالة…','Checking status…')}</button></div></article>
 <div id="settingsDiagnostics"></div>
 <h2 class="settings-group-label">${T('إدارة البيانات','Data management')}</h2>
 <div class="settings-group-rows settings-data-links">
 <a href="#/settings/backup"><span class="settings-about-icon" aria-hidden="true">${TablohGarajProUI.semanticIcon('backup')}</span><span><strong>${T('الحساب والنسخ الاحتياطي','Account & backups')}</strong><small>${T('احفظ نسخة أو استعد بياناتك','Save a backup or restore your data')}</small></span></a>
 <a class="settings-risk-link" href="#/settings/data"><span class="settings-about-icon" aria-hidden="true">⌫</span><span><strong>${T('حذف بيانات التطبيق','Delete app data')}</strong><small>${T('راجع خيارات الحذف قبل التأكيد','Review what to delete before confirming')}</small></span></a>
 </div></section>`);
 const action=document.getElementById('settingsRegistryAction'),status=document.getElementById('settingsRegistryStatus');
 const plugin=globalThis.Capacitor?.Plugins?.TablohAppCore;
 let registry,current;
 async function state(){
  if(native){
   const r=await plugin.registryStatus();
   return r.deletePending?'pending-delete':r.enabled?'enabled':'disabled';
  }
  return registry.state();
 }
 async function sync(){
  current=await state();
  action.disabled=!['enabled','pending-delete','disabled'].includes(current);
  action.textContent=current==='disabled'?T('تفعيل التسجيل','Enable registration'):
   current==='pending-delete'?T('متابعة حذف سجل التثبيت','Retry removing installation record'):
   current==='enabled'?T('إيقاف وحذف سجل التثبيت','Stop and delete installation record'):
   T('التسجيل غير متاح','Registration unavailable');
  if(!status.textContent)status.textContent=current==='pending-delete'?T('الحذف في الانتظار.','Deletion is pending.'):current==='enabled'?T('التسجيل مسموح على هذا الجهاز.','Registration is allowed on this device.'):current==='disabled'?T('التسجيل متوقف.','Registration is off.'):T('التسجيل غير متاح.','Registration is unavailable.');
 }
 try{
  if(native&&!plugin?.registryStatus)throw Error('Unavailable');
  if(!native)({registry}=await import('/assets/appcore-web-registry.mjs'));
  await sync();
  action.onclick=async()=>{
   const enable=current==='disabled';
   if(!enable&&!confirm(T('إيقاف التسجيل وحذف سجل التثبيت؟','Stop registration and delete the installation record?')))return;
   action.disabled=true;status.textContent='';
   try{
    const result=native?(await plugin.registryConsent({enabled:enable,confirm:true})).result:await registry.setEnabled(enable);
    status.textContent=({accepted:T('أكد الخادم التسجيل.','Server accepted registration.'),removed:T('تم حذف سجل التثبيت.','Installation record deleted.'),not_registered:T('التسجيل متوقف ولا يوجد سجل للحذف.','Registration is off; no record to remove.'),delete_pending:T('توقف التسجيل؛ إعادة محاولة الحذف عند الاتصال.','Registration stopped; deletion will retry online.')})[result]||T('تم إرسال الطلب؛ النتيجة لم تتأكد بعد.','Request submitted; the result is not confirmed yet.');
    await sync();
   }catch{status.textContent=T('تعذر تنفيذ الطلب.','Request unavailable.');action.disabled=false;}
  };
 }catch{action.textContent=T('التسجيل غير متاح','Registration unavailable');status.textContent=action.textContent;}
 if(native&&plugin?.diagnosticsStatus&&plugin?.diagnostics){
  const box=document.getElementById('settingsDiagnostics');if(!box)return;
  box.innerHTML=`<article class="settings-privacy-card"><div class="settings-control-title"><span class="settings-about-icon" aria-hidden="true">${drawerIcon('diagnostics')}</span><h3>${T('التشخيص الاختياري','Optional diagnostics')}</h3></div><p>${T('لو فعّلته، يرسل التطبيق إحصاءات الاستخدام وتقارير الأعطال والأداء. لا يرسل بيانات السيارة أو موقعها.','If enabled, the app sends usage, crash and performance reports. It does not send vehicle or location data.')}</p><div class="settings-control-actions"><p id="settingsDiagStatus" role="status"></p><button type="button" id="settingsDiagAction" class="secondary" disabled></button></div></article>`;
  const b=box.querySelector('#settingsDiagAction'),out=box.querySelector('#settingsDiagStatus');
  let active=false;
  const label=()=>{b.textContent=active?T('إيقاف التشخيص','Turn off diagnostics'):T('السماح بالتشخيص','Allow diagnostics');};
  label();
  try{active=(await plugin.diagnosticsStatus()).enabled===true;label();out.textContent=active?T('التشخيص مفعّل.','Diagnostics are enabled.'):T('التشخيص متوقف.','Diagnostics are off.');b.disabled=false;}catch{out.textContent=T('الحالة غير متاحة.','Status unavailable.');}
  b.onclick=async()=>{
   const enable=!active;
   if(enable&&!confirm(T('السماح بإرسال بيانات التشخيص الموضحة؟','Allow the diagnostic reports described above?')))return;
   b.disabled=true;
   try{active=(await plugin.diagnostics({enabled:enable,confirm:true})).enabled===true;label();out.textContent=active?T('التشخيص مفعّل.','Diagnostics are enabled.'):T('التشخيص متوقف.','Diagnostics are off.');}
   catch{out.textContent=T('لم يتغير الإعداد.','Setting not changed.');}finally{b.disabled=false;}
  };
 }
}

function waitForGoogle(timeout=8000){return new Promise((resolve,reject)=>{if(window.google?.accounts){resolve(window.google);return}let t=Date.now(),iv=setInterval(()=>{if(window.google?.accounts){clearInterval(iv);resolve(window.google)}else if(Date.now()-t>timeout){clearInterval(iv);reject(Error('google-library-unavailable'))}},100)})}
function decodeJwtPayload(token){try{let p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');p+= '='.repeat((4-p.length%4)%4);return JSON.parse(decodeURIComponent(Array.from(atob(p)).map(c=>'%'+c.charCodeAt(0).toString(16).padStart(2,'0')).join('')))}catch(e){throw Error('invalid-google-credential')}}
let googleProfileBusy=false;
async function completeGoogleSignIn(credential,options={},nonce){
 if(googleProfileBusy)throw Error('google-signin-busy');googleProfileBusy=true;
 try{
  const p=await TablohDriveSession.verifyGoogleCredential(credential,GOOGLE_CLIENT_ID,nonce);
  if(options.isActive&&!options.isActive())return;
  const profile={sub:p.sub,name:typeof p.name==='string'?p.name:'',email:typeof p.email==='string'?p.email:'',picture:typeof p.picture==='string'&&p.picture.startsWith('https://')?p.picture:'',emailVerified:p.email_verified===true,mode:'google',linkedAt:now()};
  driveSession.reset();googleDriveAccessToken=null;googleDriveTokenExpiresAt=0;
  if((await getSetting('googleProfile'))?.value?.sub!==profile.sub)await chatForget();
  await saveSetting('googleProfile',profile);uiGoogleProfile=profile;
  await saveSetting('localProfile',{name:profile.name||profile.email||'Google user',mode:'google',createdAt:now()});
  await saveSetting('uiIntroVersion',APP_VERSION);
  const epoch=++googleRegistryEpoch;
  queueGoogleAccountRegistration({credential,profile,appAccountSignIn:options.mayRegister?.()===true,epoch});
  telemetryEvent('google_login_completed',{login_method:'google'});closeSheet();
  toast(T('تم تسجيل الدخول بحساب Google','Signed in with Google'));const v=await activeVehicle();if(options.fromSettings)routePath('#/settings/user');else v?routePath('#/home'):addScreen();
 }finally{googleProfileBusy=false}
}
function renderNativeGoogleButton(element,opts){
 const button=document.createElement('button');button.type='button';button.className='primary wide';button.textContent=T('الدخول إلى حساب عَ التابلوه باستخدام Google','Sign in to 3al-Tabloh with Google');element.replaceChildren(button);
 button.onclick=async()=>{button.disabled=true;const active=()=>element.isConnected&&button.parentElement===element;try{
  const plugin=globalThis.Capacitor?.Plugins?.TablohGoogle;if(!plugin?.signIn)throw Error('google-native-unavailable');
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const result=await plugin.signIn({confirm:true,nonce});await completeGoogleSignIn(result.credential,{fromSettings:!!opts.fromSettings,isActive:active,mayRegister:active},nonce);
 }catch{toast(T('تعذر تسجيل Google. يمكنك متابعة الاستخدام المحلي.','Google sign-in unavailable. You can continue locally.'))}finally{button.disabled=false}};
}
function createGoogleWebAttempt(element,opts,state){
 return {element,state,fromSettings:!!opts.fromSettings};
}
function readGoogleWebAttempt(response,attempt){
 const active=()=>attempt?.element?.isConnected===true&&googleWebStates.get(attempt.element)===attempt.state;
 if(!active()||!response?.credential||(response.state&&response.state!==attempt.state))return null;
 return {
  fromSettings:attempt.fromSettings,isActive:active,
  mayRegister:()=>active()&&response.state===attempt.state
 };
}
async function googleSignIn(opts={}){
 const ar=currentLang==='ar';
 let element=opts.element;
 try{
  if(!element){
   bottomSheet(T('حساب عَ التابلوه','3al-Tabloh account'),'<div id="googleSignInButton" style="display:flex;justify-content:center;min-height:40px"></div>');
   element=document.getElementById('googleSignInButton');
  }
  if(!element?.isConnected)return;
  mountGoogleAccountNotice(element,{fromSettings:!!opts.fromSettings,inline:!!opts.element});
  if(window.TablohNativeApp===true){renderNativeGoogleButton(element,opts);return}
  element.textContent=ar?'جاري تحميل تسجيل Google...':'Loading Google Sign-In...';
  await waitForGoogle();
  if(!element.isConnected)return;
  if(typeof google.accounts.id?.renderButton!=='function')throw Error('google-signin-api-unavailable');
  if(!googleIdInitialized){
   google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,ux_mode:'popup',use_fedcm_for_button:true,button_auto_select:false,auto_select:false,callback:async response=>{
    const attempt=googleSignInOptions,signInOptions=readGoogleWebAttempt(response,attempt);
    if(!signInOptions)return;
    googleSignInOptions={};
    try{await completeGoogleSignIn(response.credential,signInOptions)}
    catch{console.error('[Google Sign-In] Credential verification failed');toast(T('تعذر تسجيل الدخول باستخدام Google. حاول مرة أخرى.','Could not sign in with Google. Please try again.'))}
   }});
   googleIdInitialized=true;
  }
  const state=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const attempt=createGoogleWebAttempt(element,opts,state);
  googleWebStates.set(element,state);
  element.replaceChildren();
  google.accounts.id.renderButton(element,{type:'standard',theme:'outline',size:'large',text:'signin_with',shape:'pill',locale:currentLang,width:Math.min(400,Math.max(200,Math.floor(element.getBoundingClientRect().width||300))),state,click_listener:()=>{
   if(element.isConnected&&googleWebStates.get(element)===state)googleSignInOptions=attempt;
  }});
 }catch(e){
  console.error('[Google Sign-In] Button setup failed',e);
  if(element?.isConnected){element.textContent='';const retry=document.createElement('button');retry.type='button';retry.className='secondary';retry.textContent=ar?'إعادة المحاولة':'Retry';retry.onclick=()=>googleSignIn({...opts,element});element.appendChild(retry)}
  toast(ar?'تعذر تسجيل الدخول باستخدام Google. حاول مرة أخرى.':'Could not sign in with Google. Please try again.');
 }
}
function openGoogleSignOutChoices(){let ar=currentLang==='ar';bottomSheet(ar?'تسجيل الخروج من حساب Google':'Sign out of Google account',`<div class="choice-cards signout-choices"><button id="signoutKeep"><b>◉</b><span>${ar?'الاحتفاظ بالبيانات على الجهاز':'Keep data on this device'}<small>${ar?'تسجيل الخروج والاستمرار كمستخدم محلي بدون إنترنت.':'Sign out and continue as a local offline user.'}</small></span></button><button id="signoutRemove" class="choice-danger"><b>⌫</b><span>${ar?'إزالة بيانات الحساب من هذا الجهاز':'Remove account data from this device'}<small>${ar?'سنحفظ نسخة احتياطية على Google Drive أولا، ثم نزيل البيانات المعروضة حاليا من الجهاز.':'We will back up to Google Drive first, then remove the currently displayed data from this device.'}</small></span></button></div><p class="sheet-note">${ar?'لن يتم حذف النسخة المحفوظة على Google Drive. عند تسجيل الدخول بالحساب نفسه لاحقا، يمكنك استعادة بياناتك من النسخة الاحتياطية.':'Your Google Drive backup will not be deleted. When you sign in with the same account later, you can restore your data from the backup.'}</p>`);document.getElementById('signoutKeep').onclick=()=>googleSignOut('keep');document.getElementById('signoutRemove').onclick=()=>googleSignOut('remove')}
async function clearLocalAppData({keepGoogle=false}={}){await chatForget();++googleRegistryEpoch;await gproReminderQueue;if(window.TablohPlatform?.reminderQueue?.available())await window.TablohPlatform.reminderQueue.clear();const localScheduled=(await getSetting('nativeScheduledIds'))?.value||[];let gp=keepGoogle?(await getSetting('googleProfile'))?.value||uiGoogleProfile:null;let tx=db.transaction(STORES,'readwrite');for(const n of STORES)tx.objectStore(n).clear();await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('clear-failed'));tx.onabort=()=>reject(tx.error||Error('clear-aborted'))});if(Array.isArray(localScheduled)&&localScheduled.length){await saveSetting('nativeScheduledIds',localScheduled);await syncNativeReminders(null)}if(gp){await saveSetting('googleProfile',gp);await saveSetting('localProfile',{name:gp.name||gp.email||'Google user',mode:'google',createdAt:now()});await saveSetting('uiIntroVersion',APP_VERSION)}try{window.TablohTelemetry?.resetLocal?.()}catch{}for(const key of ['3at-telemetry-attribution-v1','3at-telemetry-offline-v1'])try{localStorage.removeItem(key)}catch{}uiGoogleProfile=gp||null}
async function googleSignOut(mode='keep'){await chatForget();++googleRegistryEpoch;let ar=currentLang==='ar';try{if(mode==='remove'){toast(ar?'جاري حفظ نسخة احتياطية قبل تسجيل الخروج...':'Backing up before sign-out...');await driveBackup({silent:true,noRender:true});await clearLocalAppData({keepGoogle:false})}driveSession.reset();googleDriveAccessToken=null;googleDriveTokenExpiresAt=0;try{if(window.TablohNativeApp===true)await globalThis.Capacitor?.Plugins?.TablohGoogle?.clearSession?.();else{await waitForGoogle(1500);google.accounts.id.disableAutoSelect()}}catch(e){}await saveSetting('googleProfile',null);if(mode==='keep'){let lp=(await getSetting('localProfile'))?.value||{};await saveSetting('localProfile',{...lp,name:ar?'مستخدم محلي':'Local user',mode:'local',googleDisconnectedAt:now()})}uiGoogleProfile=null;closeSheet();toast(ar?(mode==='keep'?'تم تسجيل الخروج. البيانات محفوظة على هذا الجهاز.':'تم تسجيل الخروج وإزالة بيانات الحساب من هذا الجهاز.'):(mode==='keep'?'Signed out. Your data remains on this device.':'Signed out and removed account data from this device.'));mode==='keep'?routePath('#/settings/user'):render()}catch(e){console.error(e);toast(ar?'تعذر تسجيل الخروج بأمان. لم يتم حذف بيانات الجهاز.':'Could not sign out safely. Device data was not deleted.')}}
const driveSession=TablohDriveSession.createSession({
 getSubject:async()=>((await getSetting('googleProfile'))?.value?.sub||null),
 authorize:async owner=>{
  if(window.TablohNativeApp===true){const profile=(await getSetting('googleProfile'))?.value,plugin=globalThis.Capacitor?.Plugins?.TablohGoogle;if(profile?.sub!==owner||!profile.email||!plugin?.authorizeDrive)throw Error('google-native-drive-unavailable');return plugin.authorizeDrive({email:profile.email,confirm:true})}
  await waitForGoogle();
  return new Promise((resolve,reject)=>{
   let timer=setTimeout(()=>reject(Error('drive-authorization-timeout')),120000);
   const finish=(fn,value)=>{clearTimeout(timer);fn(value)};
   try{
    const client=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:'openid '+DRIVE_SCOPE,include_granted_scopes:false,login_hint:owner,callback:r=>r.error?finish(reject,Error(r.error)):finish(resolve,r),error_callback:e=>finish(reject,Error(e?.type||'oauth-popup-error'))});
    client.requestAccessToken({prompt:''});
   }catch(e){finish(reject,e)}
  })
 }
});
async function requestDriveToken(){return (await driveSession.token()).token}
function backupDisplayPreferences(){const out={};try{for(const [key,allowed] of [['3at-lang',['ar','en']],['3at-theme',['light','dark']],['3at-gpro-accent',['orange','teal','blue','purple']],['3at-gpro-background',['none','glow','titanium']]]){const value=localStorage.getItem(key);if(allowed.includes(value))out[key]=value}}catch{}return out}
async function makeBackupObject(existing=null){
 const snapshot=existing||await dataServices.snapshot();
 const stores={...snapshot,settings:snapshot.settings.filter(x=>!['googleProfile','lastDriveBackup','lastDriveRestore','lastDriveSyncV1','nativeScheduledIds','driverReminderQueueStatus','driverBackgroundReminders'].includes(x.id))};
 return {format:'3al-tabloh-backup',version:2,schemaVersion:VER,appVersion:APP_VERSION,exportedAt:now(),displayPreferences:backupDisplayPreferences(),surfaceAppearance:globalThis.TablohAppearanceIntegration?.exportAppAppearance(localStorage),stores};
}
async function driveFetch(url,opts={},operation=null){
 if(!TablohDriveSession.validDriveUrl(url))throw Error('drive-url-invalid');
 if(operation)await driveSession.assertOwner(operation.owner,operation.epoch);
 let session=await driveSession.token();
 if(operation&&(session.owner!==operation.owner||session.epoch!==operation.epoch))throw Error('drive-account-changed');
 const request=async s=>{await driveSession.assertOwner(s.owner,s.epoch);const headers=new Headers(opts.headers||{});headers.set('Authorization','Bearer '+s.token);return fetch(url,{...opts,headers,credentials:'omit',redirect:'error',cache:'no-store'})};
 const method=String(opts.method||'GET').toUpperCase();
 let r=method==='GET'&&globalThis.TablohServiceRecovery?await TablohServiceRecovery.retryRead(()=>request(session),{allowed:()=>navigator.onLine!==false&&!document.hidden&&!opts.signal?.aborted}):await request(session);
 if(r.status===401){driveSession.invalidate(session.token);const fresh=await driveSession.token();if(fresh.owner!==session.owner||fresh.epoch!==session.epoch)throw Error('drive-account-changed');session=fresh;r=await request(session)}
 await driveSession.assertOwner(session.owner,session.epoch);
 if(!r.ok)throw Error('drive-'+r.status);
 return r;
}
async function driveBackup(opts={}){let ar=currentLang==='ar',btn=document.getElementById('driveBackup');if(btn){btn.disabled=true;btn.textContent=ar?'جاري النسخ الاحتياطي...':'Backing up...'}try{let operation=await driveSession.capture(),backup=await makeBackupObject(),json=JSON.stringify(backup),stamp=now().replace(/[:.]/g,'-'),name=DRIVE_BACKUP_PREFIX+stamp+'.json',boundary='-------3alTabloh'+Date.now(),meta={name,mimeType:'application/json',description:'3al-Tabloh backup '+APP_VERSION};let body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--`;let r=await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,modifiedTime',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},operation),file=await r.json();await driveSession.assertOwner(operation.owner,operation.epoch);if(typeof file?.id!=='string'||!file.id||file.name!==name)throw Error('drive-backup-receipt-invalid');await saveSetting('lastDriveBackup',file);if(file?.id)telemetryEvent('backup_created',{backup_method:'drive'});if(!opts.silent)toast(ar?'نجح النسخ الاحتياطي إلى Google Drive':'Google Drive backup completed');if(!opts.noRender)settingsBackup();return file}catch(e){console.error(e);if(!opts.silent)toast(ar?'فشل النسخ الاحتياطي إلى Google Drive':'Google Drive backup failed');if(btn){btn.disabled=false;btn.textContent=ar?'نسخ احتياطي إلى Google Drive':'Back up to Google Drive'}if(opts.silent)throw e}}
async function listDriveBackups(operation=null){operation=operation||await driveSession.capture();let q=encodeURIComponent(`name contains '${DRIVE_BACKUP_PREFIX}' and trashed = false`),files=[],token='',seen=new Set();do{let url=`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=100&fields=nextPageToken,files(id,name,createdTime,modifiedTime,size,appProperties)`+(token?'&pageToken='+encodeURIComponent(token):''),r=await driveFetch(url,{},operation),page=await r.json();await driveSession.assertOwner(operation.owner,operation.epoch);if(!Array.isArray(page.files))throw Error('drive-invalid-list');files.push(...page.files.filter(f=>typeof f.id==='string'&&typeof f.name==='string'&&f.name.startsWith(DRIVE_BACKUP_PREFIX)));token=page.nextPageToken||'';if(token){if(seen.has(token))throw Error('drive-pagination-loop');seen.add(token)}}while(token);return files}
async function applyBackupObject(x,operation=null){if(x?.format==='3al-tabloh-encrypted'){let password=prompt(T('كلمة مرور النسخة الاحتياطية','Backup password'));if(password===null)return false;x=await TablohCore.decryptBackup(x,password)}const appearance=x?.surfaceAppearance,appearanceReady=appearance!==undefined&&window.TablohAppearanceIntegration.inspectAppAppearance(appearance);let clean=TablohCore.validateBackup(x,STORES,VER),existing=await dataServices.snapshot(),sum=rows=>STORES.filter(name=>name!=='settings').reduce((count,name)=>count+rows[name].length,0),before=sum(existing),after=sum(clean),diff=TablohDriveSession.compareSnapshots(existing,clean,STORES);let message=currentLang==='ar'?`تم التحقق من النسخة الاحتياطية.\nالسجلات الموجودة: ${before}\nالسجلات في النسخة: ${after}\n\nستُستبدل بيانات هذا الجهاز بالكامل، ولا يمكن التراجع بدون نسخة احتياطية أخرى. هل تريد المتابعة؟`:`Backup validation succeeded.\nExisting records: ${before}\nBackup records: ${after}\n\nAll data on this device will be replaced. This cannot be undone without another backup. Continue?`;message+='\n\n'+(currentLang==='ar'?`موجودة محليًا فقط: ${diff.localOnly}\nفي النسخة فقط: ${diff.remoteOnly}\nسجلات مختلفة بنفس المعرّف: ${diff.changed}\nالإعدادات قد تختلف أيضًا.`:`Local-only records: ${diff.localOnly}\nBackup-only records: ${diff.remoteOnly}\nDifferent records with the same ID: ${diff.changed}\nSettings may also differ.`);if(!confirm(message))return false;if((before>0||existing.settings.some(row=>!['googleProfile','lastDriveBackup','lastDriveRestore','uiIntroVersion'].includes(row.id)))&&!confirm(T('قبل الاستبدال: هل صدّرت نسخة احتياطية مشفّرة من بيانات هذا الجهاز واحتفظت بها بأمان؟ إذا لم تفعل، اختر إلغاء وصدّر نسخة أولًا.','Before replacing records, have you saved a separate password-encrypted backup of this device? If not, Cancel and export one first.')))return false;let linkedGoogle=(await getSetting('googleProfile'))?.value||null;const nativeReminders=typeof window!=='undefined'&&window.TablohPlatform?.supports('nativeNotifications');if(nativeReminders)await gproReminderQueue;const localScheduled=nativeReminders?((await getSetting('nativeScheduledIds'))?.value||[]):[];clean.settings=clean.settings.filter(x=>!['nativeScheduledIds','driverReminderQueueStatus','driverBackgroundReminders'].includes(x.id));if(Array.isArray(localScheduled)&&localScheduled.length)clean.settings.push({id:'nativeScheduledIds',value:localScheduled,updatedAt:now()});if(operation)await driveSession.assertOwner(operation.owner,operation.epoch);await chatForget();await dataServices.restore(clean,linkedGoogle,APP_VERSION,existing);if(appearanceReady){try{if(operation)await driveSession.assertOwner(operation.owner,operation.epoch);const result=window.TablohAppearanceIntegration.restoreAppAppearance(localStorage,appearance);if(result.skipped)alert(T('تم الاحتفاظ بتصميمات المظهر المحلية المتعارضة: ','Conflicting local appearance designs retained: ')+result.skipped)}catch{alert(T('تمت استعادة السجلات، لكن تعذرت استعادة تخصيصات المظهر.','Records restored, but appearance preferences could not be restored.'))}}if(nativeReminders)void syncNativeReminders(null).catch(()=>{});uiGoogleProfile=linkedGoogle;try{const prefs=x.displayPreferences;if(prefs&&typeof prefs==='object'){for(const [key,allowed] of [['3at-lang',['ar','en']],['3at-theme',['light','dark']],['3at-gpro-accent',['orange','teal','blue','purple']],['3at-gpro-background',['none','glow','titanium']]])if(Object.hasOwn(prefs,key)&&allowed.includes(prefs[key]))localStorage.setItem(key,prefs[key]);const lang=localStorage.getItem('3at-lang');if(['ar','en'].includes(lang)){currentLang=lang;applyLocale()}applyTheme()}}catch{}return true}
let driveSyncBusy=false;
async function readSyncBackup(file,op){
 if(!file||typeof file.id!=='string'||Number(file.size)>100000000)throw Error('sync-file-invalid');
 const r=await driveFetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media',{},op),raw=await r.text();
 if(raw.length>100000000)throw Error('sync-file-too-large');
 await driveSession.assertOwner(op.owner,op.epoch);
 const object=JSON.parse(raw);
 if(file.appProperties?.tablohSync==='1')TablohDriveSync.validateJournalBody(object,file);
 return {raw,object,clean:TablohCore.validateBackup(object,STORES,VER)};
}
async function writeSyncBackup(object,name,appProperties,op){
 const json=JSON.stringify(object);if(new TextEncoder().encode(json).length>100000000)throw Error('sync-file-too-large');
 const boundary='tabloh_sync_'+crypto.randomUUID().replace(/-/g,''),meta={name,mimeType:'application/json',appProperties};
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+json+'\r\n--'+boundary+'--';
 const r=await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,appProperties',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},op),file=await r.json();
 if(typeof file?.id!=='string'||file.name!==name)throw Error('sync-upload-receipt-invalid');
 const confirmed=await readSyncBackup(file,op);if(confirmed.raw!==json)throw Error('sync-upload-readback-mismatch');
 return file;
}
function syncObject(stores,meta){
 return {format:'3al-tabloh-backup',version:2,schemaVersion:VER,appVersion:APP_VERSION,exportedAt:now(),stores,...(meta?{syncMeta:meta}:{})};
}
function describeSyncRow(row){
 if(!row)return T('محذوف / غير موجود','Deleted / absent');
 const safe={};for(const k of ['id','name','title','recordedAt','updatedAt','amount','total','odometer','currentOdometer','status'])if(typeof row[k]==='string'||typeof row[k]==='number')safe[k]=row[k];
 return JSON.stringify(safe).slice(0,600);
}
async function driveSynchronize(){
 if(driveSyncBusy)return;driveSyncBusy=true;
 const buttons=['driveSync','driveBackup','driveRestore'].map(id=>document.getElementById(id)).filter(Boolean);buttons.forEach(b=>b.disabled=true);
 let savedCloud=false;
 try{
  const op=await driveSession.capture();
  if(!confirm(T('ستتم مزامنة سجلات هذا الجهاز مع حساب Google المرتبط. ستظل النسخ القديمة محفوظة، وستراجع التعارضات قبل التغيير. متابعة؟','Sync this device with its linked Google account? Previous copies are retained and conflicts are reviewed before changes.')))return;
  if(globalThis.TablohTripSession)await TablohTripSession.assertIdle();
  if(globalThis.TablohActiveVehicle)await TablohActiveVehicle.assertConnection(db,'__restore__');
  const native=globalThis.TablohPlatform?.supports('nativeNotifications');if(native)await gproReminderQueue;
  const local=await dataServices.snapshot();
  const state=local.settings.find(r=>r.id==='lastDriveSyncV1')?.value;
  const files=await listDriveBackups(op),j=TablohDriveSync.journal(files),head=j.head;
  let base=null,remote=Object.fromEntries(STORES.map(n=>[n,[]]));
  if(head)remote=(await readSyncBackup(j.files.get(head).file,op)).clean;
  else if(files.length){
   const first=files.find(f=>f.appProperties?.tablohSync!=='1');
   if(first){if(!confirm(T('لا يوجد سجل مزامنة سابق. هل تريد دمج أحدث نسخة احتياطية كأساس أول دون استنتاج أي حذف؟','No sync history exists. Merge the latest backup as a first sync without inferring deletions?')))return;remote=(await readSyncBackup(first,op)).clean}
  }
  if(state?.owner===op.owner&&state.headId){
   if(!TablohDriveSync.ancestor(j,state.headId))throw Error('sync-base-not-in-history');
   base=state.headId===head?remote:(await readSyncBackup(j.files.get(state.headId).file,op)).clean;
  }
  const plan=TablohDriveSync.plan(base,local,remote,STORES),choices=[];
  if(plan.conflicts.length>50)throw Error('sync-too-many-conflicts');
  for(const c of plan.conflicts){
   const choice=prompt(T('تعارض في ','Conflict in ')+c.store+' / '+c.id+'\n'+T('1 — الجهاز: ','1 — Device: ')+describeSyncRow(c.local)+'\n'+T('2 — السحابة: ','2 — Cloud: ')+describeSyncRow(c.remote)+'\n'+T('إلغاء لعدم تغيير أي شيء','Cancel to make no changes'),'');
   if(choice!=='1'&&choice!=='2')return;choices.push(choice==='1'?'local':'remote');
  }
  const combined=TablohDriveSync.resolve(plan,choices,local,STORES),object=syncObject(combined,{schemaVersion:1,parent:head||'root'});
  // Revalidate all financial, document, vehicle and odometer relationships after merge.
  const clean=TablohCore.validateBackup(object,STORES,VER);
  if(!confirm(T('النتيجة: إضافات ','Result: additions ')+plan.changes.added+T('، تحديثات ','; updates ')+plan.changes.updated+T('، حذف محسوب من الأساس ','; deletions inferred from base ')+plan.changes.deleted+T('، تعارضات حُسمت ','; conflicts resolved ')+choices.length+T('. سيتم حفظ نسخة إنقاذ ونسخة مدمجة جديدة قبل تعديل الجهاز.','. A rescue copy and new merged copy will be saved before changing this device.')))return;
  const sameHead=async()=>{const latest=TablohDriveSync.journal(await listDriveBackups(op));if(latest.head!==head)throw Error('sync-concurrent-heads')};
  await sameHead();
  await driveSession.assertOwner(op.owner,op.epoch);
  const prefix=DRIVE_BACKUP_PREFIX,unique=crypto.randomUUID();
  // Rescue copy contains original local data and is read back before any destructive local operation.
  await writeSyncBackup(await makeBackupObject(local),prefix+'rescue-'+unique+'.json',{},op);
  await sameHead();
  const file=await writeSyncBackup(object,prefix+'sync-'+unique+'.json',{tablohSync:'1',tablohParent:head||'root'},op);
  savedCloud=true;
  const after=TablohDriveSync.journal(await listDriveBackups(op));if(after.head!==file.id)throw Error('sync-concurrent-heads');
  await driveSession.assertOwner(op.owner,op.epoch);
  await dataServices.commitDriveSync(clean,local,{owner:op.owner,headId:file.id});
  if(native)void syncNativeReminders(null).catch(()=>{});
  toast(T('تمت المزامنة وحفظ النسخ السابقة','Sync completed; previous copies retained'));routePath('#/home');
 }catch(e){
  const reason=String(e?.message||'');
  const detail=reason.includes('concurrent')?T('ظهرت نسخ متزامنة؛ لم تُستبدل بيانات الجهاز.','Concurrent copies detected; device data was not replaced.'):reason.includes('base-not')||reason.includes('incomplete-journal')?T('سجل المزامنة ناقص؛ يلزم مراجعة النسخ قبل متابعة الدمج.','Sync history is incomplete; review backups before merging.'):reason.includes('local-data-changed')?T('تغيرت بيانات الجهاز أثناء المزامنة؛ أعد المراجعة.','Device data changed during sync; review again.'):T('تعذر إكمال المزامنة؛ لم تُعتمد تغييرات محلية.','Sync could not complete; local changes were not committed.');
  toast(detail+(savedCloud?T(' النسخة السحابية الجديدة محفوظة.',' The new cloud copy was retained.'):''));
 }finally{driveSyncBusy=false;buttons.forEach(b=>b.disabled=false)}
}

function restoreChoices(files){
 const isJournal=f=>f.appProperties?.tablohSync==='1';
 return [...files.filter(f=>!isJournal(f)),...files.filter(isJournal)];
}
async function driveRestore(){let ar=currentLang==='ar',btn=document.getElementById('driveRestore');if(btn){btn.disabled=true;btn.textContent=ar?'جاري البحث عن النسخة...':'Looking for backup...'}try{let operation=await driveSession.capture(),files=restoreChoices(await listDriveBackups(operation));if(!files.length){toast(ar?'لا توجد نسخة احتياطية أنشأها عَ التابلوه على Google Drive':'No 3al-Tabloh backup found on Google Drive');if(btn){btn.disabled=false;btn.textContent=ar?'استعادة من Google Drive':'Restore from Google Drive'}return}let menu=files.map((f,i)=>`${i+1}. ${f.name} (${date(f.modifiedTime)})${f.appProperties?.tablohSync==='1'?T(' • مزامنة السجلات فقط',' • Records sync only'):''}`).join('\n'),choice=prompt((ar?'اختر رقم النسخة لاستعادتها:\n':'Choose backup number to restore:\n')+menu,'1');if(choice===null){if(btn){btn.disabled=false;btn.textContent=ar?'استعادة من Google Drive':'Restore from Google Drive'}return}let index=Number(choice);if(!Number.isSafeInteger(index)||index<1||index>files.length){toast(ar?'رقم النسخة غير صالح':'Invalid backup number');if(btn){btn.disabled=false;btn.textContent=ar?'استعادة من Google Drive':'Restore from Google Drive'}return}let f=files[index-1];if(!confirm((ar?'سيتم استعادة النسخة:\n':'Restore backup:\n')+f.name+'\n'+date(f.modifiedTime)+'\n\n'+(ar?'سيتم التحقق منها قبل استبدال البيانات.':'It will be validated before replacing local data.'))) {if(btn){btn.disabled=false;btn.textContent=ar?'استعادة من Google Drive':'Restore from Google Drive'}return}if(btn)btn.textContent=ar?'جاري الاستعادة...':'Restoring...';let r=await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`,{},operation),raw=await r.text();if(raw.length>100000000)throw Error('drive-backup-too-large');await driveSession.assertOwner(operation.owner,operation.epoch);let x=JSON.parse(raw),ok=await applyBackupObject(x,operation);if(!ok){settingsBackup();return}await saveSetting('lastDriveRestore',{id:f.id,name:f.name,modifiedTime:f.modifiedTime,restoredAt:now()});telemetryEvent('backup_restored',{backup_method:'drive'});toast(ar?'نجحت الاستعادة من Google Drive':'Google Drive restore completed');routePath('#/home')}catch(e){console.error(e);let msg=String(e.message||'');toast(ar?(msg.includes('newer-schema')?'النسخة أحدث من إصدار التطبيق الحالي':'فشلت الاستعادة من Google Drive'):(msg.includes('newer-schema')?'Backup is newer than this app version':'Google Drive restore failed'));if(btn){btn.disabled=false;btn.textContent=ar?'استعادة من Google Drive':'Restore from Google Drive'}}}

async function deleteDriveBackups(){let operation=await driveSession.capture(),files=await listDriveBackups(operation);for(const f of files)await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}`,{method:'DELETE'},operation);let remaining=await listDriveBackups(operation);await driveSession.assertOwner(operation.owner,operation.epoch);if(remaining.length)throw Error('drive-delete-incomplete-'+remaining.length);await saveSetting('lastDriveBackup',null);await saveSetting('lastDriveRestore',null);await saveSetting('lastDriveSyncV1',null);return files.length}
async function settingsData(){
 const gp=(await getSetting('googleProfile'))?.value||null;
 const option=(mode,glyph,label,desc)=>`<button type="button" data-delete="${mode}"><b aria-hidden="true">${glyph}</b><span><strong>${label}</strong><small>${desc}</small></span></button>`;
 settingsBack(T('حذف بيانات التطبيق','Delete app data'),`<section class="settings-data-stack settings-data-delete">
  <aside class="settings-delete-warning"><strong>${T('راجع اختيارك قبل الحذف','Review your selection')}</strong><p>${T('مفيش بيانات هتتحذف قبل التأكيد النهائي. لو محتاج تحتفظ بنسخة، اعمل نسخة احتياطية الأول.','Nothing is deleted until you confirm. Make a backup first if you need to keep a copy.')}</p><a href="#/settings/backup">${T('فتح النسخ الاحتياطي','Open backups')}</a></aside>
  <h2 class="settings-group-label">${T('مكان البيانات','Data location')}</h2>
  <div class="settings-group-rows data-delete-options">
   ${option('device','⌫',T('هذا الجهاز فقط','This device only'),T('حذف البيانات المحلية. نسخ Google Drive تفضل زي ما هي.','Delete local data. Google Drive backups stay unchanged.'))}
   ${gp?option('drive','☁',T('Google Drive فقط','Google Drive only'),T('حذف النسخ الاحتياطية اللي أنشأها التطبيق فقط. بيانات الجهاز مش هتتأثر.','Delete only backups created by this app. Device data stays unchanged.'))+option('both','!',T('الجهاز وGoogle Drive','Device and Google Drive'),T('حذف البيانات المحلية والنسخ الاحتياطية للتطبيق معًا.','Delete local data and this app’s backups together.')):''}
  </div>
  ${gp?'':`<p class="settings-delete-requirement">${T('خيارات حذف نسخ Google Drive بتظهر بعد ربط حساب Google.','Google Drive deletion options appear after you link a Google account.')} <a href="#/settings/user">${T('إدارة الحساب','Manage account')}</a></p>`}
 </section>`,{parent:'#/settings/privacy-controls',parentLabel:T('الخصوصية والبيانات','Privacy and data')});
 document.querySelectorAll('.settings-data-delete [data-delete]').forEach(b=>b.onclick=()=>confirmDataDeletion(b.dataset.delete));
}
async function confirmDataDeletion(mode){let ar=currentLang==='ar',labels={device:ar?'هذا الجهاز فقط':'this device only',drive:'Google Drive only',both:ar?'الجهاز وGoogle Drive':'the device and Google Drive'},counts={};for(const n of STORES.filter(x=>!['settings'].includes(x)))counts[n]=(await all(n)).length;let summary=ar?`سيتم الحذف من: ${labels[mode]}\n\nالسيارات: ${counts.vehicles||0}\nالصيانات: ${counts.maintenanceEntries||0}\nالتفويلات: ${counts.fuelEntries||0}\nالمصروفات: ${counts.expenseEntries||0}\nالمستندات: ${counts.documents||0}\n\nهذا الإجراء لا يمكن التراجع عنه. هل تريد المتابعة؟`:`Delete from: ${labels[mode]}\n\nCars: ${counts.vehicles||0}\nMaintenance: ${counts.maintenanceEntries||0}\nFuel entries: ${counts.fuelEntries||0}\nExpenses: ${counts.expenseEntries||0}\nDocuments: ${counts.documents||0}\n\nThis action cannot be undone. Continue?`;if(!confirm(summary))return;if(mode==='both'&&!confirm(ar?'تأكيد أخير: سيتم حذف بيانات الجهاز والنسخ الاحتياطية على Google Drive.':'Final confirmation: device data and Google Drive backups will be deleted.'))return;try{let gp=(await getSetting('googleProfile'))?.value||null;if(mode==='drive'||mode==='both'){toast(ar?'جاري حذف النسخ من Google Drive...':'Deleting Google Drive backups...');await deleteDriveBackups()}if(mode==='device'||mode==='both')await clearLocalAppData({keepGoogle:!!gp});toast(ar?'تم تنفيذ الحذف بنجاح':'Data deleted successfully');mode==='drive'?settingsData():render()}catch(e){console.error(e);toast(ar?'تعذر إكمال الحذف. راجع الاتصال وحاول مرة أخرى.':'Could not complete deletion. Check your connection and try again.')}}
async function saveJsonBackup(text,filename){
 if(window.TablohNativeApp===true){
  if(!window.TablohPlatform?.shareBackup)throw Error('native-file-share-unavailable');
  await window.TablohPlatform.shareBackup(text,filename);
  toast(T('اتفتحت نافذة المشاركة. اختر حفظ في الملفات وتأكد من وجود النسخة قبل حذف التطبيق أو تغيير الجهاز.','Share chooser opened. Save the file and verify it exists before uninstalling or changing devices.'));
  return false; // A share chooser cannot prove the target saved the file.
 }
 const blob=new Blob([text],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),45000);
 return true;
}
async function exportBackup(){
 try{
  const out=await makeBackupObject(),filename='3al-tabloh-backup-'+localDay()+'.json';
  if(await saveJsonBackup(JSON.stringify(out,null,2),filename))
   telemetryEvent('backup_created',{backup_method:'local'});
 }catch(e){console.warn('Backup export unavailable',e?.message);
  toast(T('تعذر إخراج النسخة الاحتياطية. لم يتم تأكيد حفظ أي ملف.','Backup export could not be completed. No saved file was confirmed.'));
 }
}
async function importBackup(e,opts={}){let file=e.target.files[0];if(!file)return;try{if(file.size>100*1024*1024)throw Error('backup-too-large');let raw=await file.text(),x=JSON.parse(raw);if(x?.format==='3al-tabloh-encrypted-transfer'){let pass=prompt(T('كلمة مرور ملف النقل المشفّر','Encrypted transfer passphrase'));if(pass===null)return;if(!globalThis.AlTablohEncryptedTransfer)throw Error('transfer-unavailable');x=await globalThis.AlTablohEncryptedTransfer.decrypt(raw,pass)}let ok=await applyBackupObject(x);if(!ok)return;telemetryEvent('backup_restored',{backup_method:'local'});toast(currentLang==='ar'?'تم استيراد بيانات الحساب بنجاح':'Account data imported successfully');let v=await activeVehicle();if(opts.fromLogin){v?routePath(opts.fromSettings?'#/settings/user':'#/home'):addScreen()}else render()}catch(err){console.error('Backup import failed:',err);let why=String(err?.message||'');let msg=currentLang==='ar'?'تعذر استيراد الملف':'Could not import backup';if(why.includes('missing-vehicles'))msg=currentLang==='ar'?'الملف لا يحتوي على بيانات سيارات صالحة':'Backup has no valid vehicle data';else if(why.includes('unsupported-format'))msg=currentLang==='ar'?'صيغة النسخة الاحتياطية غير مدعومة':'Unsupported backup format';else if(why.includes('newer-schema'))msg=currentLang==='ar'?'النسخة الاحتياطية أحدث من إصدار التطبيق الحالي':'Backup is newer than this app version';else if(why.includes('JSON'))msg=currentLang==='ar'?'الملف ليس JSON صالحا':'File is not valid JSON';if(why==='inconsistent-odometer')msg=T('بيانات العداد داخل النسخة الاحتياطية غير متسقة. لم تتغير بياناتك الحالية.','Odometer data in the backup is inconsistent. Your current data was not changed.');else if(why.includes('unsafe'))msg=T('مرفقات النسخة غير صالحة أو غير آمنة؛ لم تتغير البيانات','Invalid or unsafe backup attachments; existing data was not changed');else if(/(?:source|renewal|active-vehicle)-(?:reference|cycle)/.test(why))msg=T('روابط البيانات داخل النسخة الاحتياطية غير صالحة أو غير متسقة. لم تتغير بياناتك الحالية.','Backup data references are missing or inconsistent. Your current data was not changed.');else if(/invalid|missing-store|duplicate|orphan|inverted|too-large|too-many/.test(why))msg=T('النسخة تحتوي قيمًا أو روابط غير صالحة؛ لم تتغير البيانات','Backup has invalid values or relationships; existing data was not changed');toast(msg)}finally{e.target.value=''}}

async function render(){try{if(sessionStorage.getItem('3at-legal-resume')){sessionStorage.removeItem('3at-legal-resume');let back;try{back=JSON.parse(sessionStorage.getItem('3at-legal-return')||'null')}catch{}if(back?.mode==='onboarding')return welcome(back.slide);if(back?.mode==='login')return loginScreen(back.fromSettings)}let profile=await getSetting('localProfile'),gp=await getSetting('googleProfile'),v=await activeVehicle(),intro=await getSetting('uiIntroVersion');uiGoogleProfile=gp?.value||null;if(v&&!profile){await saveSetting('localProfile',{name:'مستخدم محلي',mode:'local',migrated:true});profile=await getSetting('localProfile')}if(!intro)return welcome();if(v){if(intro.value!==APP_VERSION)await saveSetting('uiIntroVersion',APP_VERSION);return route()}if(profile)return addScreen();welcome()}catch(e){telemetryUnexpected(e);console.error(e);app.innerHTML=`<main class="screen center"><section class="panel"><h2>تعذر تشغيل قاعدة البيانات</h2><p>${esc(e.message||'خطأ غير معروف')}</p><button data-retry-page class="primary">إعادة المحاولة</button></section></main>`}}
// v0.9.8: presentation helpers keep ISO persistence and schema v6 unchanged.
Object.assign(UI_EN,{'اسم / نوع المصروف':'Expense name / type','نوع المصروف':'Expense type','ترخيص':'Licensing','غسيل وعناية':'Wash & care','مواقف / جراج':'Parking / garage','رسوم وطرق':'Tolls & roads','طوارئ':'Emergency','التاريخ':'Date','مصروف متكرر / تجديد':'Recurring expense / renewal','يتكرر':'Repeat every','شهريا':'Monthly','كل 3 أشهر':'Every 3 months','كل 6 أشهر':'Every 6 months','سنويا':'Yearly','تاريخ الاستحقاق / الانتهاء القادم':'Next due / expiry date','ذكرني قبل':'Remind me before','7 أيام':'7 days','14 يوم':'14 days','30 يوم':'30 days','60 يوم':'60 days','حفظ المصروف':'Save expense'});
function T(ar,en){return currentLang==='ar'?ar:en}
function localDay(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function displayDate(value){if(!value)return '—';let d=value instanceof Date?value:new Date(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value+'T12:00:00':value);return Number.isNaN(+d)?'—':`${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`}
function parseVisibleDate(s){return normalizeFlexibleDate(s)||''}
function dateInputs(root=document){
 root.querySelectorAll('input[type=date]:not([data-date-ready])').forEach(el=>{
  el.dataset.dateReady='1';
  const text=document.createElement('input'),wrap=document.createElement('span'),calendar=document.createElement('span');
  const label=el.getAttribute('aria-label')||el.closest('label')?.textContent.trim()||T('التاريخ','Date');
  wrap.className='civil-date-control';calendar.className='civil-date-calendar';
  calendar.innerHTML=TablohGarajProUI.semanticIcon('calendar');
  text.type='text';text.inputMode='numeric';text.placeholder='DD/MM/YYYY';text.className='date-visible universal-date';
  text.required=el.required;text.disabled=el.disabled;text.value=el.value?displayDate(el.value):'';
  text.setAttribute('aria-label',label+' DD/MM/YYYY');
  el.classList.add('civil-date-native');el.setAttribute('aria-label',T('اختيار التاريخ من التقويم','Choose date from calendar'));
  el.before(wrap);wrap.append(text,calendar);calendar.append(el);
  let updating=false;
  const format=iso=>iso?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4):'';
  const syncText=()=>{if(updating)return;text.value=format(el.value);text.setCustomValidity('')};
  const apply=()=>{const raw=arabicDigitsToAscii(text.value);let iso=parseVisibleDate(raw);
   const valid=!!iso&&(!el.min||iso>=el.min)&&(!el.max||iso<=el.max);
   text.setCustomValidity(raw&&!valid?T('أدخل تاريخًا صحيحًا ضمن النطاق DD/MM/YYYY','Enter a valid date in range DD/MM/YYYY'):'');
   updating=true;el.value=valid?iso:'';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));updating=false;
  };
  text.addEventListener('input',()=>{const s=arabicDigitsToAscii(text.value);if(/^\d{8}$/.test(s))text.value=s.slice(0,2)+'/'+s.slice(2,4)+'/'+s.slice(4);apply()});
  text.addEventListener('blur',()=>{const iso=parseVisibleDate(text.value);if(iso&&!text.validationMessage)text.value=format(iso)});
  el.addEventListener('input',syncText);el.addEventListener('change',syncText);
  el.addEventListener('invalid',()=>{text.reportValidity()});
  new MutationObserver(()=>{text.required=el.required;text.disabled=el.disabled}).observe(el,{attributes:true,attributeFilter:['required','disabled']});
 });
}
new MutationObserver(()=>{dateInputs();TablohGarajProUI.bindDocFields(document);if(currentLang==='en'){let sheet=document.querySelector('.sheet-shade');if(sheet)localizeTree(sheet)}}).observe(document.body,{childList:true,subtree:true});
function validReading(n,v,strict=false,historical=false){return Number.isSafeInteger(n)&&n>=0&&n<=9999999&&(historical|| (strict?n>Number(v.currentOdometer):n>=Number(v.currentOdometer)))}
function odometerEventTime(day){return day===localDay()?now():new Date(day+'T12:00:00').toISOString()}
function odometerSaveWarning(error){return error?.message==='inconsistent-odometer'?T('لم يتم الحفظ: قراءة العداد أو وقت العملية يتعارضان مع سجل السيارة. لم تتغير بياناتك.','Not saved: the odometer reading or event time conflicts with the vehicle history. Your data was not changed.'):T('راجع قراءة العداد وتاريخ العملية؛ يجب أن تتفق مع القراءات السابقة واللاحقة.','Check the odometer and event date; they must agree with earlier and later readings.')}
function readingWarning(){return T('القراءة يجب ألا تقل عن الحالية، وتكون رقما صحيحا حتى 9,999,999 كم.','Use a whole number no lower than the current reading, up to 9,999,999 km.')}
function monthDue(iso,n){let d=new Date(iso+'T12:00:00'),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);let last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return localDay(d)}
function attachPreview(a){if(!safeMedia(a?.data,true))return toast(T('المرفق غير صالح أو غير آمن','Invalid or unsafe attachment'));let pdf=a.type==='application/pdf',d=document.createElement('div');d.className='attachment-lightbox'+(pdf?' pdf-lightbox':'');d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',a.name||T('معاينة المرفق','Attachment preview'));d.innerHTML=`<button type="button" class="preview-close" aria-label="${T('إغلاق','Close')}">×</button>${pdf?`<section class="pdf-preview-card"><b class="pdf-mark">PDF</b><h3>${esc(a.name)}</h3><p>${T('افتح الملف للمعاينة، أو احفظ نسخة على جهازك.','Open the file to preview it, or save a copy on your device.')}</p><div class="row-actions"><a class="primary" data-pdf-open target="_blank" rel="noopener">${T('فتح PDF','Open PDF')}</a><a class="secondary" data-pdf-download>${T('حفظ الملف','Save file')}</a></div></section>${navigator.pdfViewerEnabled?`<iframe title="${esc(a.name)}"></iframe>`:''}`:`<img alt="${esc(a.name)}">`}`;let url=a.data;if(pdf){let bytes=Uint8Array.from(atob(a.data.split(',')[1]),c=>c.charCodeAt(0));url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));let frame=d.querySelector('iframe');if(frame)frame.src=url;d.querySelector('[data-pdf-open]').href=url;let link=d.querySelector('[data-pdf-download]');link.href=url;link.download=a.name||'invoice.pdf'}else d.querySelector('img').src=url;let previous=document.activeElement,close=()=>{d.remove();if(url.startsWith('blob:'))URL.revokeObjectURL(url);document.removeEventListener('keydown',key);previous?.focus()},key=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){let nodes=[...d.querySelectorAll('button,a[href]')],first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};d.onclick=e=>{if(e.target===d||e.target.closest('.preview-close'))close()};document.addEventListener('keydown',key);document.body.append(d);d.querySelector('button').focus()}
function attachmentPicker(host,initial=[]){let files=initial.map(a=>({...a,id:a.id||uid(),status:safeMedia(a.data,true)?'ready':'error'}));host.innerHTML=`<label class="pg6-attachment-select">${TablohGarajProUI.semanticIcon('camera')}<span>${T('إضافة صور أو مستندات','Add photos or documents')}</span><input type="file" multiple accept="image/*,application/pdf" aria-label="${T('اختيار المرفقات','Choose attachments')}"></label><small>${T('صور أو PDF، حتى 15 MB للملف','Images or PDF, up to 15 MB per file')}</small><div class="attachment-grid"></div>`;let grid=host.querySelector('.attachment-grid');function draw(){grid.innerHTML=files.map((a,i)=>`<article class="attachment-tile"><button type="button" data-remove="${i}" aria-label="${T('حذف','Remove')}">×</button><button type="button" class="attachment-open" data-open="${i}">${a.status==='ready'?(a.type==='application/pdf'?'<b>PDF</b>':`<img src="${safeMedia(a.data)}" alt="">`):a.status==='loading'?'<span class="spinner">◌</span>':'⚠'}</button><small>${esc(a.name)}</small>${a.status==='error'?`<button type="button" data-retry="${i}">↻ ${T('إعادة المحاولة','Retry')}</button>`:''}</article>`).join('');grid.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{files.splice(+b.dataset.remove,1);draw()});grid.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{let a=files[+b.dataset.open];if(a.status==='ready')attachPreview(a)});grid.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>prepare(files[+b.dataset.retry]))}
 async function prepare(a){a.status='loading';draw();let timer;try{if(!a.file)throw Error('missing-original-file');if(a.file.size>15*1024*1024||!(a.file.type.startsWith('image/')||a.file.type==='application/pdf'))throw Error('file');let job=a.file.type==='application/pdf'?new Promise((r,j)=>{let fr=new FileReader();fr.onload=()=>r(fr.result);fr.onerror=j;fr.readAsDataURL(a.file)}):fileToImage(a.file,1600,.85);a.data=await Promise.race([job,new Promise((r,j)=>timer=setTimeout(()=>j(Error('timeout')),15000))]);if(!safeMedia(a.data,true))throw Error('unsafe-file');if(files.reduce((n,f)=>n+(f.data?.length||0),0)>48*1024*1024)throw Error('attachments-too-large');a.type=a.data.split(';')[0].slice(5);a.status='ready'}catch{a.status='error'}finally{clearTimeout(timer);draw()}}
 host.querySelector('input').onchange=e=>{for(let file of e.target.files){if(files.length>=30){toast(T('الحد الأقصى 30 مرفقًا','Maximum 30 attachments'));break}let a={id:uid(),file,name:file.name,type:file.type,status:'loading'};files.push(a);prepare(a)}e.target.value=''};draw();return {ready:()=>files.every(a=>a.status==='ready'),values:()=>files.map(({id,name,type,data})=>({id,name,type,data}))};}
const MAINT_ITEMS=['زيت المحرك','فلتر الزيت','فلتر الهواء','فلتر التكييف','البوجيهات','تيل الفرامل','زيت الفرامل','سائل التبريد','زيت الفتيس','البطارية','الإطارات','السيور'];
const MAINT_EN=['Engine oil','Oil filter','Air filter','Cabin filter','Spark plugs','Brake pads','Brake fluid','Coolant','Transmission oil','Battery','Tires','Belts'];
function wireMaintenanceCatalog(form,selected,changed,isPeriodic){
 const find=id=>form.querySelector('#'+id),input=find('maintCatalogSearch'),toggle=find('maintCatalogToggle'),panel=find('maintCatalogPopup'),results=find('maintCatalogResults'),count=find('maintCatalogCount'),add=find('maintCatalogAdd'),done=find('maintCatalogDone'),chips=find('maintSelectedItems'),itemFold=find('itemFold');
 const ar=currentLang==='ar',unified=form.id==='maintUnifiedForm',label=key=>MAINTENANCE_LABELS.has(key)?(ar?key:MAINTENANCE_LABELS.get(key)):key;
 const seed=()=>({mode:'none',km:10000,months:6});
 function setOpen(open){panel.hidden=!open;for(let x of [input,toggle])x.setAttribute('aria-expanded',String(open));if(open)drawResults(true)}
 function drawResults(reset=false){
  const query=input.value.trim(),available=maintenanceCatalogRows(ar,query);
  const prior=results.scrollTop,fragment=document.createDocumentFragment();
  count.textContent=query?T(available.length+' نتيجة',available.length+' results'):T(available.length+' بند بالترتيب الأبجدي',available.length+' items in alphabetical order');
  available.forEach((item,index)=>{
   const button=document.createElement('button'),tick=document.createElement('span');button.type='button';button.className='maint-catalog-option';button.setAttribute('aria-pressed',String(selected.has(item.key)));button.textContent=item.label;tick.textContent=selected.has(item.key)?'✓':'';tick.setAttribute('aria-hidden','true');button.append(tick);
   button.onclick=()=>{selected.has(item.key)?selected.delete(item.key):selected.set(item.key,seed());changed();results.children[index]?.focus({preventScroll:true})};fragment.append(button);
  });results.replaceChildren(fragment);
  let canonical=canonicalMaintenanceName(query),duplicate=[...selected.keys()].some(x=>maintenanceSearchKey(x)===maintenanceSearchKey(canonical));
  add.hidden=!query||!maintenanceSearchKey(query)||available.length>0||duplicate;
  results.scrollTop=reset?0:prior;
 }
 function render(){
  chips.replaceChildren();let names=[...selected.keys()].map(label);
  find('maintItemsSummary').textContent=names.length?(unified?T(num(names.length)+' مختار',names.length+' selected'):names.slice(0,2).join(ar?'، ':', ')+(names.length>2?' +'+(names.length-2):'')):T('اختر بندًا','Choose items');
  const schedules=find('scheduleFold'),applyAll=find('applySchedule');if(schedules)schedules.hidden=!isPeriodic()||!names.length;if(applyAll)applyAll.hidden=names.length<2;
  for(const key of selected.keys()){
   const button=document.createElement('button');button.type='button';button.textContent=label(key)+' ×';button.setAttribute('aria-label',T('إزالة ','Remove ')+label(key));button.onclick=()=>{selected.delete(key);changed();toggle.focus({preventScroll:true})};chips.append(button);
  }
  if(!panel.hidden)drawResults();
 }
 input.addEventListener('focus',()=>setOpen(true));input.addEventListener('input',()=>setOpen(true));
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!add.hidden)add.click()}if(e.key==='ArrowDown'){e.preventDefault();if(panel.hidden)setOpen(true);results.firstElementChild?.focus()}});
 toggle.onclick=()=>setOpen(panel.hidden);done.onclick=()=>{if(unified)input.value='';setOpen(false);toggle.focus({preventScroll:true})};
 panel.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;let row=e.target.closest('.maint-catalog-option');if(row){e.preventDefault();(e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling)?.focus()}});
 form.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();setOpen(false);toggle.focus({preventScroll:true})}});
 form.addEventListener('click',e=>{if(!e.composedPath().includes(itemFold)&&!panel.hidden)setOpen(false)});
 itemFold.addEventListener('toggle',()=>{if(!itemFold.open)setOpen(false)});
 add.onclick=()=>{if(add.hidden)return;let name=canonicalMaintenanceName(input.value);if(name){selected.set(name,seed());input.value='';setOpen(false);changed();toggle.focus({preventScroll:true})}};
 return {render};
}
function maintenanceUnifiedForm(v){
 const selected=new Map(), fallback=()=>({mode:'none',km:0,months:0,nextDate:null});
 bottomSheet(T('صيانة','Maintenance'),`<form id="maintUnifiedForm" class="form sheet-form smart-form maint-record-form maint-unified" novalidate>
 <div class="maint-record-body">
 <section class="maint-fold maint-unified-section" id="itemFold"><div class="maint-unified-head"><b>${T('قطع أو بنود الصيانة','Parts or maintenance items')}</b><span id="maintItemsSummary"></span></div><div class="maint-fold-body">
 <label class="sr-only" for="maintCatalogSearch">${T('ابحث أو اختار بند صيانة','Search or choose a maintenance item')}</label><div class="maint-catalog-entry"><input type="search" id="maintCatalogSearch" maxlength="100" autocomplete="off" aria-controls="maintCatalogPopup" aria-expanded="false" placeholder="${T('ابحث أو اختار بند صيانة','Search or choose a maintenance item')}"><button type="button" class="secondary" id="maintCatalogToggle" aria-controls="maintCatalogPopup" aria-expanded="false" aria-label="${T('عرض القائمة','Show list')}">⌄</button></div>
 <div id="maintCatalogPopup" class="maint-catalog-popup" hidden><span id="maintCatalogCount" role="status"></span><div id="maintCatalogResults" class="maint-catalog-results" role="group" aria-label="${T('نتائج البحث','Search results')}"></div><div class="maint-catalog-actions"><button type="button" class="secondary" id="maintCatalogAdd" hidden>${T('إضافة بند جديد','Add new item')}</button><button type="button" class="secondary" id="maintCatalogDone">${T('تم','Done')}</button></div></div>
 <div id="maintSelectedItems" class="maint-selected-items"></div></div></section>
 <details class="maint-fold" id="unifiedCost"><summary><b id="unifiedCostTitle">${T('التكلفة','Cost')}</b><span id="unifiedCostSummary">${T('اختياري','Optional')}</span></summary><div class="maint-fold-body"><div class="two maint-record-meta"><label>${T('قطع الغيار والمواد','Parts and materials')}<input name="parts" type="number" min="0" step=".01" inputmode="decimal" placeholder="0"></label><label>${T('المصنعية','Labor')}<input name="labor" type="number" min="0" step=".01" inputmode="decimal" placeholder="0"></label></div><small id="unifiedEstimateHint" hidden>${T('التقدير للخطة فقط، مش مصروف.','Estimate for the plan only, not an expense.')}</small></div></details>
 <section class="maint-record-basics maint-unified-state"><b id="unifiedStateHeading">${T('هل تمت الصيانة؟','Was the maintenance completed?')}</b><div class="segmented maint-record-segments" role="group" aria-labelledby="unifiedStateHeading">
 <button type="button" data-maint-state="done" aria-pressed="false">${T('أيوه، تمت','Yes, completed')}</button><button type="button" data-maint-state="planned" aria-pressed="false">${T('لأ، صيانة قادمة','No, upcoming maintenance')}</button></div>
 <div id="unifiedDoneFields" hidden><div class="two maint-record-meta"><label>${T('تاريخ الصيانة','Maintenance date')}<input name="date" type="date" value="${localDay()}"></label><label>${T('العداد وقت الصيانة (كم)','Odometer at service (km)')}<input name="odo" type="number" min="0" max="9999999" step="1" value="${Number(v.currentOdometer)||0}"></label></div><div class="unified-recurring"><label for="unifiedRecurring"><b>${T('صيانة دورية','Recurring maintenance')}</b><small>${T('فعّلها لو عايز تحدد موعد المرة الجاية.','Turn this on to set the next service due point.')}</small></label><input id="unifiedRecurring" type="checkbox"></div></div>
 <div id="unifiedDue" class="unified-due" hidden><b id="unifiedDueHeading"></b><div class="segmented maint-plan-segments" role="group" aria-labelledby="unifiedDueHeading">
 <button type="button" data-maint-due="km" aria-pressed="true" class="active" id="unifiedKmButton"></button><button type="button" data-maint-due="date" aria-pressed="false">${T('بالتاريخ','Date')}</button><button type="button" data-maint-due="both" aria-pressed="false">${T('أيهما أسبق','Whichever first')}</button></div>
 <div class="two maint-record-meta"><label id="unifiedDueKm"><span id="unifiedKmLabel"></span><input name="dueOdo" type="number" step="1" min="1" max="9999999" inputmode="numeric"></label><label id="unifiedDueDate" hidden>${T('التاريخ','Date')}<input name="dueDate" type="date"></label></div><small id="unifiedDueHint"></small></div></section>
 <details class="maint-fold" id="unifiedExtras"><summary><b>${T('تفاصيل إضافية','Additional details')}</b><span>${T('اختياري','Optional')}</span></summary><div class="maint-fold-body"><label id="unifiedWorkField">${T('مركز الصيانة / الميكانيكي','Service center / mechanic')}<input name="place"></label><label id="unifiedDescriptionField">${T('وصف الشغل أو الإصلاح','Work or repair description')}<textarea name="workDescription" rows="2"></textarea></label><label>${T('ملاحظات','Notes')}<textarea name="notes" rows="2"></textarea></label><div id="unifiedAttachments"></div></div></details></div>
 <div class="maint-save-row"><button type="submit" class="primary" disabled>${T('حفظ الصيانة','Save maintenance')}</button></div>
 </form>`);
 const f=document.getElementById('maintUnifiedForm'),find=id=>f.querySelector('#'+id),field=name=>f.elements.namedItem(name),submit=f.querySelector('[type=submit]');
 f.closest('.bottom-sheet').classList.add('maint-record-sheet');
 let state='',mode='km';const kmValues={done:'',planned:''};
 const recurring=find('unifiedRecurring'),attachments=attachmentPicker(find('unifiedAttachments'));
 const picker=wireMaintenanceCatalog(f,selected,()=>picker.render(),()=>false);picker.render();
 function setField(name,active,required=false){const el=field(name);el.disabled=!active;el.required=required&&active}
 function costs(){const a=field('parts'),b=field('labor');find('unifiedCostSummary').textContent=a.value||b.value?money(Number(a.value||0)+Number(b.value||0)):T('اختياري','Optional')}
 function dueHint(){
  const km=Number(field('dueOdo').value||0),odo=Number(field('odo').value||0);
  find('unifiedDueHint').textContent=mode==='both'?T('تستحق الصيانة عند أول شرط يتحقق.','Maintenance is due when the first condition is met.'):state==='done'&&mode==='km'&&km>0?T('تستحق عند قراءة '+num(odo+km)+' كم.','Due at '+num(odo+km)+' km.'):'';
 }
 function sync(){
  const done=state==='done',plan=state==='planned',due=plan||(done&&recurring.checked);
  for(const x of f.querySelectorAll('[data-maint-state],[data-maint-due]')){
   const on=x.dataset.maintState===state||x.dataset.maintDue===mode;x.setAttribute('aria-pressed',String(on));x.classList.toggle('active',on);
  }
  find('unifiedDoneFields').hidden=!done;find('unifiedDue').hidden=!due;
  find('unifiedDueHeading').textContent=done?T('موعد المرة الجاية','Next service due point'):T('ميعاد الاستحقاق','Due point');
  find('unifiedKmButton').textContent=done?T('بعد مسافة','After distance'):T('بالعداد','Odometer');
  find('unifiedKmLabel').textContent=done?T('المسافة بعد الصيانة (كم)','Distance after service (km)'):T('قراءة العداد (كم)','Due odometer (km)');
  find('unifiedDueKm').hidden=!due||mode==='date';find('unifiedDueDate').hidden=!due||mode==='km';
  setField('date',done,true);setField('odo',done,true);setField('dueOdo',due&&mode!=='date',true);setField('dueDate',due&&mode!=='km',true);
  find('unifiedCostTitle').textContent=plan?T('التكلفة التقديرية','Estimated cost'):T('التكلفة','Cost');find('unifiedEstimateHint').hidden=!plan;
  for(const id of ['unifiedWorkField','unifiedDescriptionField','unifiedAttachments'])find(id).hidden=!done;
  setField('place',done);setField('workDescription',done);
  submit.disabled=!state;submit.textContent=plan?T('إضافة للخطة','Add to plan'):T('حفظ الصيانة','Save maintenance');costs();dueHint();
 }
 const dateValues={done:'',planned:''};
 for(const b of f.querySelectorAll('[data-maint-state]'))b.onclick=()=>{
  if(state){kmValues[state]=field('dueOdo').value;dateValues[state]=field('dueDate').value}
  state=b.dataset.maintState;field('dueOdo').value=kmValues[state];field('dueDate').value=dateValues[state];field('dueDate').dispatchEvent(new Event('input'));sync()
 };
 for(const b of f.querySelectorAll('[data-maint-due]'))b.onclick=()=>{mode=b.dataset.maintDue;sync()};
 for(const k of ['parts','labor'])field(k).addEventListener('input',costs);
 for(const k of ['odo','dueOdo'])field(k).addEventListener('input',dueHint);
 recurring.onchange=sync;sync();
 f.onsubmit=e=>{
  e.preventDefault();if(!state)return;
  if(!selected.size){toast(T('اختر قطعة أو بند صيانة','Choose a part or maintenance item'));find('maintCatalogSearch').focus();return}
  for(const el of f.querySelectorAll('input,textarea')){if(!el.disabled&&!el.checkValidity()){const fold=el.closest('details');if(fold)fold.open=true;el.reportValidity();return}}
  const dueDate=mode==='km'?null:field('dueDate').value,odo=Number(field('odo').value), dueKm=mode==='date'?null:Number(field('dueOdo').value);
  const done=state==='done',withNext=done&&recurring.checked;
  if(withNext&&((dueDate&&dueDate<=field('date').value)||(dueKm!==null&&(!Number.isInteger(dueKm)||dueKm<=0||odo+dueKm>9999999)))){toast(T('حدد تاريخًا بعد يوم الصيانة أو مسافة صالحة','Choose a date after the service or a valid distance'));return}
  if(done){
   const planMode=mode==='both'?'km-date':mode;
   const items=new Map([...selected.keys()].map(key=>[key,withNext?{mode:planMode,km:dueKm,months:0,nextDate:dueDate}:fallback()]));
   guardSubmit(e,()=>saveMaintenanceDone(e,v,withNext?'periodic':'oneoff',items,null,attachments));
  }else guardSubmit(e,()=>saveUnifiedMaintenancePlan(v,f,selected,mode,dueKm,dueDate));
 };
}
async function saveUnifiedMaintenancePlan(v,form,selected,mode,dueKm,dueDate){
 const current=await req(store('vehicles').get(v.id));if(!current)return toast(T('السيارة لم تعد موجودة','Car no longer exists'));
 const f=new FormData(form),parts=Number(f.get('parts')||0),labor=Number(f.get('labor')||0),estimate=parts+labor;
 if(!Number.isFinite(estimate)||parts<0||labor<0)return;
 const tx=db.transaction(['maintenanceEntries'],'readwrite'),dest=tx.objectStore('maintenanceEntries'),groupId=uid(),recordedAt=now();let i=0;
 for(const item of selected.keys()){
  const first=i++===0;dest.add({id:uid(),planGroupId:groupId,vehicleId:v.id,recordedAt,type:item,maintenanceKind:'periodic',status:'planned',dueMode:mode,nextDueOdometer:dueKm,nextDueDate:dueDate,notes:String(f.get('notes')||'').trim(),total:0,...(first&&estimate>0?{estimatedTotal:estimate,estimatedPartsCost:parts,estimatedLaborCost:labor}:{})});
 }
 await dataServices.complete(tx);telemetryAdded('maintenance');closeSheet();toast(T('تمت إضافة الصيانة للخطة','Maintenance added to the plan'));maintenanceHub(current);
}
function maintenanceDoneForm(v,plan=null){let selected=new Map(),kind='periodic';if(plan){let raw=String(plan.type||'').trim(),norm=x=>String(x||'').replace(/[\s_\-]+/g,'').replace(/ة/g,'ه'),parts=raw.split(/\s*(?:\+|،|,|\sو(?=[اأإآبتثجحخدذرزسشصضطظعغفقكلمنهوي]))\s*/).filter(Boolean),matched=[];for(let part of parts){let exact=maintenanceStandardNames().find(x=>norm(x)===norm(part));if(exact&&!matched.includes(exact))matched.push(exact)}if(!matched.length){let exact=maintenanceStandardNames().find(x=>norm(x)===norm(raw));if(exact)matched=[exact]}let requestedMode=plan.recurrenceMode||plan.dueMode||'none',mode=requestedMode==='km-date'?'km':(['km','months','both'].includes(requestedMode)?requestedMode:'none'),km=plan.nextKm||((plan.nextDueOdometer&&plan.status==='planned')?Math.max(1,plan.nextDueOdometer-Number(v.currentOdometer||0)):10000),months=plan.nextMonths||6,seed={mode,km,months};if(matched.length&&matched.join('').length>=raw.replace(/[\s+،,و]/g,'').length*.65)matched.forEach(x=>selected.set(x,{...seed}));else selected.set(raw,{...seed})}bottomSheet(T('تسجيل صيانة تمت','Record completed maintenance'),`<form id="maintDoneForm" class="form sheet-form smart-form maint-record-form"><div class="maint-record-body"><section class="maint-record-basics"><div class="segmented maint-record-segments" role="group" aria-label="${T('نوع الصيانة','Maintenance type')}"><button type="button" data-kind="periodic" class="active" aria-pressed="true">${T('صيانة دورية','Periodic maintenance')}</button><button type="button" data-kind="repair" aria-pressed="false">${T('إصلاح / عطل','Repair / breakdown')}</button></div><div class="two maint-record-meta"><label>${T('تاريخ الصيانة','Maintenance date')}<input name="date" type="date" value="${localDay()}" required></label><label>${T('تحديث قراءة العداد','Update odometer')}<input name="odo" type="number" min="0" max="9999999" value="${v.currentOdometer}" required></label></div><p class="field-help maint-record-odo-help">${readingWarning()}</p></section><div id="periodicMaintFields"><details class="maint-fold" id="itemFold"><summary><b>${T('بنود الصيانة','Maintenance items')}</b><span id="maintItemsSummary"></span></summary><div class="maint-fold-body">
 <label for="maintCatalogSearch">${T('ابحث أو اختار بند صيانة','Search or choose a maintenance item')}</label><div class="maint-catalog-entry"><input type="search" id="maintCatalogSearch" maxlength="100" autocomplete="off" aria-controls="maintCatalogPopup" aria-expanded="false" placeholder="${T('مثال: فلتر، تيل، طلمبة','For example: filter, pads, pump')}"><button type="button" class="secondary" id="maintCatalogToggle" aria-controls="maintCatalogPopup" aria-expanded="false" aria-label="${T('عرض القائمة','Show list')}">⌄</button></div>
 <div id="maintCatalogPopup" class="maint-catalog-popup" hidden><span id="maintCatalogCount" role="status"></span><div id="maintCatalogResults" class="maint-catalog-results" role="group" aria-label="${T('نتائج البحث','Search results')}"></div><div class="maint-catalog-actions"><button type="button" class="secondary" id="maintCatalogAdd" hidden>${T('إضافة بند جديد','Add new item')}</button><button type="button" class="secondary" id="maintCatalogDone">${T('تم','Done')}</button></div></div>
 <div id="maintSelectedItems" class="maint-selected-items" aria-label="${T('البنود المختارة','Selected items')}"></div>
 </div></details></div><section id="repairMaintFields" class="maint-repair-card" hidden><label for="maintRepairDescription"><b>${T('وصف الإصلاح / العطل','Repair / breakdown description')}</b><span>${T('مطلوب','Required')}</span></label><textarea id="maintRepairDescription" name="repairDescription" rows="3" aria-describedby="maintRepairExample" placeholder="${T('اكتب اللي اتعمل في العربية','Describe the work carried out')}"></textarea><small id="maintRepairExample">${T('مثال: تغيير طلمبة المياه وإصلاح تسريب دورة التبريد','Example: replaced the water pump and fixed a coolant leak')}</small></section><details class="maint-fold" id="costFold"><summary><b>${T('تكلفة الصيانة','Maintenance cost')}</b><span id="maintCostSummary"></span></summary><div class="maint-fold-body"><div class="two"><label>${T('قطع / مواد','Parts / materials')}<input name="parts" type="number" value="0" min="0" step=".01"></label><label>${T('مصنعية','Labor')}<input name="labor" type="number" value="0" min="0" step=".01"></label></div><div class="calc-card"><span>${T('الإجمالي','Total')}</span><strong id="maintTotal"></strong></div></div></details><details class="maint-fold" id="scheduleFold" hidden><summary><b>${T('موعد الصيانة القادمة','Next maintenance')}</b><span>${T('اختياري','Optional')}</span></summary><div class="maint-fold-body"><div class="next-maint-heading"><button type="button" id="applySchedule" class="secondary" hidden>${T('تطبيق على جميع البنود','Apply to all items')}</button></div><div id="itemSchedules"></div></div></details><details class="maint-fold" id="extraFold"><summary><b>${T('تفاصيل إضافية','Additional details')}</b><span>${T('اختياري','Optional')}</span></summary><div class="maint-fold-body"><label>${T('مركز الصيانة / الميكانيكي','Service center / mechanic')}<input name="place" value="${esc(plan?.place||'')}"></label><label>${T('ملاحظات','Notes')}<textarea name="notes">${esc(plan?.notes||'')}</textarea></label><div id="maintAttachments"></div></div></details></div><div class="maint-save-row"><button class="primary">${T('حفظ الصيانة','Save maintenance')}</button></div></form>`);let f=document.getElementById('maintDoneForm'),attachments=attachmentPicker(document.getElementById('maintAttachments')),host=document.getElementById('itemSchedules'),periodicFields=document.getElementById('periodicMaintFields'),repairFields=document.getElementById('repairMaintFields');const sheet=f.closest('.bottom-sheet');sheet?.classList.add('maint-record-sheet');const title=sheet?.querySelector('.sheet-head h2'),save=f.querySelector('.maint-save-row button');function preview(){let total=money(+f.parts.value + +f.labor.value);document.getElementById('maintTotal').textContent=total;f.querySelector('#maintCostSummary').textContent=total;host.querySelectorAll('.item-schedule').forEach(row=>{let r=selected.get(row.dataset.item),out=[];if(['km','both'].includes(r.mode))out.push((+f.odo.value+Number(r.km)).toLocaleString('en-US')+' '+T('كم','km'));if(['months','both'].includes(r.mode)&&f.date.value)out.push(date(monthDue(f.date.value,Number(r.months))));row.querySelector('output').textContent=out.join(T(' أو ',' or '))})}function draw(){host.innerHTML=[...selected].map(([item,r])=>`<section class="item-schedule" data-item="${esc(item)}"><header><strong><span class="maint-item-icon small">${maintIcon(item)}</span>${esc(maintenanceRecordName({type:item,maintenanceKind:kind},currentLang==='ar'))}</strong><button type="button" data-delete aria-label="${T('حذف','Remove')}">×</button></header><label class="next-maint-toggle"><input type="checkbox" data-next-toggle ${r.mode!=='none'?'checked':''}><span>${T('موعد الصيانة القادمة','Next maintenance')}</span><i></i></label>${r.mode!=='none'?`<div class="schedule-segments"><button type="button" data-mode="both" class="${r.mode==='both'?'active':''}">${T('أيهما أسبق','Whichever first')}</button><button type="button" data-mode="months" class="${r.mode==='months'?'active':''}">${T('بالشهور فقط','Months only')}</button><button type="button" data-mode="km" class="${r.mode==='km'?'active':''}">${T('بالكيلومترات فقط','Km only')}</button></div><div class="two schedule-fields">`: `<div class="no-next-note">${T('لن يتم إنشاء صيانة قادمة لهذا البند','No next maintenance will be created for this item')}</div><div class="two hidden">`}${['km','both'].includes(r.mode)?`<label>${T('المسافة بالكيلومترات','Distance in km')}<input data-km type="number" min="1" max="9999999" step="1" required value="${r.km}"></label>`:''}${['months','both'].includes(r.mode)?`<label>${T('عدد الأشهر','Number of months')}<input data-months type="number" min="1" max="1200" step="1" required value="${r.months}"></label>`:''}</div><output></output></section>`).join('');host.querySelectorAll('.item-schedule').forEach(row=>{let item=row.dataset.item,r=selected.get(item);row.querySelector('[data-next-toggle]').onchange=e=>{r.mode=e.target.checked?(r.mode==='none'?'both':r.mode):'none';draw()};row.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{r.mode=btn.dataset.mode;draw()});row.querySelector('[data-delete]').onclick=()=>{selected.delete(item);draw()};for(let key of ['km','months'])row.querySelector('[data-'+key+']')?.addEventListener('input',e=>{r[key]=+e.target.value;preview()})});picker.render();preview()}function setKind(next){kind=next;const isRepair=kind==='repair';f.querySelectorAll('[data-kind]').forEach(x=>{const active=x.dataset.kind===kind;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active))});
 periodicFields.hidden=isRepair;repairFields.hidden=!isRepair;f.repairDescription.required=isRepair;f.repairDescription.disabled=!isRepair;
 if(title)title.textContent=isRepair?T('تسجيل إصلاح تم','Record completed repair'):T('تسجيل صيانة تمت','Record completed maintenance');
 save.textContent=isRepair?T('حفظ الإصلاح','Save repair'):T('حفظ الصيانة','Save maintenance');
 f.querySelector('#scheduleFold').hidden=isRepair||!selected.size;host.querySelectorAll('input').forEach(input=>{input.disabled=isRepair});
 }
 const picker=wireMaintenanceCatalog(f,selected,draw,()=>kind==='periodic');
 f.addEventListener('invalid',e=>{const fold=e.target.closest('details');if(fold)fold.open=true},true);
 document.getElementById('applySchedule').onclick=()=>{let first=selected.values().next().value;if(first){for(let key of selected.keys())selected.set(key,{...first});draw()}};f.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>setKind(b.dataset.kind));for(let n of ['parts','labor','odo','date'])f[n].addEventListener('input',preview);draw();setKind('periodic');f.onsubmit=e=>{if(kind==='periodic'&&!selected.size)f.querySelector('#itemFold').open=true;guardSubmit(e,()=>saveMaintenanceDone(e,v,kind,selected,plan,attachments))}}
async function saveMaintenanceDone(e,v,kind,selected,plan,attachments){e.preventDefault();let form=e.target,f=new FormData(form),odo=+f.get('odo'),repairDescription=String(f.get('repairDescription')||'').trim();v=await req(store('vehicles').get(v.id));if(!v)return toast(T('السيارة لم تعد موجودة','Car no longer exists'));if(kind!=='repair'&&!selected.size)return toast(T('اختر بند صيانة واحدا على الأقل','Choose at least one maintenance item'));if(kind==='repair'&&!repairDescription)return toast(T('اكتب وصف الإصلاح / العطل','Enter the repair / breakdown description'));if(!validReading(odo,v,false,true))return toast(odometerSaveWarning());if(!attachments.ready())return toast(T('انتظر تجهيز المرفقات أو أعد المحاولة أو احذف المرفق المتعذر','Wait for attachments, retry or remove failed files'));let day=f.get('date');if(!day)return;if(kind==='periodic')for(let r of selected.values()){if(r.mode==='none')continue;if((['km','both','km-date'].includes(r.mode)&&(!Number.isSafeInteger(+r.km)||r.km<=0||odo+(+r.km)>9999999))||(['months','both'].includes(r.mode)&&(!Number.isSafeInteger(+r.months)||r.months<=0||r.months>1200)))return toast(T('راجع دورة الصيانة','Check maintenance schedule'))}let parts=+f.get('parts'),labor=+f.get('labor'),total=parts+labor;if(!Number.isFinite(total)||parts<0||labor<0)return;let t=odometerEventTime(day),visitId=uid(),originalPlan=plan?.originId?await req(store('maintenanceEntries').get(plan.originId)):null,tx=db.transaction(dataServices.odometerStores,'readwrite');if(plan&&!plan.smartKey){let planId=plan.originId||plan.id;tx.objectStore('maintenanceEntries').get(planId).onsuccess=e=>{let current=e.target.result;if(!current||(plan.status==='planned'?current.status!=='planned':!current.nextDueOdometer&&!current.nextDueDate))dataServices.fail(tx,'maintenance-already-completed')};if(plan.status==='planned')tx.objectStore('maintenanceEntries').put({...plan,status:'fulfilled',fulfilledAt:t,nextDueOdometer:null,nextDueDate:null});else if(originalPlan)tx.objectStore('maintenanceEntries').put({...originalPlan,nextDueOdometer:null,nextDueDate:null})}let entries=kind==='repair'?[[repairDescription,{mode:'none',km:null,months:null}]]:[...selected],i=0;for(let [item,r] of entries){let first=i++===0,km=kind==='periodic'&&['km','both','km-date'].includes(r.mode),explicitDate=kind==='periodic'&&['date','km-date'].includes(r.mode)?r.nextDate:null,months=kind==='periodic'&&['months','both'].includes(r.mode),at=first?attachments.values():[];tx.objectStore('maintenanceEntries').add({id:uid(),visitId,vehicleId:v.id,recordedAt:t,odometer:odo,type:item,maintenanceKind:kind,status:'completed',partsCost:first?parts:0,laborCost:first?labor:0,total:first?total:0,place:f.get('place'),notes:f.get('notes'),...(first&&String(f.get('workDescription')||'').trim()?{workDescription:String(f.get('workDescription')).trim()}:{}),attachments:at,receiptData:at.find(a=>a.type.startsWith('image/'))?.data||null,recurrenceMode:kind==='periodic'?r.mode:'none',nextKm:km?+r.km:null,nextDueOdometer:km?odo+(+r.km):null,nextMonths:months?+r.months:null,nextDueDate:months?monthDue(day,+r.months):explicitDate})}let desc=kind==='repair'?repairDescription:[...selected.keys()].join(' + ');if(total>0)tx.objectStore('expenseEntries').add({id:uid(),vehicleId:v.id,recordedAt:t,category:'صيانة',amount:total,odometer:odo,description:desc,source:'maintenance',sourceRef:visitId,auto:true});recordOdo(tx,v,odo,'maintenance',t);let btn=form.querySelector('button.primary');btn.disabled=true;try{await dataServices.complete(tx);telemetryAdded('maintenance');closeSheet();toast(T('تم تسجيل الصيانة','Maintenance saved'));render()}catch(error){btn.disabled=false;toast(odometerSaveWarning(error))}}

function odometerStudioDial(){
 const polar=(degrees,r)=>{const a=degrees*Math.PI/180;return (170+Math.cos(a)*r).toFixed(1)+' '+(147+Math.sin(a)*r).toFixed(1)};
 const arc=(from,to,r)=>'M '+polar(from,r)+' A '+r+' '+r+' 0 '+(to-from>180?1:0)+' 1 '+polar(to,r);
 const ticks=Array.from({length:37},(_,k)=>{const a=144+k*7;return '<path class="'+(k%6===0?'major':'minor')+'" d="M '+polar(a,114)+' L '+polar(a,k%6===0?102:109)+'"/>'}).join('');
 return `<svg id="odoOemDial" viewBox="0 0 340 214" aria-hidden="true" focusable="false"><defs>
 <radialGradient id="odoFace"><stop stop-color="#263d53"/><stop offset=".62" stop-color="#131f2d"/><stop offset="1" stop-color="#080f18"/></radialGradient>
 <linearGradient id="odoChrome" x2=".9" y2="1"><stop stop-color="#465769"/><stop offset=".24" stop-color="#a5b6c2"/><stop offset=".44" stop-color="#293a4d"/><stop offset=".72" stop-color="#142131"/><stop offset="1" stop-color="#5c7082"/></linearGradient>
 <linearGradient id="odoGlass" x2="1" y2="1"><stop stop-color="#d1ecff" stop-opacity=".18"/><stop offset="1" stop-color="#d1ecff" stop-opacity="0"/></linearGradient></defs>
 <path d="${arc(146,394,133)}" fill="none" stroke="#050a10" stroke-width="16"/>
 <path d="${arc(146,394,131)}" fill="none" stroke="url(#odoChrome)" stroke-width="9"/>
 <path d="M 64 214 A 124 124 0 1 1 276 214Z" fill="url(#odoFace)" stroke="#3c5064"/>
 <path d="${arc(144,396,120)}" fill="none" stroke="#597086" stroke-width=".7"/>
 <g id="odoOemTicks">${ticks}</g>
 <path id="odoOemNeedle" d="M 259 147 L 170 150.4 L 155 147 L 170 143.6 Z" fill="#ffa64d" transform="rotate(144 170 147)"/>
 <circle cx="170" cy="147" r="9" fill="#0b1420" stroke="#67829b"/><circle cx="170" cy="147" r="3" fill="#ffac66"/>
 <path d="M 55 102 A 123 123 0 0 1 250 52 Q179 34 55 102Z" fill="url(#odoGlass)"/>
 </svg>`;
}
function odometerStudioDigits(value){
 return String(value).padStart(6,'0').split('').map((d,i,all)=>'<b class="odo-studio-reel'+(i===all.length-1?' accent':'')+'">'+d+'</b>').join('');
}
async function odometerPage(v){
 const readings=(await list('odometerReadings',v.id)).slice().sort((a,b)=>String(b.recordedAt||'').localeCompare(String(a.recordedAt||''))),base=Number(v.currentOdometer||0),last=readings[0]?.recordedAt||v.updatedAt,unit=T('كم','km');
 const vehicle=[v.make,v.model,v.year].filter(Boolean).map(esc).join(' · '),format=n=>n.toLocaleString('en-US');
 shell(`${appHeader()}<section class="odo-studio"><header class="odo-studio-head"><button type="button" id="odoBack" class="secondary" aria-label="${T('رجوع','Back')}">‹</button><div><h1>${T('تحديث قراءة العداد','Update odometer')}</h1><p data-user-text>${vehicle}</p></div></header>
 <form id="odoCluster" class="form odo-studio-form"><section class="odo-studio-panel">
 <div class="odo-studio-face"><div class="odo-oem-dial">${odometerStudioDial()}<output id="odoDelta" class="odo-studio-delta" aria-live="polite"></output></div><div class="odo-oem-window"><small>${T('القراءة الجديدة للعداد','New odometer reading')}</small><button type="button" id="odoDigits" class="odo-studio-reading"><span id="odoDisplay" class="odo-studio-number" aria-hidden="true"></span><span aria-hidden="true">${unit}</span></button><span class="odo-studio-tap">✎ ${T('اضغط على الرقم للكتابة','Tap the reading to type it')}</span></div></div><div class="odo-studio-meta"><div><small>${T('آخر قراءة محفوظة','Last saved reading')}</small><strong><bdi>${format(base)}</bdi> ${unit}</strong></div><div><small>${T('آخر تحديث','Last updated')}</small><strong>${last?date(last):'—'}</strong></div></div></section>
 <div class="odo-studio-controls"><button type="button" class="odo-adjust" data-dir="-1" aria-label="${T('تقليل','Decrease')}">−</button><div class="odo-studio-steps"><small>${T('مقدار الخطوة','Step size')} · ${unit}</small><div role="group" aria-label="${T('مقدار الخطوة','Step size')}">${[1,10,100,1000].map(x=>`<button type="button" data-amount="${x}" aria-pressed="${x===10}" aria-label="${format(x)} ${unit}">${format(x)}</button>`).join('')}</div></div><button type="button" class="odo-adjust plus" data-dir="1" aria-label="${T('زيادة','Increase')}">+</button></div>
 <p class="danger-note" id="odoError" role="status" hidden></p><button class="primary odo-save">${T('حفظ القراءة الجديدة','Save new reading')}</button>
 <section id="odoHistoryPanel" class="odo-studio-history"><header><h2>${T('آخر القراءات','Recent readings')}</h2>${readings.length>3?`<button type="button" id="odoHistoryToggle" aria-controls="odoReadingList" aria-expanded="false">${T('عرض السجل','View history')}</button>`:''}</header><div id="odoReadingList">${readings.map((r,i)=>`<article ${i>=3?'hidden':''}><b><bdi>${format(Number(r.reading))}</bdi> ${unit}</b><time>${date(r.recordedAt)}</time><button type="button" data-odo-edit="${esc(r.id)}">${T('تعديل','Edit')}</button></article>`).join('')||`<p class="muted">${T('لا توجد قراءات سابقة','No previous readings')}</p>`}</div></section></form></section>`,'');
 const f=document.getElementById('odoCluster'),digits=document.getElementById('odoDigits'),display=document.getElementById('odoDisplay'),delta=document.getElementById('odoDelta'),error=document.getElementById('odoError'),save=f.querySelector('.odo-save');let value=base,step=10,holdTimer,holdDelay;
 function update(){
  const range=validReading(value,v,true);display.innerHTML=odometerStudioDigits(value);
  digits.setAttribute('aria-label',T('إدخال القراءة يدويا، القراءة الجديدة ','Enter reading manually. New reading ')+format(value)+' '+unit);
  const difference=Math.max(0,value-base), signed=document.createElement('bdi');signed.dir='ltr';signed.textContent=(difference?'+':'')+format(difference);delta.replaceChildren(T('الفرق: ','Difference: '),signed,' '+unit);
  const indication=Math.atan(difference/50)/(Math.PI/2);
  f.querySelector('#odoOemNeedle').setAttribute('transform','rotate('+(144+252*indication).toFixed(1)+' 170 147)');
  error.hidden=value===base||range;if(!error.hidden)error.textContent=readingWarning();save.disabled=!range;
  f.querySelector('[data-dir="-1"]').disabled=value<=base;f.querySelector('[data-dir="1"]').disabled=value>=9999999;
 }
 const move=dir=>{value=Math.max(base,Math.min(9999999,value+dir*step));update()};
 const stop=()=>{clearTimeout(holdDelay);clearInterval(holdTimer);holdDelay=holdTimer=null};
 f.querySelectorAll('[data-amount]').forEach(b=>b.onclick=()=>{step=Number(b.dataset.amount);for(const x of f.querySelectorAll('[data-amount]'))x.setAttribute('aria-pressed',String(x===b))});
 f.querySelectorAll('.odo-adjust').forEach(b=>{
  const dir=Number(b.dataset.dir);b.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;e.preventDefault();stop();move(dir);holdDelay=setTimeout(()=>{if(b.isConnected)holdTimer=setInterval(()=>b.isConnected&&!b.disabled?move(dir):stop(),110)},420)});
  for(const event of ['pointerup','pointercancel','pointerleave','lostpointercapture'])b.addEventListener(event,stop);
  b.addEventListener('click',e=>{if(e.detail===0)move(dir)});
 });
 digits.onclick=()=>{
  stop();bottomSheet(T('إدخال القراءة يدويًا','Enter odometer reading'),`<form id="odoStudioManualForm" class="form sheet-form">
   <label>${T('القراءة الجديدة (كم)','New reading (km)')}<input id="odoManualInput" type="text" inputmode="numeric" value="${value}" autocomplete="off" spellcheck="false" required></label>
   <p class="field-help">${T('أدخل رقمًا أكبر من آخر قراءة محفوظة.','Enter a number higher than the last saved reading.')}</p>
   <p id="odoDialogError" class="danger-note" role="alert" hidden></p><button class="primary">${T('تحديث القراءة','Update reading')}</button></form>`);
  const edit=document.getElementById('odoStudioManualForm'),input=document.getElementById('odoManualInput'),message=document.getElementById('odoDialogError');
  input.oninput=()=>{message.hidden=true};edit.onsubmit=e=>{e.preventDefault();const raw=arabicDigitsToAscii(input.value).trim().replace(/[\u066c,\s]/g,''),n=/^\d{1,7}$/.test(raw)?Number(raw):NaN;
   if(!validReading(n,v,true)){message.textContent=T('القراءة لازم تكون رقمًا صحيحًا أكبر من المحفوظ، حتى 9,999,999 كم.','Use a whole number greater than the saved reading, up to 9,999,999 km.');message.hidden=false;input.focus();return}
   value=n;closeSheet();update()
  };requestAnimationFrame(()=>{input.focus();input.select()});
 };
 const historyToggle=document.getElementById('odoHistoryToggle');
 if(historyToggle)historyToggle.onclick=()=>{const open=historyToggle.getAttribute('aria-expanded')!=='true';historyToggle.setAttribute('aria-expanded',String(open));historyToggle.textContent=open?T('عرض الأحدث فقط','Show recent only'):T('عرض السجل','View history');[...document.querySelectorAll('#odoReadingList article')].forEach((row,i)=>row.hidden=!open&&i>=3)};
 f.querySelectorAll('[data-odo-edit]').forEach(b=>b.onclick=()=>{const r=readings.find(x=>x.id===b.dataset.odoEdit);if(r)editOdometerForm(v,r)});
 document.getElementById('odoBack').onclick=()=>{stop();history.length>1?history.back():routePath('#/home')};update();
 f.onsubmit=e=>guardSubmit(e,async()=>{e.preventDefault();stop();const n=value,latest=await req(store('vehicles').get(v.id));if(!latest||!validReading(n,latest,true))return toast(readingWarning());
  save.disabled=true;const tx=db.transaction(dataServices.odometerStores,'readwrite');recordOdo(tx,latest,n,'manual',now());try{await dataServices.complete(tx);toast(T('تم حفظ القراءة','Reading saved'));routePath('#/home')}catch(err){save.disabled=false;toast(odometerSaveWarning(err))}
 });
}
function editOdometerForm(v,row){bottomSheet(T('تعديل قراءة سابقة','Edit historical reading'),`<form id="odoEditForm" class="form sheet-form"><label>${T('قراءة العداد','Odometer reading')}<input name="reading" type="number" min="0" max="9999999" step="1" required value="${row.reading}"></label><label>${T('التاريخ','Date')}<input name="date" type="date" required value="${localDay(new Date(row.recordedAt))}"></label><p class="field-help">${T('يجب أن تتفق القراءة والتاريخ مع السجلات السابقة واللاحقة. القراءات المرتبطة بعمليات أخرى محمية.','Reading and date must agree with earlier and later records. Readings linked to other operations are protected.')}</p><p id="odoEditError" class="danger-note" role="alert"></p><button class="primary">${T('حفظ التعديلات','Save changes')}</button></form>`);let f=document.getElementById('odoEditForm');f.onsubmit=e=>guardSubmit(e,async()=>{let day=f.date.value,n=Number(f.reading.value);if(!TablohCore.validDate(day)||!Number.isSafeInteger(n)||n<0||n>9999999)return;let recordedAt=day===localDay(new Date(row.recordedAt))?row.recordedAt:new Date(day+'T12:00:00').toISOString();try{await dataServices.editOdometer({...row,reading:n,recordedAt,updatedAt:now()},row);closeSheet();await render()}catch(error){document.getElementById('odoEditError').textContent=error.message==='linked-odometer'?T('هذه القراءة مرتبطة بعملية مسجلة ولا يمكن تغييرها بصورة مستقلة.','This reading is linked to a recorded operation and cannot be changed independently.'):T('تعذر التعديل: القراءة أو التاريخ لا يتفقان مع سجل السيارة، أو تغير السجل. لم تتغير البيانات.','Reading or date conflicts with the vehicle history, or the record has changed. No data was changed.')}})}
function fuelSvg(name){const map={pump:'fuel',calendar:'calendar',money:'wallet',drop:'droplet',calc:'calculator',gauge:'gauge',save:'save',undo:'undo',edit:'edit'};return TablohGarajProUI.semanticIcon(map[name]||'fuel')}
function fuelDigits(value){const masks={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgecd',7:'abc',8:'abcdefg',9:'abcdfg'};return String(value).split('').map(c=>c==='.'?'<i class="fd-dot"></i>':`<i class="fd-digit">${'abcdefg'.split('').map(k=>`<b class="seg-${k} ${(masks[c]||'').includes(k)?'lit':''}"></b>`).join('')}</i>`).join('')}
function leaveFuel(){let dest=history.state?.fuelReturn||'#/home';if(dest==='#/refuel')dest='#/home';history.replaceState(null,'',dest);render()}
async function fuelForm(v){
 const prices=await fuelPrices(),preferred=preferredFuelType(v),electricOnly=v.vehicleKind==='scooter_electric';
 const quickTypes=electricOnly?[FUEL_ELECTRIC]:['بنزين 95','بنزين 92','سولار'];
 const extraTypes=electricOnly?[]:FUEL_TYPES.filter(x=>!quickTypes.includes(x));
 closeSheet();
 shell(`${appHeader()}<section class="refuel-page"><header class="rf-header"><h1><span class="rf-title-icon">${TablohGarajProUI.img('fuel')}</span>${T('تسجيل وقود أو شحن','Record fuel or charging')}</h1><button type="button" id="rfBack" aria-label="${T('إغلاق','Close')}">×</button></header><form id="fuelSheet" class="rf-form"><p id="rfOfficialPriceNotice" class="field-help" aria-live="polite" hidden></p><div class="rf-car"><div class="rf-car-text"><b>${esc(v.make)} ${esc(v.model)} ${v.year||''}</b><small>${T('العداد الحالي','Current odometer')} <span dir="ltr">${Number(v.currentOdometer).toLocaleString('en-US')}</span> ${T('كم','km')}</small></div>${vehiclePhoto(v)}</div><div class="rf-machine"><section class="rf-types" aria-label="${T('نوع الوقود','Fuel type')}">${quickTypes.map(x=>`<button type="button" data-fuel="${x}" aria-pressed="${x===preferred}" class="${x===preferred?'active':''}">${fuelSvg('pump')}<span>${fuelName(x)}</span></button>`).join('')}${extraTypes.length?`<select id="rfOtherFuel" aria-label="${T('أنواع الوقود والشحن الأخرى','Other fuel and charging options')}"><option value="">${T('نوع آخر','Other type')}</option>${extraTypes.map(x=>`<option value="${x}" ${x===preferred?'selected':''}>${fuelName(x)}</option>`).join('')}</select>`:''}</section><input type="hidden" name="fuelType" value="${esc(preferred)}"><section class="rf-display"><label for="rfPrice">${T('سعر الوحدة','Price per unit')}</label><span class="rf-price-unit"><b id="rfPriceUnit"></b> ${fuelSvg('edit')}</span><div id="rfDigits" class="rf-digits" aria-hidden="true"></div><input id="rfPrice" name="price" type="number" min="0.01" max="99999" step="any" inputmode="decimal" required aria-label="${T('تعديل سعر الوحدة','Edit price per unit')}"></section><div class="rf-mode"><button type="button" data-mode="amount" class="active" aria-pressed="true">${T('المبلغ المدفوع','Amount paid')}</button><button type="button" data-mode="liters" aria-pressed="false">${T('الكمية','Quantity')}</button></div><div class="rf-entry"><span class="rf-cash">${fuelSvg('money')}</span><label id="amountField"><input name="amount" aria-label="${T('المبلغ المدفوع','Amount paid')}" type="number" min="0.01" step="any" inputmode="decimal" required placeholder="0"><small>${T('جنيه','EGP')}</small></label><label id="litersField" class="hidden"><input name="liters" disabled aria-label="${T('كمية الوقود','Fuel quantity')}" type="number" min="0.01" step="any" inputmode="decimal" placeholder="0"><small data-rf-quantity-unit></small></label><button type="button" data-value="-1" aria-label="${T('تقليل','Decrease')}">−</button><button type="button" data-value="1" aria-label="${T('زيادة','Increase')}">+</button></div><div class="rf-nozzle" aria-hidden="true"><img src="assets/garaj-pro/illustrations/fuelheader.png" alt=""></div><section class="rf-results" aria-live="polite"><div><i>${fuelSvg('calc')}</i><span>${T('التكلفة الإجمالية','Total cost')}<strong id="fuelTotal">0</strong><small>${T('جنيه','EGP')}</small></span></div><div><i>${fuelSvg('drop')}</i><span>${T('الكمية','Quantity')}<strong id="fuelLiters">0.00</strong><small data-rf-quantity-unit></small></span></div></section></div><section class="rf-lower"><h2>${fuelSvg('gauge')}${T('تحديث العداد','Update odometer')}</h2><div class="rf-odo"><label><input name="odo" aria-label="${T('قراءة العداد','Odometer reading')}" type="number" min="0" max="9999999" step="1" value="${v.currentOdometer}" required><span>${T('كم','km')}</span></label><button type="button" data-step="1" aria-label="${T('زيادة العداد','Increase odometer')}">+</button><button type="button" data-step="-1" aria-label="${T('تقليل العداد','Decrease odometer')}">−</button></div><div class="rf-quick">${[50,100,500,1000,5000].map(n=>`<button type="button" data-step="${n}">+ ${n.toLocaleString('en-US')}</button>`).join('')}</div><p id="rfError" role="alert" hidden></p><h2>${fuelSvg('calendar')}${T('تاريخ العملية','Entry date')}</h2><label class="rf-date">${fuelSvg('calendar')}<input name="date" type="date" value="${localDay()}" required aria-label="${T('تاريخ العملية','Entry date')}"></label><details class="rf-extra"><summary>${T('تفاصيل إضافية (اختياري)','Additional details (optional)')}</summary><label class="rf-full" id="rfFull"><input name="full" type="checkbox">${T('تفويلة كاملة','Full tank')}</label><label>${T('المحطة','Station')}<input name="station"></label><label>${T('ملاحظات','Notes')}<textarea name="notes"></textarea></label></details><div class="rf-actions"><button class="rf-save" type="submit">${fuelSvg('save')}${T('حفظ العملية','Save entry')}</button><button id="rfCancel" type="button">${fuelSvg('undo')}${T('إلغاء','Cancel')}</button></div></section></form></section>`,'home');
 window.scrollTo(0,0);document.getElementById('rfBack').onclick=document.getElementById('rfCancel').onclick=leaveFuel;
 const f=document.getElementById('fuelSheet'),other=document.getElementById('rfOtherFuel'),notice=document.getElementById('rfOfficialPriceNotice');let mode='amount';
 const editedPrices=new Map();
 const showOfficialNotice=()=>{
  if(electricOnly||f.fuelType.value===FUEL_ELECTRIC||!f.isConnected)return;
  void updateFuelPriceSettings({type:'notice',isActive:()=>f.isConnected&&f.fuelType.value!==FUEL_ELECTRIC}).then(result=>{
   if(!result?.notice||!f.isConnected)return;
   const issued=date(new Date(result.notice.publishedAt).toISOString());
   notice.textContent=T('تم تحديث أسعار البنزين والسولار والغاز. تاريخ السريان: ','Petrol, diesel and CNG prices were updated. Effective: ')+issued;
   notice.hidden=false;
  }).catch(()=>{});
 };
 const calc=()=>{const p=+f.price.value,{total,value}=fuelEntryAmounts(+f.liters.value,p,+f.amount.value,mode);document.getElementById('fuelTotal').textContent=Number.isFinite(total)?total.toLocaleString('en-US',{maximumFractionDigits:2}):'—';document.getElementById('fuelLiters').textContent=Number.isFinite(value)?value.toFixed(2):'—';document.getElementById('rfDigits').innerHTML=fuelDigits(p>0&&p<=99999?p.toFixed(2):'0.00')};
 const choose=type=>{
  if(!FUEL_TYPES.includes(type)||(electricOnly&&type!==FUEL_ELECTRIC))return;
  const previous=f.fuelType.value,unit=fuelUnit(type);
  if(previous!==type&&fuelUnit(previous)!==unit){f.amount.value='';f.liters.value='';f.full.checked=false}
  f.fuelType.value=type;f.price.min=unit==='kWh'?'0':'0.01';f.price.value=editedPrices.get(type)?.value??(prices[type]>0?String(prices[type]):'');
  f.querySelectorAll('[data-fuel]').forEach(b=>{const active=b.dataset.fuel===type;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  if(other)other.value=extraTypes.includes(type)?type:'';
  document.querySelectorAll('[data-rf-quantity-unit]').forEach(node=>{node.textContent=fuelUnitLabel(unit)});
  document.getElementById('rfPriceUnit').textContent=T('جنيه','EGP')+'/'+fuelUnitLabel(unit);
  const full=document.getElementById('rfFull');full.hidden=unit==='kWh';f.full.disabled=full.hidden;
  calc();showOfficialNotice();
 };
 watchFuelPriceForm(f,values=>{Object.assign(prices,values);choose(f.fuelType.value)});
 f.querySelectorAll('[data-fuel]').forEach(b=>b.onclick=()=>choose(b.dataset.fuel));
 if(other)other.onchange=e=>choose(e.target.value);
 f.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{const next=b.dataset.mode;if(next===mode)return;const price=+f.price.value;if(next==='liters'&&price>0&&f.amount.value)f.liters.value=String(+f.amount.value/price);if(next==='amount'&&price>0&&f.liters.value)f.amount.value=String(+f.liters.value*price);mode=next;f.amount.required=mode==='amount';f.liters.required=mode==='liters';f.amount.disabled=mode!=='amount';f.liters.disabled=mode!=='liters';f.querySelectorAll('[data-mode]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});document.getElementById('amountField').classList.toggle('hidden',mode!=='amount');document.getElementById('litersField').classList.toggle('hidden',mode!=='liters');calc()});
 f.price.oninput=()=>{editedPrices.set(f.fuelType.value,{value:f.price.value,at:Date.now()});calc()};
 for(const n of ['amount','liters'])f[n].oninput=calc;
 f.querySelectorAll('[data-value]').forEach(b=>b.onclick=()=>{const input=mode==='amount'?f.amount:f.liters;input.value=Math.max(0,Math.round(((+input.value||0)+Number(b.dataset.value)*(mode==='amount'?10:1))*100)/100);calc()});
 const validateOdo=()=>{const bad=!validReading(+f.odo.value,v,false,true);f.odo.setCustomValidity(bad?readingWarning():'');document.getElementById('rfError').hidden=!bad;document.getElementById('rfError').textContent=bad?readingWarning():''};f.odo.oninput=validateOdo;
 f.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{f.odo.value=Math.max(0,Math.min(9999999,(+f.odo.value||0)+Number(b.dataset.step)));validateOdo()});
 f.onsubmit=async e=>{e.preventDefault();if(f.dataset.saving)return;validateOdo();if(!f.reportValidity())return;f.dataset.saving='1';const button=f.querySelector('[type=submit]');button.disabled=true;try{const latest=await req(store('vehicles').get(v.id));if(!latest){toast(T('المركبة لم تعد متاحة','Vehicle is no longer available'));return}if(!validReading(+f.odo.value,latest,false,true)){v=latest;validateOdo();delete f.dataset.saving;button.disabled=false;return}await saveFuel(e,latest,mode,editedPrices.get(f.fuelType.value)?.at??null)}catch{toast(T('تعذر الحفظ، حاول مرة أخرى','Save failed. Please retry'))}finally{delete f.dataset.saving;button.disabled=false}};choose(preferred);
 globalThis.TablohReceiptReview?.attach(f,{kind:'fuel',language:currentLang});
}


document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')activeVehicle().then(v=>v&&dispatchDueWebNotifications(v)).catch(()=>{})});
async function printVehicleReport(v,period='all'){
  const ar=currentLang==='ar',w=window.open('','_blank');
  if(!w)return toast(T('اسمح بفتح نافذة التقرير','Allow the report popup'));
  w.document.write('<p>…</p>');w.document.close();
  try {
    const {renderVehicleReport}=await import('./vehicle-report.mjs?v=4');
    if(w.closed)return;
    await renderVehicleReport(w,v,period,ar,{
      data,TablohCore,fuelConsumptionMetrics,vehicleSnapshot,esc,T,date,localDay,APP_VERSION,
      detailRow,num,fuelName,fuelQuantity,fuelUnitLabel,fuelUnit,
      fuelUnitPrice,money,maintenanceRecordName,UI_EN,isCurrentDocument,fuelRateLabel,
      energyPurchasesText
    });
  } catch(error) {
    console.error(error);
    if(!w.closed)w.document.body.textContent=T('تعذر إنشاء التقرير؛ حاول مجدداً','Could not create report; retry');
  }
}

async function attachmentsCenter(){
 let ar=currentLang==='ar',vehicles=await all('vehicles'),vehicleMap=new Map(vehicles.map(v=>[v.id,v]));
 let docs=await all('documents'),maint=await all('maintenanceEntries'),expenses=await all('expenseEntries'),items=[];
 const add=(storeName,row,a,index,kind,legacy=false)=>{if(!a?.data)return;let v=vehicleMap.get(row.vehicleId);items.push({storeName,rowId:row.id,attachmentIndex:index,attachmentId:a.id,legacy,vehicleId:row.vehicleId,vehicleName:v?`${v.make||''} ${v.model||''}`.trim():'—',kind,name:a.name||kind,type:a.type||'image/jpeg',data:a.data,recordedAt:row.recordedAt||row.createdAt||'',sourceTitle:row.type||row.category||kind})};
 for(const row of docs)(row.attachments||[]).forEach((a,i)=>add('documents',row,a,i,'document'));
 for(const row of maint){let aa=row.attachments||[];aa.forEach((a,i)=>add('maintenanceEntries',row,a,i,'maintenance'));if(!aa.length&&row.receiptData)add('maintenanceEntries',row,{name:row.type||'فاتورة صيانة',type:'image/jpeg',data:row.receiptData},0,'maintenance',true)}
 for(const row of expenses){(row.attachments||[]).forEach((a,i)=>add('expenseEntries',row,a,i,'expense'));if(!row.attachments?.length&&row.receiptData)add('expenseEntries',row,{name:row.category,type:'image/jpeg',data:row.receiptData},0,'expense',true)}
 items.sort((a,b)=>String(b.recordedAt).localeCompare(String(a.recordedAt)));
 shell(`${appHeader(ar?'مركز المرفقات':'Attachments center')}<section class="attachments-center-page"><section class="attachment-center-toolbar"><select id="attVehicle"><option value="all">${ar?'كل السيارات':'All cars'}</option>${vehicles.map(v=>`<option value="${esc(v.id)}">${esc((v.make||'')+' '+(v.model||''))}</option>`).join('')}</select><select id="attType"><option value="all">${ar?'كل الأنواع':'All types'}</option><option value="document">${ar?'مستندات':'Documents'}</option><option value="maintenance">${ar?'صيانة وفواتير':'Maintenance & invoices'}</option><option value="expense">${ar?'مصروفات':'Expenses'}</option></select><input id="attSearch" type="search" placeholder="${ar?'بحث باسم الملف أو السيارة':'Search file or car'}"></section><section id="attSummary" class="attachment-center-summary"></section><section id="attGrid" class="attachment-center-grid"></section></section>`,'');
 let grid=document.getElementById('attGrid'),summary=document.getElementById('attSummary'),vf=document.getElementById('attVehicle'),tf=document.getElementById('attType'),q=document.getElementById('attSearch');
 const draw=()=>{let term=q.value.trim().toLowerCase(),filtered=items.filter(x=>(vf.value==='all'||x.vehicleId===vf.value)&&(tf.value==='all'||x.kind===tf.value)&&(!term||`${x.name} ${x.vehicleName} ${x.sourceTitle}`.toLowerCase().includes(term)));summary.innerHTML=`<article><small>${ar?'إجمالي المرفقات':'Total attachments'}</small><strong>${filtered.length}</strong></article><article><small>${ar?'صور':'Images'}</small><strong>${filtered.filter(x=>x.type!=='application/pdf').length}</strong></article><article><small>PDF</small><strong>${filtered.filter(x=>x.type==='application/pdf').length}</strong></article>`;grid.innerHTML=filtered.map((x,i)=>`<article class="attachment-center-card"><button class="attachment-center-preview" data-open="${i}">${x.type==='application/pdf'?'<b class="pdf-mark">PDF</b>':`<img src="${safeMedia(x.data)}" alt="">`}</button><div class="attachment-center-info"><strong title="${esc(x.name)}">${esc(x.name)}</strong><small>${esc(x.vehicleName)} • ${esc(ar?(x.kind==='document'?'مستند':x.kind==='expense'?'مصروف':'صيانة'):(x.kind==='document'?'Document':x.kind==='expense'?'Expense':'Maintenance'))}</small><small>${x.recordedAt?date(x.recordedAt):''}</small></div><div class="attachment-center-actions"><button class="secondary" data-open="${i}">${ar?'عرض':'View'}</button><button class="textbtn danger" data-delete="${i}">${ar?'حذف المرفق':'Remove'}</button></div></article>`).join('')||`<section class="panel empty-attachments"><b>${ar?'لا توجد مرفقات مطابقة':'No matching attachments'}</b><p>${ar?'ستظهر هنا مرفقات المستندات والصيانة تلقائيا.':'Document and maintenance attachments appear here automatically.'}</p></section>`;grid.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>attachPreview(filtered[+b.dataset.open]));grid.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{let x=filtered[+b.dataset.delete];if(!confirm(ar?'حذف هذا المرفق فقط؟ لن يتم حذف السجل الأصلي.':'Remove this attachment only? The original record will not be deleted.'))return;try{await removeAttachmentAtomic(x)}catch{return toast(T('تعذر حذف المرفق','Could not remove attachment'))}toast(ar?'تم حذف المرفق فقط':'Attachment removed');attachmentsCenter()})};
 [vf,tf].forEach(el=>el.onchange=draw);q.oninput=draw;draw();
}

applyLocale();applyTheme();matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(!localStorage.getItem('3at-theme'))applyTheme()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&db)activeVehicle().then(v=>syncNativeReminders(v)).catch(()=>{})});new MutationObserver(()=>{if(currentLang==='en')localizeTree(app)}).observe(app,{childList:true,subtree:true});window.addEventListener('hashchange',()=>route());splash();if(currentLang==='en')localizeTree(app);const bootStarted=Date.now();let bootDone=false;const bootFail=setTimeout(()=>{if(bootDone)return;app.innerHTML=`<main class="screen center startup-error"><section class="panel"><h2>${currentLang==='en'?'Startup is taking too long':'استغرق بدء التشغيل وقتا طويلا'}</h2><p>${currentLang==='en'?'Your data is safe. Retry the app.':'بياناتك محفوظة. أعد محاولة تشغيل التطبيق.'}</p><button id="bootRetry" class="primary">${currentLang==='en'?'Retry':'إعادة المحاولة'}</button></section></main>`;document.getElementById('bootRetry').onclick=()=>location.reload()},7000);openDB().then(async d=>{db=d;mountOfficialFuelPrices();try{await dataServices.purgeRetiredSettings()}catch(error){console.error('Retired settings cleanup failed:',error)}bootDone=true;clearTimeout(bootFail);const wait=Math.max(0,450-(Date.now()-bootStarted));setTimeout(async()=>{await render();mountAppCoreUpdateNotices()},wait)}).catch(e=>{bootDone=true;clearTimeout(bootFail);telemetryUnexpected(e);console.error(e);app.innerHTML=`<main class="screen center"><section class="panel"><h2>${currentLang==='en'?'Could not open local storage':'تعذر فتح التخزين المحلي'}</h2><p>${currentLang==='en'?'Retry the app. Your stored data has not been deleted.':'أعد محاولة تشغيل التطبيق. لم يتم حذف بياناتك المحفوظة.'}</p><button data-retry-page class="primary">${currentLang==='en'?'Retry':'إعادة المحاولة'}</button></section></main>`});
document.addEventListener('click',event=>{
 const link=event.target.closest?.('[data-appcore-update]');
 if(link&&window.TablohNativeApp===true){event.preventDefault();openAppCoreUpdate()}
});
// Android foreground policy recovery is independent of FCM delivery and notification permission.
function mountAppCoreUpdateNotices(){
 if(window.TablohNativeApp!==true||window.top!==window)return;
 const plugin=window.Capacitor?.Plugins?.TablohAppCore;
 const CHECK_EVERY_MS=60000;
 let inFlight=false,queued=false,lastCheck=-Infinity,poll=null,observer=null,wasSafe=false;
 const offered=new Set();
 const safeToOffer=()=>document.visibilityState==='visible'&&
  ['#/home','#/settings','#/settings/about'].includes((location.hash||'#/home').split('?')[0])&&
  !document.querySelector('#tabloh-startup,.sheet-shade,.notification-layer,dialog[open],#firstCarForm,.entry.onboarding-v05');
 const offer=release=>{
  if(!release||offered.has(release.code)||!safeToOffer())return;
  openAppCoreUpdate(release);
  offered.add(release.code);
 };
 const read=async(trigger='foreground')=>{
  const update=window.TablohAppCoreUpdate;
  if(document.visibilityState!=='visible'||!update?.checkForeground)return;
  if(inFlight){if(trigger==='push')queued=true;return}
  inFlight=true;
  try{
   let noticeCode=0;
   if(trigger==='push'||trigger==='startup'){
    try{const notice=await plugin?.readUpdateNotice?.({consume:false,language:currentLang});noticeCode=notice?.code||0}catch{}
   }
   if(document.visibilityState!=='visible'||(!noticeCode&&!safeToOffer()))return;
   if(!noticeCode&&trigger!=='online'&&Date.now()-lastCheck<20000)return;
   lastCheck=Date.now();
   const release=await update.checkForeground();
   if(release&&!safeToOffer())lastCheck=0;
   offer(release);
   // On a blocked screen keep pending native evidence; acknowledge only a matching visible offer.
   if(noticeCode&&release?.code===noticeCode&&offered.has(noticeCode)&&document.visibilityState==='visible'){
    try{await plugin?.readUpdateNotice?.({consume:true,language:currentLang})}catch{}
   }
  }catch{/* Offline or stopped updates must not generate an offer. */}
  finally{inFlight=false;if(queued){queued=false;void read('push')}}
 };
 Promise.resolve(plugin?.addListener?.('appcoreUpdateNotice',()=>void read('push'))).catch(()=>{});
 const cancelPoll=()=>{if(poll!==null){window.clearTimeout?.(poll);poll=null}};
 const schedulePoll=()=>{
  cancelPoll();
  if(document.visibilityState!=='visible'||!window.setTimeout)return;
  poll=window.setTimeout(()=>{poll=null;void read();schedulePoll()},CHECK_EVERY_MS);
 };
 const onForeground=()=>{void read();schedulePoll()};
 // A cold-start splash or a dialog can block the first offer. Recheck when
 // the obstruction closes, including when the hash stayed on Home.
 wasSafe=safeToOffer();
 if(typeof MutationObserver==='function'&&document.body){
  observer=new MutationObserver(()=>{
   const safe=safeToOffer();
   if(safe&&!wasSafe){lastCheck=-Infinity;void read()}
   wasSafe=safe;
  });
  observer.observe(document.body,{childList:true});
 }
 document.addEventListener('visibilitychange',onForeground);
 window.addEventListener('hashchange',onForeground);
 window.addEventListener('focus',onForeground);
 window.addEventListener('pagehide',()=>{cancelPoll();observer?.disconnect()});
 window.addEventListener('pageshow',onForeground);
 window.addEventListener('online',()=>void read('online'));
 if(document.readyState!=='complete')window.addEventListener('load',()=>void read('startup'),{once:true});
 Promise.resolve(window.Capacitor?.Plugins?.App?.addListener?.('appStateChange',state=>{if(state.isActive)void read()})).catch(()=>{});
 void read('startup');schedulePoll();
}
function isCurrentDocument(d){return TablohCore.isCurrentDocument(d)}
function saveDocumentAtomic(row,previousId=null,expected=null){return dataServices.document(row,previousId,expected)}
async function deleteVehicleAtomic(id){const result=await dataServices.deleteVehicle(id);void syncNativeReminders(null).catch(()=>{});return result}
function removeAttachmentAtomic(x){return dataServices.removeAttachment(x)}
function safeMedia(value,pdf=false){return TablohCore.safeMedia(value,pdf)}
function financialMetrics(s,start=null){return TablohCore.finance(s,start)}
async function guardSubmit(e,save){e.preventDefault();let form=e.target;if(form.dataset.busy==='1')return;form.dataset.busy='1';let buttons=[...form.querySelectorAll('button:not([type=button])')];buttons.forEach(b=>b.disabled=true);try{await save()}catch(error){telemetryUnexpected(error);toast(T('تعذر الحفظ؛ راجع البيانات أو أعد فتح الشاشة','Save failed; check values or reopen the form'))}finally{delete form.dataset.busy;buttons.forEach(b=>b.disabled=false)}}
async function exportEncryptedBackup(){
 const password=prompt(T('أدخل كلمة مرور من 8 أحرف على الأقل. فقدانها يمنع استعادة النسخة.','Enter at least 8 characters. A lost password cannot be recovered.'));
 if(password===null)return;
 if(password.length<8)return toast(T('كلمة المرور قصيرة','Password is too short'));
 try{
  const out=await TablohCore.encryptBackup(await makeBackupObject(),password);
  const filename='3al-tabloh-encrypted-'+localDay()+'.json';
  if(await saveJsonBackup(JSON.stringify(out),filename))
   telemetryEvent('backup_created',{backup_method:'local'});
 }catch(e){
  console.warn('Encrypted backup export unavailable',e?.message);
  toast(T('تعذر إخراج النسخة المشفرة. تأكد من صلاحيات المشاركة ومساحة التخزين.','Encrypted backup could not be shared. Check storage and sharing availability.'));
 }
}
function notificationSignature(a){return [a.severity,a.raw?.expiryDate||'',a.raw?.nextDueDate||'',a.raw?.nextDueOdometer??'',a.raw?.renewalGroupId||'',...(a.kind==='document'?[TablohGarajPro.stage(a.raw,localDay())||'']:[])].join('|')}
function expenseForm(v,existing=null){bottomSheet(existing?T('تعديل المصروف','Edit expense'):'إضافة مصروف',`<form id="expenseSheet" class="form sheet-form"><label>نوع المصروف<select name="category"><option>ترخيص</option><option>تأمين</option><option value="رسوم وطرق">${T('رسوم وطرق (كارتة)','Tolls & roads')}</option><option>غسيل وعناية</option><option>مواقف / جراج</option><option>مخالفة</option><option>إكسسوارات</option><option>طوارئ</option><option value="أخرى">أخرى</option></select></label><label id="otherExpenseField" class="hidden">اسم / نوع المصروف<input name="otherName" maxlength="100"></label><label>المبلغ<input name="amount" type="number" step=".01" min="0" required></label><label>التاريخ<input name="date" type="date" value="${localDay()}"></label><label>الوصف<input name="description"></label><label>ملاحظات<textarea name="notes"></textarea></label><label class="check"><input name="recurring" id="recurringExpense" type="checkbox"> مصروف متكرر / تجديد</label><div id="recurringFields" class="hidden"><label>يتكرر<select name="repeatEvery"><option value="1m">شهريا</option><option value="3m">كل 3 أشهر</option><option value="6m">كل 6 أشهر</option><option value="12m">سنويا</option></select></label><label>تاريخ الاستحقاق / الانتهاء القادم<input name="nextDueDate" type="date"></label><label>ذكرني قبل<select name="remindDays"><option value="7">7 أيام</option><option value="14">14 يوم</option><option value="30" selected>30 يوم</option><option value="60">60 يوم</option></select></label></div><div id="expenseAttachments"></div><button class="primary">حفظ المصروف</button></form>`);document.getElementById('recurringExpense')?.addEventListener('change',e=>document.getElementById('recurringFields').classList.toggle('hidden',!e.target.checked));let ef=document.getElementById('expenseSheet');ef.category.onchange=()=>{let other=ef.category.value==='أخرى';document.getElementById('otherExpenseField').classList.toggle('hidden',!other);ef.otherName.required=other};let picker=attachmentPicker(document.getElementById('expenseAttachments'),existing?.attachments||[]);if(existing){let category=existing.categoryType||existing.category,known=[...ef.category.options].some(o=>o.value===category);ef.category.value=known?category:'أخرى';ef.otherName.value=ef.category.value==='أخرى'?existing.category:'';for(let k of ['amount','description','notes','repeatEvery','nextDueDate','remindDays'])if(existing[k]!=null)ef.elements[k].value=existing[k];ef.date.value=localDay(new Date(existing.recordedAt));ef.recurring.checked=!!existing.recurring;document.getElementById('recurringFields').classList.toggle('hidden',!existing.recurring);ef.category.onchange();ef.querySelector('.primary').textContent=T('حفظ التعديلات','Save changes')}ef.onsubmit=e=>guardSubmit(e,()=>saveExpense(e,v,picker,existing));globalThis.TablohReceiptReview?.attach(ef,{kind:'expense',language:currentLang})}
async function deleteExpense(row){if(!row||!confirm(T('حذف هذا المصروف؟ لا يمكن التراجع عن الحذف.','Delete this expense? This cannot be undone.')))return;try{await dataServices.expense(row,row,true);toast(T('تم حذف المصروف','Expense deleted'));await render()}catch{toast(T('تعذر الحذف؛ أعد فتح السجل وحاول مرة أخرى','Delete failed; reopen history and retry'))}}
function renderProfileStats(v,s,fuelCost,maintCost,otherCost,totalCost,energyTotals,km,kml,l100,ar){const fuelMetricUnit=s.fuelMetrics.unit;return `<section class="stats-snapshot"><div class="stats-heading"><div><h3>${ar?'إحصائيات السيارة':'Vehicle statistics'}</h3><p>${ar?'ملخص سريع منذ بدء تسجيل بيانات السيارة':'Quick snapshot from your recorded vehicle data'}</p></div></div><section class="report-grid stats-grid"><article class="card"><span>${ar?'المسافة المسجلة':'Recorded distance'}</span><strong>${km===null?'—':num(km)+' '+(ar?'كم':'km')}</strong></article><article class="card"><span>${ar?'إجمالي تكلفة الملكية':'Total ownership cost'}</span><strong>${money(totalCost)}</strong></article><article class="card"><span>${fuelMetricUnit?fuelRateLabel(fuelMetricUnit):T('الاستهلاك','Consumption')}</span><strong>${l100?num(l100):'—'}</strong></article><article class="card"><span>${fuelMetricUnit?T('كم','km')+' / '+fuelUnitLabel(fuelMetricUnit):T('الكفاءة','Efficiency')}</span><strong>${kml?num(kml):'—'}</strong></article><article class="card"><span>${ar?'تكلفة / 1000 كم':'Cost / 1,000 km'}</span><strong>${km?money(totalCost/km*1000):'—'}</strong></article><article class="card"><span>${ar?'إجمالي الوقود':'Total fuel'}</span><strong>${fuelQuantitiesText(energyTotals)}</strong></article></section><section class="stats-costs"><article><span>${ar?'الوقود':'Fuel'}</span><b>${money(fuelCost)}</b><i style="--w:${totalCost?Math.round(fuelCost/totalCost*100):0}%"></i></article><article><span>${ar?'الصيانة':'Maintenance'}</span><b>${money(maintCost)}</b><i style="--w:${totalCost?Math.round(maintCost/totalCost*100):0}%"></i></article><article><span>${ar?'أخرى':'Other'}</span><b>${money(otherCost)}</b><i style="--w:${totalCost?Math.round(otherCost/totalCost*100):0}%"></i></article></section><section class="overview-summary stats-counts"><article><small>${ar?'التفويلات':'Refuels'}</small><strong>${s.fuels.length}</strong></article><article><small>${ar?'الصيانات':'Maintenance'}</small><strong>${s.maint.length}</strong></article><article><small>${ar?'المستندات':'Documents'}</small><strong>${s.docs.filter(isCurrentDocument).length}</strong></article></section><p class="report-note">${s.fuelMetrics.quality==='full'?T('الاستهلاك من دورات تفويل كاملة','Consumption from full-tank cycles'):T('الاستهلاك تقديري','Consumption is estimated')}</p><div class="stats-actions"><button id="statsFullReport" class="secondary wide">${ar?'عرض التقرير الكامل':'View full report'}</button><button id="statsPdf" class="primary wide">${ar?'تقرير السيارة PDF':'Vehicle PDF report'}</button></div></section>`}
function renderProfileDocuments(v,s,current,previous,ar){return `<section class="docs-toolbar"><div><h3>${ar?'مستندات السيارة':'Vehicle documents'}</h3><p>${ar?'الرخصة والتأمين والفحص مع تنبيهات التجديد':'License, insurance and inspection with renewal alerts'}</p></div><button id="addDoc" class="primary">+ ${ar?'إضافة مستند':'Add document'}</button></section><section class="document-cards" aria-label="${ar?'المستندات الحالية':'Current documents'}">${current.map(x=>{let st=x.driverProfileId?{key:'previous',label:T('تم النقل لملف السائق','Moved to driver profile')}:docStatus(x.expiryDate,ar);return `<article class="document-card ${st.key}"><header><i>${TablohGarajProUI.img(x.type==='تأمين'?'insurance':x.type==='رخصة السيارة'||x.type==='رخصة قيادة'?'license':'document',x.type==='تأمين'||x.type==='رخصة السيارة'||x.type==='رخصة قيادة'?'indicators':'icons')}</i><div><h3>${esc(ar?x.type:(x.type==='رخصة السيارة'?'Vehicle license':x.type==='تأمين'?'Insurance':x.type==='فحص / شهادة'?'Inspection / certificate':x.type==='رخصة قيادة'?'Driving licence':x.type==='ضمان'?'Warranty':'Other document'))}</h3><span class="doc-status ${st.key}">${esc(st.label)}</span></div></header><dl><div><dt>${ar?'رقم المستند':'Document no.'}</dt><dd>${esc(x.number||'—')}</dd></div><div><dt>${ar?'الإصدار':'Issued'}</dt><dd>${x.issueDate?date(x.issueDate):'—'}</dd></div><div><dt>${ar?'الانتهاء':'Expires'}</dt><dd>${x.expiryDate?date(x.expiryDate):'—'}</dd></div></dl>${TablohGarajProUI.docSummary(x,ar)}<div class="doc-actions"><button data-doc-view="${esc(x.id)}" class="secondary">${ar?'عرض':'View'}</button><button data-doc-edit="${esc(x.id)}" class="secondary">${ar?'تعديل':'Edit'}</button><button data-doc-renew="${esc(x.id)}" class="primary">${ar?'تجديد':'Renew'}</button><button data-doc-delete="${esc(x.id)}" class="secondary">${ar?'حذف':'Delete'}</button></div></article>`}).join('')||TablohGarajProUI.empty('emptydocuments',ar,'لا توجد مستندات بعد','No documents yet')}</section>${previous.length?`<details class="panel renewal-history clean-disclosure"><summary><strong>${ar?'سجل التجديدات':'Renewal history'}</strong><span>${num(previous.length)}</span></summary>${previous.map(x=>`<div class="doc-row"><div><b>${esc(x.type)}</b><small>${esc(x.number||'—')} • ${x.issueDate?date(x.issueDate):'—'} ← ${x.expiryDate?date(x.expiryDate):'—'}</small></div><span class="doc-status previous">${ar?'سابق':'Previous'}</span><button class="secondary" data-doc-view="${esc(x.id)}">${ar?'عرض':'View'}</button><button class="secondary" data-doc-delete="${esc(x.id)}">${ar?'حذف':'Delete'}</button></div>`).join('')}</details>`:''}<details class="panel clean-disclosure"><summary><strong>${ar?'المرفقات':'Attachments'}</strong><span>${num([...s.docs,...s.maint].reduce((n,x)=>n+(x.attachments||[]).length,0))}</span></summary><div class="saved-attachments">${[...s.docs,...s.maint].flatMap(x=>x.attachments||[]).map((a,i)=>`<button type="button" class="secondary" data-doc-attachment="${i}">${a.type==='application/pdf'?'PDF':'▧'} ${esc(a.name)}</button>`).join('')||`<p class="muted">${ar?'لا توجد مرفقات بعد':'No attachments yet'}</p>`}</div></details>`}
function renderProfileData(v,ar){return `<section class="detail-grid">${detailRow(ar?'اللون':'Color',v.color)}${detailRow(ar?'رقم اللوحة':'Plate',v.plateNumber)}${detailRow('VIN',v.vin)}${detailRow(ar?'رقم المحرك':'Engine no.',v.engineNumber)}${detailRow(ar?'سعة المحرك':'Engine capacity',v.engineCapacity)}${detailRow(ar?'ناقل الحركة':'Transmission',T(v.transmission,UI_EN[v.transmission]||v.transmission))}${detailRow(ar?'الوقود المفضل':'Preferred fuel',v.preferredFuel?fuelName(v.preferredFuel):'')}${detailRow(ar?'تاريخ الشراء':'Purchase date',v.purchaseDate?date(v.purchaseDate):'')}${detailRow(ar?'عداد الشراء':'Purchase odometer',v.purchaseOdometer?num(v.purchaseOdometer)+' '+T('كم','km'):'')}${detailRow(ar?'سعر الشراء':'Purchase price',v.purchasePrice?money(v.purchasePrice):'')}${detailRow(ar?'حالة الشراء':'Condition',v.purchaseCondition==='new'?(ar?'جديدة':'New'):v.purchaseCondition==='used'?(ar?'مستعملة':'Used'):'')}</section>`}
function renderProfileOverview(v,s,cost,issues,ar){return `<div class="profile-metrics"><article><small>${ar?'العداد الحالي':'Odometer'}</small><strong>${num(v.currentOdometer)} ${ar?'كم':'km'}</strong><button id="quickOdo">${ar?'تحديث العداد':'Update'}</button></article><article><small>${ar?'تكلفة الملكية المسجلة':'Recorded ownership cost'}</small><strong>${money(cost.total)}</strong></article></div><section class="overview-summary"><article><small>${ar?'الصيانات المسجلة':'Maintenance records'}</small><strong>${s.maint.length}</strong></article><article><small>${ar?'التفويلات':'Refuels'}</small><strong>${s.fuels.length}</strong></article><article><small>${ar?'المستندات الحالية':'Current documents'}</small><strong>${s.docs.filter(isCurrentDocument).length}</strong></article></section><section class="panel"><h3>${ar?'القادم':'Coming up'}</h3>${comingUp(v,s).map(x=>`<div class="upcoming-row"><b>${esc(x.title)}</b><span>${esc(x.detail)}</span></div>`).join('')||`<p class="muted">${ar?'لا توجد استحقاقات قريبة':'Nothing due soon'}</p>`}</section>${issues.length?`<section class="panel health-issues"><h3>${ar?'صحة البيانات':'Data health'}</h3>${issues.map(x=>`<p>• ${esc(x)}</p>`).join('')}</section>`:''}<button id="profilePdf" class="primary wide">${ar?'تقرير السيارة PDF':'Vehicle PDF report'}</button>`}
async function deleteDocument(v,id){if(!confirm(T('حذف هذا المستند ومرفقاته؟ ستبقى المستندات الأخرى ولن تعود تنبيهات المستندات السابقة.','Delete this document and its attachments? Other documents remain; previous documents will not resume alerts.')))return;try{await dataServices.deleteDocument(id,v.id);void syncNativeReminders(v).catch(()=>{});let registration=await navigator.serviceWorker?.getRegistration();let notifications=await registration?.getNotifications({tag:'3at-doc:'+id});notifications?.forEach(n=>n.close());toast(T('تم حذف المستند','Document deleted'));routePath('#/cars/'+encodeURIComponent(v.id)+'?tab=docs')}catch{toast(T('تعذر حذف المستند؛ أعد فتح الصفحة وحاول مرة أخرى','Could not delete document; reopen the page and retry'))}}
function viewDocument(d){bottomSheet(T('تفاصيل المستند','Document details'),`<section class="document-detail"><h3>${esc(T(d.type,UI_EN[d.type]||d.type))}</h3>${detailRow(T('رقم المستند','Number'),d.number)}${detailRow(T('الإصدار','Issued'),d.issueDate?date(d.issueDate):'')}${detailRow(T('الانتهاء','Expires'),d.expiryDate?date(d.expiryDate):'')}${detailRow(T('التكلفة','Cost'),money(d.cost))}<p>${esc(d.notes||'')}</p><div class="saved-attachments">${(d.attachments||[]).map((a,i)=>`<button class="secondary" data-doc-attachment="${i}">${a.type==='application/pdf'?'PDF':'▧'} ${esc(a.name)}</button>`).join('')}</div></section>`);document.querySelectorAll('.sheet-shade [data-doc-attachment]').forEach(b=>b.onclick=()=>attachPreview(d.attachments[+b.dataset.docAttachment]))}
function vehicleSnapshot(v,s,odos){let {fuel,maintenance,expenses,documents,incidents,total}=financialMetrics(s);let readings=odos.map(x=>Number(x.reading)).filter(Number.isFinite),distance=Math.max(0,Number(v.currentOdometer||0)-(readings.length?Math.min(...readings):Number(v.currentOdometer||0)));return{fuel,maintenance,expenses,documents,incidents,total,distance,per1000:distance?total/distance*1000:null,energies:fuelQuantities(s.fuels),unit:s.fuelMetrics.unit,l100:s.fuelMetrics.l100,kmPerL:s.fuelMetrics.kmPerL,quality:s.fuelMetrics.quality,counts:{fuel:s.fuels.length,maintenance:s.maint.filter(x=>x.status==='completed').length,documents:s.docs.filter(isCurrentDocument).length}}}
function distanceForPeriod(v,odos,start){const distance=TablohCore.recordedOdometerDistance(v.id,odos,start);return distance.conflicts?null:distance.km}
let sheetReturnFocus=null;
 document.addEventListener('click',e=>{if(e.target.closest('[data-retry-page]')){location.hash='#/home';location.reload()}});
})();
