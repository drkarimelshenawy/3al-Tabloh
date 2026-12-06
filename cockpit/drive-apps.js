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
 let apps=[],limit=PAGE,loading=false,activeLoad=0,reloadPending=false;
 let observer=null,managing=false,favoritesOnly=false;
 const iconButton=(b,label,path)=>{
  b.type='button';b.title=label;b.setAttribute('aria-label',label);
  b.classList.add('drive-app-icon-action');
  b.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
  return b;
 };
 const toolbar=doc.createElement('div');toolbar.className='drive-app-toolbar';
 search.placeholder=say('ابحث عن تطبيق','Search apps');search.setAttribute('aria-label',search.placeholder);
 const manage=iconButton(doc.createElement('button'),say('إدارة التطبيقات','Manage apps'),'<path d="M4 7h16M4 17h16M8 4v6m8 4v6"/>');
 const favoritesFilter=iconButton(doc.createElement('button'),say('المفضلة فقط','Favorites only'),'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z"/>');
 iconButton(refresh,say('تحديث قائمة التطبيقات','Refresh apps'),'<path d="M20 7v5h-5m4.5-.1a7.5 7.5 0 1 0-.8 4.6"/>');
 refresh.removeAttribute('data-ar');refresh.removeAttribute('data-en');
 const searchAction=iconButton(doc.createElement('button'),say('بحث','Search'),'<circle cx="10" cy="10" r="5.5"/><path d="m14 14 5 5"/>');
 const filterAction=iconButton(doc.createElement('button'),say('تصفية حسب المجلد','Filter by folder'),'<path d="M3 6h7l2 2h9v11H3z"/>');
 const query=doc.createElement('div');query.className='drive-app-query';query.id='driveAppsQuery';
 searchAction.setAttribute('aria-controls',query.id);filterAction.setAttribute('aria-controls',query.id);
 const setQuery=(kind,focus=false)=>{
  search.hidden=kind!=='search';folderSelect.hidden=kind!=='filter';
  query.hidden=!kind;
  searchAction.setAttribute('aria-expanded',String(kind==='search'));
  filterAction.setAttribute('aria-expanded',String(kind==='filter'));
  if(focus&&kind) (kind==='search'?search:folderSelect).focus();
 };
 search.before(toolbar,query);query.append(search);toolbar.append(searchAction,filterAction,favoritesFilter,manage);
 function mountToolbar(){
  const header=panel.querySelector(':scope>.runtime-menu-header'),close=header?.querySelector('.runtime-close');
  if(close&&toolbar.parentElement!==header){
   close.before(toolbar);
   iconButton(close,say('إغلاق','Close'),'<path d="m6 6 12 12M18 6 6 18"/>');
  }
 }
 searchAction.onclick=()=>{
  if(query.hidden||search.hidden){setQuery('search',true);return}
  if(search.value){search.value='';limit=PAGE;render()}
  setQuery('');
 };
 filterAction.onclick=()=>setQuery(query.hidden||folderSelect.hidden?'filter':'',true);
 function syncMode(){
  panel.dataset.managingApps=String(managing);
  manage.title=say(managing?'إنهاء إدارة التطبيقات':'إدارة التطبيقات',managing?'Finish managing apps':'Manage apps');
  manage.setAttribute('aria-label',manage.title);
  manage.setAttribute('aria-pressed',String(managing));
  favoritesFilter.setAttribute('aria-pressed',String(favoritesOnly));
 }
 manage.onclick=()=>{if(doc.body.dataset.drivingSafety==='active')return;managing=!managing;syncMode();render()};
 favoritesFilter.onclick=()=>{favoritesOnly=!favoritesOnly;limit=PAGE;syncMode();render()};
 syncMode();
 const foldersKey='3al-tabloh:autohome:folders:v1';
 let folders={automatic:true,names:[],assignments:{},autoNames:{},order:[],disabledAuto:[]};
 try{const saved=JSON.parse(root.localStorage.getItem(foldersKey)||'null');if(saved&&Array.isArray(saved.names)&&saved.assignments&&typeof saved.assignments==='object')folders={automatic:saved.automatic!==false,names:saved.names.filter(x=>typeof x==='string'&&x.length<=40).slice(0,50),assignments:saved.assignments,autoNames:saved.autoNames&&typeof saved.autoNames==='object'?saved.autoNames:{},order:Array.isArray(saved.order)?saved.order.filter(x=>typeof x==='string').slice(0,60):[],disabledAuto:Array.isArray(saved.disabledAuto)?saved.disabledAuto.filter(x=>typeof x==='string'):[]}}catch{}
 const pinHint=doc.createElement('p');
 pinHint.hidden=true;pinHint.textContent=say('اضغط ☆ بجوار أي تطبيق لإضافته للمفضلة.','Select ☆ next to an app to add it to Favorites.');
 panel.querySelector('.drive-apps-inner').insertBefore(pinHint,listing);
 const folderSelect=doc.createElement('select');folderSelect.setAttribute('aria-label',say('المجلد','Folder'));
 const folderTools=doc.createElement('div');folderTools.className='drive-folder-tools';
 const autoLabel=doc.createElement('label'),auto=doc.createElement('input');auto.type='checkbox';auto.checked=folders.automatic;autoLabel.append(auto,doc.createTextNode(say('تنظيم تلقائي','Automatic organization')));
 folderTools.append(autoLabel);listing.parentElement.insertBefore(folderTools,listing);query.append(folderSelect);folderTools.append(refresh);mountToolbar();setQuery('');
 const autoLabels={media:say('ميديا','Media'),navigation:say('ملاحة','Navigation'),communication:say('تواصل','Communication'),games:say('ألعاب','Games'),other:say('أدوات وأخرى','Tools and other')};
 const autoName=id=>typeof folders.autoNames[id]==='string'&&folders.autoNames[id].trim()?folders.autoNames[id].trim().slice(0,40):autoLabels[id];
 const categorized=id=>folders.disabledAuto.includes(id)?'':autoName(id);
 const category=app=>{
  if(Object.hasOwn(folders.assignments,app.packageName)&&folders.names.includes(folders.assignments[app.packageName]))return folders.assignments[app.packageName];
  if(!folders.automatic)return '';
  if(['media','navigation','communication','games'].includes(app.category))return categorized(app.category);
  const text=(app.packageName+' '+app.label).toLowerCase();
  if(/music|spotify|youtube|media|player|موسيقى|اغاني/.test(text))return categorized('media');
  if(/maps|waze|navigation|خرائط|ملاحة/.test(text))return categorized('navigation');
  if(/whatsapp|telegram|phone|dialer|messag|تواصل|رسائل/.test(text))return categorized('communication');
  return categorized('other');
 };
 function saveFolders(){try{root.localStorage.setItem(foldersKey,JSON.stringify(folders));render()}catch{status.textContent=say('تعذر حفظ المجلدات.','Could not save folders.')}}
 auto.onchange=()=>{folders.automatic=auto.checked;saveFolders()};
 function tool(text,action){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{if(doc.body.dataset.drivingSafety==='active')return;action()};folderTools.append(b)}
 tool(say('مجلد جديد','New folder'),()=>{const name=root.prompt(say('اسم المجلد','Folder name'))?.trim().slice(0,40);if(name&&!folders.names.includes(name)){folders.names.push(name);saveFolders()}});
 tool(say('إعادة تسمية','Rename'),()=>{const old=folderSelect.value;if(!old)return;const name=root.prompt(say('الاسم الجديد','New name'),old)?.trim().slice(0,40);if(!name||name===old||folders.names.includes(name))return;const autoId=Object.keys(autoLabels).find(id=>autoName(id)===old);if(autoId)folders.autoNames[autoId]=name;folders.names=folders.names.map(x=>x===old?name:x);for(const pkg of Object.keys(folders.assignments))if(folders.assignments[pkg]===old)folders.assignments[pkg]=name;folders.order=folders.order.map(x=>x===old?name:x);folderSelect.value='';saveFolders()});
 tool(say('تقديم المجلد','Move folder first'),()=>{const name=folderSelect.value;if(!name)return;folders.order=[name,...folders.order.filter(x=>x!==name)];saveFolders()});
 tool(say('حذف المجلد','Delete folder'),()=>{const name=folderSelect.value;if(!name||!root.confirm(say('حذف المجلد فقط؟ ستبقى التطبيقات مثبتة.','Delete only the folder? Apps remain installed.')))return;folders.names=folders.names.filter(x=>x!==name);folders.order=folders.order.filter(x=>x!==name);for(const pkg of Object.keys(folders.assignments))if(folders.assignments[pkg]===name)delete folders.assignments[pkg];const autoId=Object.keys(autoLabels).find(id=>autoName(id)===name);if(autoId&&!folders.disabledAuto.includes(autoId))folders.disabledAuto.push(autoId);saveFolders()});
 folderSelect.onchange=()=>{limit=PAGE;render()};
 root.addEventListener('tabloh-favorite-manager-closed',()=>{if(panel.open&&apps.length)render()});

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
  delete status.dataset.appCount;
  observer?.disconnect();
  listing.replaceChildren();
  const term=(search.value||'').trim().toLocaleLowerCase();
  const chosen=folderSelect.value;
  const allGroups=[...new Set([...folders.names,...apps.map(category).filter(Boolean)])],groups=[...folders.order.filter(name=>allGroups.includes(name)),...allGroups.filter(name=>!folders.order.includes(name))];
  folderSelect.replaceChildren();
  for(const name of ['',...new Set(groups)]){const option=doc.createElement('option');option.value=name;option.textContent=name||say('كل التطبيقات','All apps');folderSelect.append(option)}
  folderSelect.value=groups.includes(chosen)?chosen:'';
  const starred=new Set(favorites().map(a=>a?.packageName));
  const visible=apps.filter(app=>(!favoritesOnly||starred.has(app.packageName))&&!root.TablohHiddenApps?.has(app.packageName)&&(!folderSelect.value||category(app)===folderSelect.value)&&(app.label.toLocaleLowerCase().includes(term)||app.packageName.toLocaleLowerCase().includes(term)));
  pinHint.hidden=!visible.length||!managing;
  for(const app of visible.slice(0,limit)){
   const row=doc.createElement('div');row.className='drive-app-row';
   const button=doc.createElement('button');button.type='button';button.className='drive-app-button';
   button.setAttribute('aria-label',app.label);
   const icon=doc.createElement('span');icon.className='drive-app-symbol';
   icon.dataset.package=app.packageName;
   icon.textContent=fallback(app);
   const name=doc.createElement('span');name.textContent=app.label;name.className='drive-app-label';button.title=app.label;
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
   const updateFavoriteLabel=pinned=>{
    const label=(pinned?say('إزالة من المفضلة: ','Remove from favorites: '):say('إضافة للمفضلة: ','Add to favorites: '))+app.label;
    favorite.title=label;favorite.setAttribute('aria-label',label);
   };
   updateFavoriteLabel(starred.has(app.packageName));
   favorite.setAttribute('aria-pressed',String(starred.has(app.packageName)));
   favorite.addEventListener('click',()=>{
    if(doc.body.dataset.drivingSafety==='active')return;
    root.dispatchEvent(new CustomEvent('tabloh-favorite',{detail:{packageName:app.packageName,label:app.label}}));
    const value=favorites().some(a=>a?.packageName===app.packageName);
    favorite.textContent=value?'★':'☆';
    favorite.setAttribute('aria-pressed',String(value));
    updateFavoriteLabel(value);
    if(favoritesOnly&&!value)render();
   });
   const assign=doc.createElement('select');assign.setAttribute('aria-label',say('نقل إلى مجلد: ','Move to folder: ')+app.label);
   for(const name of ['',...new Set([...folders.names,...Object.keys(autoLabels).filter(id=>!folders.disabledAuto.includes(id)).map(autoName)])]){const option=doc.createElement('option');option.value=name;option.textContent=name||say('تلقائي / بدون مجلد','Automatic / no folder');assign.append(option)}
   assign.value=Object.hasOwn(folders.assignments,app.packageName)?folders.assignments[app.packageName]:'';
   assign.onchange=()=>{if(doc.body.dataset.drivingSafety==='active'){render();return}if(assign.value){if(!folders.names.includes(assign.value))folders.names.push(assign.value);folders.assignments[app.packageName]=assign.value;}else delete folders.assignments[app.packageName];saveFolders()};
   row.append(button,favorite,assign);listing.append(row);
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
  else if(apps.length){status.dataset.appCount='true';status.textContent=say('التطبيقات: ','Apps: ')+visible.length;}
 }
 async function load(){
  if(loading){reloadPending=true;return}
  if(!supported()){
   status.textContent=say('قائمة التطبيقات متاحة في Android فقط.','The device app drawer is available on Android only.');
   refresh.disabled=true;search.disabled=true;return;
  }
  loading=true;refresh.disabled=true;delete status.dataset.appCount;status.textContent=say('جارٍ تحميل التطبيقات…','Loading apps…');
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
  }finally{loading=false;refresh.disabled=false;if(reloadPending){reloadPending=false;if(panel.open&&!doc.hidden)void load()}}
 }
 search.addEventListener('input',()=>{limit=PAGE;render()});
 root.addEventListener('tabloh-hidden-apps',render);
 refresh.addEventListener('click',()=>{void load()});
 panel.addEventListener('toggle',()=>{if(panel.open){mountToolbar();void load()}else{managing=false;search.value='';setQuery('');syncMode()}});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&panel.open){icons.clear();void load()}});
 let packageListener=null;
 if(supported()&&plugin()?.addListener)Promise.resolve(plugin().addListener('appsChanged',()=>{icons.clear();if(panel.open&&!doc.hidden)void load();else apps=[]})).then(handle=>{packageListener=handle}).catch(()=>{});
 root.addEventListener('pagehide',()=>{observer?.disconnect();activeLoad++;void packageListener?.remove?.()},{once:true});
 if(!supported()){refresh.disabled=true;search.disabled=true}
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
