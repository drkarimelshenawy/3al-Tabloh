/* Local Android launcher drawer. Batched rendering and lazy on-device icons.
 * No arbitrary package visibility, no automatic uploads or network access.
 */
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
 const PAGE=36,icons=new Map();
 const favKey='3al-tabloh:drive:favorites:v1';
 let apps=[],limit=PAGE,loading=false,activeLoad=0;
 let observer=null;
 function favorites(){
  try{const x=JSON.parse(root.localStorage.getItem(favKey)||'[]');return Array.isArray(x)?x:[]}catch{return []}
 }
 function fallback(app){
  return (app.label.trim().charAt(0)||'◈').toLocaleUpperCase();
 }
 async function loadIcon(packageName,box){
  if(icons.has(packageName)){
   const src=icons.get(packageName);
   if(src)mountIcon(box,src);
   return;
  }
  const api=plugin();
  if(!api?.getAppIcon)return;
  try{
   const result=await api.getAppIcon({packageName});
   const src=result?.dataUrl;
   if(typeof src==='string'&&src.startsWith('data:image/png;base64,')&&src.length<=70000){
    if(icons.size>120)icons.clear();
    icons.set(packageName,src);
    if(box.isConnected&&box.dataset.package===packageName)mountIcon(box,src);
   }
  }catch{icons.set(packageName,null)}
 }
 function mountIcon(box,src){
  const img=doc.createElement('img');img.className='drive-app-icon';
  img.alt='';img.decoding='async';img.loading='lazy';img.src=src;
  box.replaceChildren(img);
 }
 if(typeof root.IntersectionObserver==='function'){
  observer=new root.IntersectionObserver(entries=>{
   for(const item of entries)if(item.isIntersecting){
    observer.unobserve(item.target);
    void loadIcon(item.target.dataset.package,item.target);
   }
  },{root:panel,rootMargin:'100px'});
 }
 function render(){
  listing.replaceChildren();
  const term=(search.value||'').trim().toLocaleLowerCase();
  const visible=apps.filter(app=>app.label.toLocaleLowerCase().includes(term));
  const starred=new Set(favorites().map(a=>a.packageName));
  for(const app of visible.slice(0,limit)){
   const row=doc.createElement('div');row.className='drive-app-row';
   const button=doc.createElement('button');button.type='button';button.className='drive-app-button';
   button.setAttribute('aria-label',app.label);
   const icon=doc.createElement('span');icon.className='drive-app-symbol';
   icon.dataset.package=app.packageName;
   icon.textContent=fallback(app);
   const name=doc.createElement('span');name.textContent=app.label;
   button.append(icon,name);
   button.addEventListener('click',async()=>{
    button.disabled=true;
    try{await plugin().launchApp({packageName:app.packageName})}
    catch{status.textContent=say('تعذر فتح التطبيق المحدد.','Could not launch the selected app.')}
    finally{button.disabled=false}
   });
   const favorite=doc.createElement('button');favorite.type='button';
   favorite.className='drive-app-favorite';
   favorite.textContent=starred.has(app.packageName)?'★':'☆';
   favorite.setAttribute('aria-label',say('تبديل المفضلة: ','Toggle favorite: ')+app.label);
   favorite.setAttribute('aria-pressed',String(starred.has(app.packageName)));
   favorite.addEventListener('click',()=>{
    root.dispatchEvent(new CustomEvent('tabloh-favorite',{detail:{packageName:app.packageName,label:app.label}}));
    const value=favorites().some(a=>a.packageName===app.packageName);
    favorite.textContent=value?'★':'☆';
    favorite.setAttribute('aria-pressed',String(value));
   });
   row.append(button,favorite);listing.append(row);
   if(observer)observer.observe(icon);
   else if(listing.childElementCount<=12)void loadIcon(app.packageName,icon);
  }
  if(visible.length>limit){
   const more=doc.createElement('button');more.type='button';more.className='drive-app-more';
   more.textContent=say('عرض المزيد من التطبيقات','Load more apps');
   more.addEventListener('click',()=>{limit+=PAGE;render()});
   listing.append(more);
  }
  if(apps.length&&!visible.length)status.textContent=say('لا توجد تطبيقات تطابق البحث.','No apps match your search.');
  else if(apps.length)status.textContent=say('التطبيقات: ','Apps: ')+visible.length+
   (visible.length>limit?say(' — المعروض ',' — shown ')+limit:'');
 }
 async function load(){
  if(loading)return;
  if(!supported()){
   status.textContent=say('قائمة التطبيقات متاحة في Android فقط.','The device app drawer is available on Android only.');
   refresh.disabled=true;search.disabled=true;return;
  }
  loading=true;refresh.disabled=true;status.textContent=say('جارٍ تحميل التطبيقات…','Loading apps…');
  const token=++activeLoad;
  try{
   const response=await plugin().listApps();
   if(token!==activeLoad)return;
   apps=(Array.isArray(response?.apps)?response.apps:[]).filter(a=>a&&typeof a.packageName==='string'&&typeof a.label==='string'&&a.label.length<=250);
   apps.sort((a,b)=>a.label.localeCompare(b.label,en?'en':'ar'));
   limit=PAGE;search.disabled=false;render();
   if(!apps.length)status.textContent=say('لم يعرض Android تطبيقات قابلة للتشغيل.','Android returned no launchable apps.');
  }catch{
   apps=[];listing.replaceChildren();
   status.textContent=say('تعذر قراءة تطبيقات الجهاز.','Unable to read device apps.');
  }finally{loading=false;refresh.disabled=false}
 }
 search.addEventListener('input',()=>{limit=PAGE;render()});
 refresh.addEventListener('click',()=>{void load()});
 panel.addEventListener('toggle',()=>{if(panel.open&&!apps.length)void load()});
 root.addEventListener('pagehide',()=>{observer?.disconnect();activeLoad++},{once:true});
 if(!supported()){refresh.disabled=true;search.disabled=true}
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
