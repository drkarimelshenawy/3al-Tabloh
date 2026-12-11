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
 const icons=new Map();
 const favKey='3al-tabloh:drive:favorites:v1';
 let apps=[],page=0,loading=false,activeLoad=0,reloadPending=false;
 const homeGrid='3al-tabloh:autohome:drawer-grid:v1';
 const isHome=()=>doc.body.dataset.runtime==='autohome';
 const gridDefaults=()=>({columns:'auto',names:true,sort:'device'});
 let grid=gridDefaults();
 try{const p=JSON.parse(root.localStorage.getItem(homeGrid)||'null');
  if(p){grid={columns:['3','4','5'].includes(p.columns)?p.columns:'auto',names:p.names!==false,sort:['favorites','alphabetical'].includes(p.sort)?p.sort:'device'}}
 }catch{}
 const metrics=()=>{
  const wide=root.matchMedia('(orientation:landscape)').matches;
  const fallback=wide?4:root.innerWidth<360?3:4;
  const maximum=root.innerWidth<350?3:root.innerWidth<500?4:5;
  const columns=isHome()&&grid.columns!=='auto'?Math.min(maximum,Number(grid.columns)):fallback;
  return [columns,wide?2:root.innerHeight<660?3:4];
 };
 const dirs=()=>doc.documentElement.dir==='rtl'||getComputedStyle(listing).direction==='rtl';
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
 const options=doc.createElement('div');options.className='drive-app-options';options.hidden=true;
 const query=doc.createElement('div');query.className='drive-app-query';query.id='driveAppsQuery';
 searchAction.setAttribute('aria-controls',query.id);filterAction.setAttribute('aria-controls',query.id);
 const setQuery=(kind,focus=false)=>{
  search.hidden=kind!=='search';folderSelect.hidden=kind!=='filter';
  query.hidden=!kind;
  searchAction.setAttribute('aria-expanded',String(kind==='search'));
  filterAction.setAttribute('aria-expanded',String(kind==='filter'));
  if(focus&&kind) (kind==='search'?search:folderSelect).focus();
 };
 search.before(toolbar,query);query.append(search);toolbar.append(searchAction,manage);
 function mountToolbar(){
  const header=panel.querySelector(':scope>.runtime-menu-header'),close=header?.querySelector('.runtime-close');
  if(close&&toolbar.parentElement!==header){
   close.before(toolbar);
   iconButton(close,say('إغلاق','Close'),'<path d="m6 6 12 12M18 6 6 18"/>');
  }
 }
 searchAction.onclick=()=>{
  if(query.hidden||search.hidden){setQuery('search',true);return}
  if(search.value){search.value='';page=0;render()}
  setQuery('');
 };
 filterAction.onclick=()=>setQuery(query.hidden||folderSelect.hidden?'filter':'',true);
 function syncMode(){
  options.hidden=!managing;
  const favoriteOrder=panel.querySelector('.precision-fav-edit');
  if(favoriteOrder&&favoriteOrder.parentElement!==options)options.append(favoriteOrder);
  panel.dataset.managingApps=String(managing);
  manage.title=say(managing?'إنهاء إدارة التطبيقات':'إدارة التطبيقات',managing?'Finish managing apps':'Manage apps');
  manage.setAttribute('aria-label',manage.title);
  manage.setAttribute('aria-pressed',String(managing));
  favoritesFilter.setAttribute('aria-pressed',String(favoritesOnly));
 }
 manage.onclick=()=>{if(doc.body.dataset.drivingSafety==='active')return;managing=!managing;if(!managing&&folderSelect.hidden===false)setQuery('');syncMode();render()};
 favoritesFilter.onclick=()=>{favoritesOnly=!favoritesOnly;page=0;syncMode();render()};
 syncMode();
 const foldersKey='3al-tabloh:autohome:folders:v1';
 let folders={automatic:true,names:[],assignments:{},autoNames:{},order:[],disabledAuto:[]};
 try{const saved=JSON.parse(root.localStorage.getItem(foldersKey)||'null');if(saved&&Array.isArray(saved.names)&&saved.assignments&&typeof saved.assignments==='object')folders={automatic:saved.automatic!==false,names:saved.names.filter(x=>typeof x==='string'&&x.length<=40).slice(0,50),assignments:saved.assignments,autoNames:saved.autoNames&&typeof saved.autoNames==='object'?saved.autoNames:{},order:Array.isArray(saved.order)?saved.order.filter(x=>typeof x==='string').slice(0,60):[],disabledAuto:Array.isArray(saved.disabledAuto)?saved.disabledAuto.filter(x=>typeof x==='string'):[]}}catch{}
 const pagination=doc.createElement('nav');pagination.className='drive-app-pages';pagination.setAttribute('aria-label',say('صفحات التطبيقات','App pages'));
 listing.after(pagination);query.after(options);options.append(filterAction,favoritesFilter);
 const contextual=doc.createElement('dialog');contextual.className='precision-action-dialog drive-app-context';
 contextual.setAttribute('aria-label',say('خيارات التطبيق','App options'));doc.body.append(contextual);
 contextual.addEventListener('click',e=>{if(e.target===contextual)contextual.close()});
 const folderSelect=doc.createElement('select');folderSelect.setAttribute('aria-label',say('المجلد','Folder'));
 const folderTools=doc.createElement('div');folderTools.className='drive-folder-tools';
 const autoLabel=doc.createElement('label'),auto=doc.createElement('input');auto.type='checkbox';auto.checked=folders.automatic;autoLabel.append(auto,doc.createTextNode(say('تنظيم تلقائي','Automatic organization')));
 folderTools.append(autoLabel);options.append(folderTools);query.append(folderSelect);folderTools.append(refresh);mountToolbar();setQuery('');
 if(isHome()){
  const viewOptions=doc.createElement('div');viewOptions.className='drive-home-grid-options';
  const field=(caption,items,value,onChange)=>{
   const label=doc.createElement('label'),control=doc.createElement('select');
   label.textContent=caption;control.setAttribute('aria-label',caption);
   for(const [id,title] of items){const opt=doc.createElement('option');opt.value=id;opt.textContent=title;control.append(opt)}
   control.onchange=()=>{
    if(doc.body.dataset.drivingSafety==='active'){control.value=value();return}
    onChange(control.value);page=0;
    try{root.localStorage.setItem(homeGrid,JSON.stringify(grid));render()}catch{
     status.textContent=say('تعذّر حفظ شكل الشبكة.','Could not save the app grid.');
    }
   };
   control.value=value();label.append(control);viewOptions.append(label);
  };
  field(say('الأعمدة','Columns'),[['auto',say('تلقائي','Auto')],['3','3'],['4','4'],['5','5']],()=>grid.columns,v=>{grid.columns=v});
  field(say('أسماء التطبيقات','App labels'),[['yes',say('إظهار','Show')],['no',say('إخفاء','Hide')]],()=>grid.names?'yes':'no',v=>{grid.names=v==='yes'});
  field(say('الترتيب','Sort'),[['device',say('الترتيب الحالي','Current order')],['alphabetical',say('أبجدي','Alphabetical')],['favorites',say('المفضلة أولًا','Favorites first')]],()=>grid.sort,v=>{grid.sort=v});
  options.append(viewOptions);
 }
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
 folderSelect.onchange=()=>{page=0;render()};
 root.addEventListener('tabloh-favorite-manager-closed',()=>{if(panel.open&&apps.length)render()});
 let pages=1,pointer=null,hold=0,blockedUntil=0,swiping=false;
 const stopHold=()=>{root.clearTimeout(hold);hold=0};
 function go(target){const next=Math.max(0,Math.min(pages-1,target));if(next===page)return;page=next;render();}
 listing.addEventListener('pointerdown',e=>{if(e.isPrimary===false||e.button!==0)return;pointer={x:e.clientX,y:e.clientY,id:e.pointerId};swiping=false});
 listing.addEventListener('pointermove',e=>{if(pointer&&e.pointerId===pointer.id&&(Math.abs(e.clientX-pointer.x)>10||Math.abs(e.clientY-pointer.y)>10)){stopHold();swiping=true}});
 root.addEventListener('pointerup',e=>{stopHold();if(!pointer||e.pointerId!==pointer.id)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;if(swiping&&Math.abs(dx)>=36&&Math.abs(dx)>Math.abs(dy)*1.2){blockedUntil=Date.now()+450;go(page+(dx*(dirs()?1:-1)>0?1:-1));}});
 root.addEventListener('pointercancel',()=>{pointer=null;stopHold()});
 panel.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest('input,select,textarea')||pages<=1)return;e.preventDefault();go(page+(e.key===(dirs()?'ArrowRight':'ArrowLeft')?1:-1));pagination.querySelector('[aria-current]')?.focus()});
 let resizeFrame=0;root.addEventListener('resize',()=>{if(panel.open){root.cancelAnimationFrame(resizeFrame);resizeFrame=root.requestAnimationFrame(()=>render())}});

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
  if(isHome()&&grid.sort!=='device'){
   const order=new Intl.Collator(en?'en':'ar',{numeric:true,sensitivity:'base'});
   visible.sort((a,b)=>(grid.sort==='favorites'?Number(starred.has(b.packageName))-Number(starred.has(a.packageName)):0)||order.compare(a.label,b.label)||a.packageName.localeCompare(b.packageName));
  }
  const [columns,rows]=metrics(),pageSize=columns*rows;
  pages=Math.max(1,Math.ceil(visible.length/pageSize));page=Math.min(page,pages-1);
  listing.style.setProperty('--drawer-cols',columns);
  listing.style.setProperty('--drawer-rows',rows);
  listing.dataset.apps=String(visible.length);
  const shown=visible.slice(page*pageSize,(page+1)*pageSize);
  for(const app of shown){
   const row=doc.createElement('div');row.className='drive-app-row';
   const button=doc.createElement('button');button.type='button';button.className='drive-app-button';
   button.setAttribute('aria-label',app.label);
   const icon=doc.createElement('span');icon.className='drive-app-symbol';
   icon.dataset.package=app.packageName;
   icon.textContent=fallback(app);
   const name=doc.createElement('span');name.textContent=app.label;name.className='drive-app-label';name.dir='auto';button.title=app.label;
   if(isHome()&&!grid.names){name.hidden=true;name.style.display='none'}
   button.draggable=false;
   
   const optionsButton=doc.createElement('button');optionsButton.type='button';optionsButton.className='drive-app-item-options';optionsButton.textContent='⋯';
   optionsButton.setAttribute('aria-haspopup','dialog');
   optionsButton.setAttribute('aria-label',say('خيارات ','Options for ')+app.label);
   optionsButton.addEventListener('click',()=>openContext());
   button.append(icon,name);
   button.addEventListener('click',async()=>{
    if(Date.now()<blockedUntil||contextual.open)return;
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
   function openContext(){
    if(contextual.open||doc.body.dataset.drivingSafety==='active')return;
    stopHold();blockedUntil=Date.now()+500;
    const original=button;
    const header=doc.createElement('header');header.className='cockpit-dialog-heading';
    const title=doc.createElement('h2');title.textContent=app.label;title.dir='auto';
    const close=iconButton(doc.createElement('button'),say('إغلاق','Close'),'<path d="m6 6 12 12M18 6 6 18"/>');close.classList.add('precision-action-close');
    close.onclick=()=>contextual.close();header.append(title,close);
    const star=favorite.cloneNode();star.textContent=favorite.getAttribute('aria-pressed')==='true'?say('إزالة من المفضلة','Remove from favorites'):say('إضافة للمفضلة','Add to favorites');
    star.removeAttribute('aria-label');star.removeAttribute('title');
    star.className='drive-app-context-action';star.onclick=()=>{favorite.click();contextual.close()};
    const choose=assign.cloneNode(true);choose.value=assign.value;
    const label=doc.createElement('label');label.textContent=say('نقل إلى مجلد','Move to folder');label.append(choose);
    choose.onchange=()=>{assign.value=choose.value;assign.dispatchEvent(new Event('change'));contextual.close()};
    const hide=doc.createElement('button');hide.type='button';hide.className='drive-app-context-action';
    hide.textContent=say('إعدادات إخفاء التطبيقات','App visibility settings');
    hide.onclick=()=>{const settings=doc.getElementById('driveLauncherPanel');if(!settings)return;contextual.close();panel.open=false;settings.open=true;
     const group=Array.from(settings.children).find(child=>child.tagName==='DETAILS'&&/المخفية|hidden apps/i.test(child.querySelector('summary')?.textContent||''));
     if(group){group.open=true;group.querySelector('summary')?.focus()}};
    contextual.replaceChildren(header,star,label,hide);
    const bounds=button.getBoundingClientRect(),w=Math.min(280,root.innerWidth-20);
    const beside=bounds.right+w+16<=root.innerWidth?bounds.right+6:bounds.left-w-6;
    contextual.style.setProperty('--drawer-context-inline',Math.max(10,Math.min(root.innerWidth-w-10,beside))+'px');
    contextual.style.setProperty('--drawer-context-top',Math.max(8,Math.min(root.innerHeight-212,bounds.top))+'px');
    contextual.addEventListener('close',()=>{if(panel.open)(original.isConnected?original:listing.querySelector('button'))?.focus({preventScroll:true})},{once:true});
    contextual.showModal();
   }
   button.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary!==false){stopHold();hold=root.setTimeout(openContext,525)}});
   button.addEventListener('contextmenu',e=>{e.preventDefault();openContext()});
   button.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){e.preventDefault();openContext()}});
   row.append(button,optionsButton,favorite,assign);listing.append(row);
   if(observer)observer.observe(icon);
   else if(listing.childElementCount<=12)void loadIcon(app.packageName,icon);
  }
  pagination.hidden=pages<=1;pagination.replaceChildren();
  const step=(label,glyph,delta)=>{
   const b=doc.createElement('button');b.type='button';b.className='drive-page-step';b.textContent=glyph;b.setAttribute('aria-label',label);
   b.disabled=delta<0?page===0:page===pages-1;b.onclick=()=>{go(page+delta);pagination.querySelector('[aria-current]')?.focus()};return b;
  };
  pagination.append(step(say('الصفحة السابقة','Previous page'),dirs()?'›':'‹',-1));
  const cap=Math.min(5,pages),start=Math.max(0,Math.min(pages-cap,page-Math.floor(cap/2)));
  for(let i=start;i<start+cap;i++){
   const dot=doc.createElement('button');dot.type='button';dot.className='drive-page-dot';
   dot.setAttribute('aria-label',say('صفحة ','Page ')+(i+1)+' / '+pages);
   if(i===page)dot.setAttribute('aria-current','page');
   dot.onclick=()=>{go(i);pagination.querySelector('[aria-current]')?.focus()};pagination.append(dot);
  }
  pagination.append(step(say('الصفحة التالية','Next page'),dirs()?'‹':'›',1));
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
   page=0;search.disabled=false;render();
   if(!apps.length)status.textContent=say('لم يعرض Android تطبيقات قابلة للتشغيل.','Android returned no launchable apps.');
  }catch{
   apps=[];listing.replaceChildren();pagination.hidden=true;
   status.textContent=say('تعذر قراءة تطبيقات الجهاز.','Unable to read device apps.');
  }finally{loading=false;refresh.disabled=false;if(reloadPending){reloadPending=false;if(panel.open&&!doc.hidden)void load()}}
 }
 search.addEventListener('input',()=>{page=0;render()});
 root.addEventListener('tabloh-hidden-apps',()=>{if(panel.open)render()});
 new MutationObserver(()=>{if(doc.body.dataset.drivingSafety==='active'){if(contextual.open)contextual.close();if(managing){managing=false;setQuery('');syncMode()}}}).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
 refresh.addEventListener('click',()=>{void load()});
 panel.addEventListener('toggle',()=>{if(panel.open){mountToolbar();void load()}else{if(contextual.open)contextual.close();stopHold();managing=false;search.value='';page=0;setQuery('');syncMode()}});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&panel.open){icons.clear();void load()}});
 let packageListener=null;
 if(supported()&&plugin()?.addListener)Promise.resolve(plugin().addListener('appsChanged',()=>{icons.clear();if(panel.open&&!doc.hidden)void load();else apps=[]})).then(handle=>{packageListener=handle}).catch(()=>{});
 root.addEventListener('pagehide',()=>{observer?.disconnect();activeLoad++;void packageListener?.remove?.()},{once:true});
 if(!supported()){refresh.disabled=true;search.disabled=true}
}
if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',init);
})(typeof globalThis!=='undefined'?globalThis:this);
