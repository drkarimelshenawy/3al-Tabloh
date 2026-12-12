(function (root, doc) {
 'use strict';
 const by = id => doc.getElementById(id);
 const lang = (() => { try { return root.localStorage.getItem('3at-lang') === 'en' ? 'en' : 'ar'; } catch { return 'ar'; } })();
 const T=(ar,en)=>lang==='ar'?ar:en;
 doc.documentElement.lang=lang;doc.documentElement.dir=lang==='ar'?'rtl':'ltr';
 try { doc.documentElement.dataset.theme=root.localStorage.getItem('3at-theme') || (root.matchMedia?.('(prefers-color-scheme: dark)')?.matches?'dark':'light'); } catch {}
 const labels = {
  back:T('رجوع للإعدادات','Back to settings'),brand:T('عَ التابلوه','3al-Tabloh'),
  title:T('مركز المحتويات','Content Center'),
  intro:T('الأصول الاختيارية ومساحة الخرائط في مكان واحد. بيانات عربيتك ما بتتغيرش من هنا.','Optional content and map storage in one place. This screen leaves your vehicle data alone.'),
  assets:T('المحتويات','Content'),storage:T('إدارة المساحة','Storage'),optional:T('اختياري','Optional'),library:T('مكتبة المحتويات','Content library'),
  wifi:T('Wi-Fi فقط','Wi-Fi only'),loading:T('جارٍ قراءة المحتويات…','Loading content…'),
  device:T('على جهازك','On your device'),refresh:T('تحديث','Refresh'),
  meaning:T('حجم ملف التطبيق مش هو الحجم بعد التثبيت. القياسات اللي الجهاز ما بيتيحهاش بنعرضها كـ«غير متاح».','APK archive size is not installed size. Measurements not exposed by the device are shown as unavailable.'),
  safe:T('المركز ما بيمسحش بيانات المركبات أو الرحلات أو الكاش العام أو خرائط الملاحة.','The center does not delete vehicles, trips, general cache, or navigation maps.'),
  mapsManaged:T('إدارة حزم الملاحة بتفضل في إعدادات Drive Mode.','Manage navigation packages in Drive Mode settings.'),
  navSettings:T('افتح الملاحة','Open navigation'),close:T('إغلاق','Close')
 };
 doc.title=labels.title+' · '+labels.brand;
 for(const node of doc.querySelectorAll('[data-i]')) if(labels[node.dataset.i]) node.textContent=labels[node.dataset.i];
 doc.querySelector('.switches').setAttribute('aria-label',labels.title);
 const statuses = {
  available:T('متاح','Available'),paused:T('متوقف مؤقتًا','Paused'),downloading:T('جارٍ التنزيل','Downloading'),
  installed:T('محفوظ','Installed'),'update-available':T('تحديث متاح','Update available'),
  incompatible:T('غير متوافق','Incompatible'),'version-conflict':T('معرّف الإصدار غير مطابق','Version conflict'),
  'newer-installed':T('النسخة المحفوظة أحدث','Newer version installed')
 };
 const categoryNames = {
  vehicles:T('المركبات','Vehicles'),motorcycles:T('الموتوسيكلات','Motorcycles'),
  themes:T('الثيمات','Themes'),gauges:T('العدادات','Gauges'),backgrounds:T('الخلفيات','Backgrounds'),
  standby:T('شاشات الانتظار','Standby'),sounds:T('الأصوات','Sounds'),maps:T('الخرائط','Maps')
 };
 const number=new Intl.NumberFormat(lang==='ar'?'ar-EG':'en',{maximumFractionDigits:2});
 const validBytes=v=>Number.isSafeInteger(v)&&v>=0;
 const unavailable=T('غير متاح','Unavailable');
 const bytes=v=>validBytes(v)?number.format(v>=1048576?v/1048576:v>=1024?v/1024:v)+(v>=1048576?' MiB':v>=1024?' KiB':' B'):unavailable;
 const native=()=>root.Capacitor?.getPlatform?.()==='android';
 const storageBridge=()=>native()?(root.Capacitor.Plugins?.TablohOfflineTrip || (root.Capacitor.isPluginAvailable?.('TablohOfflineTrip')?root.Capacitor.registerPlugin?.('TablohOfflineTrip'):null)):null;
 const garage=root.TablohGarageContent;
 let manager, rows=[], active=null, category='all', epoch=0, previewUrl=null;
 async function useInGarage(){
  try{
   const id=await garage.activeCar();
   if(!id){say(T('اختار في الجراج عربية حالية بتستخدم الصورة الافتراضية الأول.','First select a current car that uses the default Garage image.'));return}
   await garage.select(manager,id);
   say(T('تم اختيار الرسم للعربية الحالية. افتح الجراج عشان تشوفه.','Illustration selected for the current car. Open the Garage to see it.'));
  }catch{say(T('تعذّر اختيار الرسم؛ الصورة الحالية ما اتغيرتش.','Could not apply the illustration; the current image was not changed.'))}
  await refreshAssets();
 }

 const errorText=code=>{
  if(/space|quota|storage/.test(String(code||'')))return T('المساحة غير كافية أو التخزين مش متاح.','Storage is full or unavailable.');
  if(/wifi/.test(String(code||'')))return T('التنزيل محتاج اتصال Wi-Fi.','Download needs Wi-Fi.');
  if(/integrity|digest|hash|type|size/.test(String(code||'')))return T('فشل التحقق من الملف. النسخة القديمة ما اتغيرتش.','File verification failed. The previous copy was not changed.');
  if(/protect|in-use/.test(String(code||'')))return T('الأصل مستخدم حاليًا.','This content is in use.');
  return T('العملية ما اكتملتش. تقدر تحاول تاني.','The operation did not complete. You can retry.');
 };
 const button=(parent,title,fn)=>{
  const b=doc.createElement('button');b.type='button';b.textContent=title;b.addEventListener('click',fn);parent.append(b);return b;
 };
 function say(text) { by('asset-notice').textContent=text; }
 function renderProgress(progress, meter, hint) {
  const done=validBytes(progress?.received)?progress.received:0;
  const total=validBytes(progress?.total)?progress.total:0;
  meter.max=100;
  if(total>0)meter.value=Math.min(100,Math.round(100*done/total));else meter.removeAttribute('value');
  const rate=Number.isFinite(progress?.bytesPerSecond)&&progress.bytesPerSecond>0?bytes(Math.floor(progress.bytesPerSecond))+'/s':'';
  const eta=Number.isFinite(progress?.etaSec)&&progress.etaSec>=0?T('حوالي ','About ')+number.format(Math.ceil(progress.etaSec))+T(' ث',' s'):'';
  hint.textContent=[bytes(done)+' / '+bytes(total),rate,eta].filter(Boolean).join(' · ');
 }
 async function download(row) {
  if(!manager||active)return;
  active={id:row.id};say('');renderRows();
  try {
   const id=row.id;
   await manager.download(id,{wifiOnly:by('wifi-only').checked,onProgress:p=>{
    if(active?.id===id){active.progress=p;const card=by('asset-list').querySelector('[data-active="true"]');if(card)renderProgress(p,card.querySelector('progress'),card.querySelector('.progress-hint'));}
   }});
   say(T('تم تحديث حالة التنزيل.','Download status updated.'));
  } catch(e) { say(errorText(e?.code)); }
  finally { active=null;await refreshAssets(); }
 }
 async function withAsset(action) {
  try{await action();say('')}catch(e){say(errorText(e?.code));}
  await refreshAssets();
 }
 function renderRows() {
  const host=by('asset-list');host.replaceChildren();
  const filters=by('category-filters');filters.replaceChildren();filters.hidden=!rows.length;
  if(rows.length){
   const keys=['all','installed',...new Set(rows.map(x=>x.category))];
   for(const key of keys){
    const name=key==='all'?T('الكل','All'):key==='installed'?T('المحفوظة','Installed'):categoryNames[key]||labels.optional;
    const b=button(filters,name,()=>{category=key;renderRows();});b.setAttribute('aria-pressed',String(category===key));
   }
  }
  const shown=rows.filter(x=>category==='all'||(category==='installed'?x.installedVersion:x.category===category));
  by('wifi-label').hidden=!rows.length;
  by('asset-empty').hidden=!!shown.length;
  by('asset-empty').textContent=rows.length?T('مفيش عناصر في القسم ده حاليًا.','No items in this section yet.'):
   T('مفيش محتوى اختياري منشور حاليًا. المحتويات الأساسية الموجودة مع التطبيق بتشتغل من غير تنزيل.','No optional content is published yet. Built-in assets work without downloads.');
  for(const row of shown){
   const current=active?.id===row.id;
   const card=doc.createElement('article');card.className='asset-card';card.dataset.active=String(current);
   const title=doc.createElement('h3');title.textContent=row.name?.[lang]||row.id;
   const summary=doc.createElement('p');summary.textContent=[statuses[row.status]||row.status,bytes(row.bytes),row.version].filter(Boolean).join(' · ');
   const description=doc.createElement('p');description.textContent=row.description?.[lang]||'';
   card.append(title,summary);if(description.textContent)card.append(description);
   const actions=doc.createElement('div');actions.className='asset-actions';
   if(current){
    const meter=doc.createElement('progress'),hint=doc.createElement('p');hint.className='progress-hint';
    meter.setAttribute('aria-label',T('تقدم التنزيل','Download progress'));renderProgress(active.progress||{received:row.received||0,total:row.bytes},meter,hint);card.append(meter,hint);
    button(actions,T('إيقاف مؤقت','Pause'),()=>{if(!manager.pause(row.id))say(T('التنزيل مش نشط.','Download is not active.'));});
   }else if(row.compatible&&['available','paused','update-available'].includes(row.status)){
    button(actions,row.status==='paused'?T('استئناف','Resume'):row.status==='update-available'?T('تحديث','Update'):T('تنزيل','Download'),()=>void download(row)).disabled=!!active;
   }
   if(row.status==='paused'&&!current)button(actions,T('إلغاء التنزيل','Cancel download'),()=>void withAsset(()=>manager.cancel(row.id)));
   if(row.installedVersion&&!current){
    button(actions,T('معاينة','Preview'),async()=>{
     try{
      const blob=await manager.read(row.id);if(!(blob instanceof Blob))return;
      if(!['image/png','image/jpeg','image/webp'].includes(blob.type))return;
      releasePreview();previewUrl=URL.createObjectURL(blob);by('preview-img').src=previewUrl;by('preview-img').alt=title.textContent;by('asset-preview').showModal();
     }catch(e){say(errorText(e?.code));}
    });
    const selected=garage?.selection()?.id===row.id;
    if(row.id===garage?.ID){
     button(actions,T('استخدم الرسم للعربية الحالية','Use for current car'),()=>void useInGarage());
     if(selected){
      button(actions,T('ارجع للصورة الافتراضية','Restore default image'),()=>void withAsset(()=>garage.clear()));
      const link=doc.createElement('a');link.href='../index.html#/cars';link.textContent=T('افتح الجراج','Open Garage');actions.append(link);
     }
    }
    button(actions,T('حذف الأصل','Remove content'),()=>{
     if(root.confirm(T('تمسح الأصل الاختياري المحفوظ على الجهاز؟','Remove this optional content from the device?')))void withAsset(()=>manager.remove(row.id));
    }).disabled=selected;
   }
   card.append(actions);host.append(card);
  }
 }
 async function refreshAssets() {
  if(!manager)return;
  try{rows=await manager.list();renderRows();}catch(e){by('asset-empty').textContent=errorText(e?.code);}
 }
 async function refreshStorage() {
  const ticket=++epoch,grid=by('storage-grid');
  const bridge=storageBridge();
  let m={},spaces={};
  const read=async method=>{
   if(typeof bridge?.[method]!=='function')return {};
   let timer;
   try{return await Promise.race([bridge[method]({}),new Promise(resolve=>{timer=setTimeout(()=>resolve({}),4500);})])||{};}
   catch{return {};}finally{clearTimeout(timer);}
  };
  [m,spaces]=await Promise.all([read('storageSummary'),read('appStorageStats')]);
  if(ticket!==epoch)return;
  if(m.schema!==1)m={};
  const installed=rows.filter(x=>x.installedVersion);
  const optionalBytes=installed.every(x=>validBytes(x.installedBytes))?installed.reduce((n,x)=>n+x.installedBytes,0):null;
  const specs=[
   [T('حجم ملفات APK','APK archive(s)'),bytes(m.apkArchiveBytes)],
   [T('التطبيق المثبّت (Android)','Installed app (Android)'),bytes(spaces.appBytes)],
   [T('بيانات التطبيق (شاملة الكاش)','App data (includes cache)'),bytes(spaces.dataBytes)],
   [T('الكاش (جزء من البيانات)','Cache (part of app data)'),bytes(spaces.cacheBytes)],
   [T('الأصول الاختيارية المحفوظة','Stored optional assets'),manager?bytes(optionalBytes):unavailable],
   [T('ملفات الخرائط','Offline map files'),bytes(m.mapBytes)],
   [T('بيانات حساب الطريق','Routing data'),bytes(m.routingBytes)],
   [T('تنزيلات الخرائط الجزئية','Partial map downloads'),bytes(m.partialBytes)],
   [T('حزم خريطة وطرق جاهزة','Ready map and routing packages'),validBytes(m.readyPackages)?number.format(m.readyPackages):unavailable],
   [T('المساحة المتاحة','Free device space'),bytes(m.availableBytes)]
  ];
  grid.replaceChildren();
  for(const [key,value] of specs){const dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textContent=key;dd.textContent=value;grid.append(dt,dd);}
 }
 function releasePreview(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}by('preview-img').removeAttribute('src');}
 by('close-preview').addEventListener('click',()=>by('asset-preview').close());
 by('asset-preview').addEventListener('close',releasePreview);
 root.addEventListener('pagehide',releasePreview);
 for(const b of doc.querySelectorAll('[data-view]'))b.addEventListener('click',()=>{
  for(const tab of doc.querySelectorAll('[data-view]'))tab.setAttribute('aria-pressed',String(tab===b));
  const assets=b.dataset.view==='assets';by('asset-area').hidden=!assets;by('storage-area').hidden=assets;
  if(!assets)void refreshStorage();
 });
 by('refresh').addEventListener('click',()=>void refreshStorage());
 by('native-maps-link').hidden=!storageBridge();
 (async()=>{
  const api=root.TablohAssetManager;
  if(!api){by('asset-empty').textContent=unavailable;return;}
  try {
   const appVersion=/^[0-9]+\.[0-9]+\.[0-9]+$/.test(doc.documentElement.dataset.appVersion)?doc.documentElement.dataset.appVersion:'0.0.0';
   manager=garage?garage.open(appVersion):api.open({manifest:api.EMPTY_MANIFEST,approvedOrigins:[],appVersion});
   await refreshAssets();
  } catch(e) {by('asset-empty').textContent=errorText(e?.code);}
 })();
})(window,document);
