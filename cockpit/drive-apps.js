/* Native-only launchable app drawer. No QUERY_ALL_PACKAGES or app inventory upload. */
(function(root){
'use strict';
function init(){
 const doc=root.document;
 const panel=doc?.getElementById('driveAppsPanel');
 if(!panel)return;
 const listing=doc.getElementById('driveAppsList');
 const status=doc.getElementById('driveAppsStatus');
 const refresh=doc.getElementById('driveAppsRefresh');
 const search=doc.getElementById('driveAppsSearch');
 const en=doc.documentElement.lang==='en';
 const say=(ar,english)=>en?english:ar;
 const plugin=()=>root.TablohDriveNative?.plugin('TablohDrive')||root.Capacitor?.Plugins?.TablohDrive;
 const supported=()=>!!(root.Capacitor?.isNativePlatform?.()&&plugin()?.listApps&&plugin()?.launchApp);
 let apps=[],loading=false;
 function render(){
  listing.replaceChildren();
  const term=(search.value||'').trim().toLocaleLowerCase();
  const visible=apps.filter(app=>app.label.toLocaleLowerCase().includes(term));
  for(const app of visible){
   const button=doc.createElement('button');
   button.type='button';button.className='drive-app-button';
   button.textContent=app.label;
   button.setAttribute('aria-label',app.label);
   button.addEventListener('click',async()=>{
    button.disabled=true;
    try{await plugin().launchApp({packageName:app.packageName});}
    catch{status.textContent=say('تعذر فتح التطبيق المحدد على الجهاز.','Could not launch this app on the device.');}
    finally{button.disabled=false;}
   });
   const row=doc.createElement('div');row.className='drive-app-row';
   const favorite=doc.createElement('button');favorite.type='button';
   favorite.textContent='☆';favorite.setAttribute('aria-label',say('تبديل المفضلة: ','Toggle favorite: ')+app.label);
   favorite.addEventListener('click',()=>root.dispatchEvent(new CustomEvent('tabloh-favorite',{detail:{packageName:app.packageName,label:app.label}})));
   row.append(button,favorite);listing.append(row);
  }
  if(apps.length&&!visible.length)status.textContent=say('لا توجد تطبيقات تطابق البحث.','No apps match your search.');
  else if(apps.length)status.textContent=say('التطبيقات القابلة للتشغيل على هذا الجهاز: ','Launchable apps on this device: ')+apps.length;
 }
 async function load(){
  if(loading)return;
  if(!supported()){
   status.textContent=say('قائمة تطبيقات الجهاز متاحة في نسخة Android فقط.','The device app drawer is available in the Android version only.');
   refresh.disabled=true;search.disabled=true;return;
  }
  loading=true;refresh.disabled=true;
  status.textContent=say('جارٍ البحث عن التطبيقات المتاحة…','Finding available apps…');
  try{
   const result=await plugin().listApps();
   apps=(Array.isArray(result?.apps)?result.apps:[]).filter(a=>a&&typeof a.packageName==='string'&&typeof a.label==='string'&&a.label.length<=250);
   render();
   if(!apps.length)status.textContent=say('لم يوفّر الجهاز قائمة تطبيقات. يمكن استخدام الوظائف الأخرى في Drive.','No launchable apps returned by this device. Other Drive features remain available.');
  }catch{apps=[];listing.replaceChildren();status.textContent=say('تعذر الحصول على قائمة التطبيقات من Android.','Could not read the Android app list.');}
  finally{loading=false;refresh.disabled=false;}
 }
 search.addEventListener('input',render);
 refresh.addEventListener('click',()=>{void load()});
 panel.addEventListener('toggle',()=>{if(panel.open&&!apps.length)void load()});
 if(!supported()){refresh.disabled=true;search.disabled=true;}
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);

