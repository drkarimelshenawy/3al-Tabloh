(function(root){const c=typeof module==='object'&&module.exports?require('../design-studio/core.js'):root.TablohDesignStudio;const a=typeof module==='object'&&module.exports?require('../design-studio/appearance-integration.js'):root.TablohAppearanceIntegration;const api=(function runtime(C,A){
 'use strict';
 const key='3al-tabloh:appearance-active:v1';
 const surfaces=['app','drive','autohome'],obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function all(storage){
  const raw=storage?.getItem(key);
  if(raw==null)return {};
  if(typeof raw!=='string'||raw.length>32768)throw Error('active-appearance-invalid');
  const value=JSON.parse(raw);
  if(!obj(value)||value.version!==1||!obj(value.surfaces))throw Error('active-appearance-invalid');
  const result={};
  for(const id of surfaces){const p=value.surfaces[id];if(obj(p)&&p.version===1&&p.surface===id)result[id]=C.normalize(p)}
  return result;
 }
 function active(storage,surface,systemDark=false){
  try{const p=all(storage)[surface];return p?Object.freeze({appearance:p,tokens:C.resolve(p,systemDark)}):null}catch{return null}
 }
 function set(storage,surface,enabled){
  if(!surfaces.includes(surface)||!storage)throw Error('invalid-surface');
  const state=all(storage);
  if(enabled){const p=A.loadProfile(storage,surface);if(!p)throw Error('save-surface-first');state[surface]=p}
  else delete state[surface];
  storage.setItem(key,JSON.stringify({version:1,surfaces:state}));
 }
 const gaugeMap={theme:'theme',ring:'hybrid',analog:'pro-classic',digital:'pro-digital',linear:'sport-bar',minimal:'pro-minimal',motorcycle:'pro-classic',dual:'hybrid',hud:'blue-hud','luxury-analog':'pro-classic','retro-analog':'pro-classic'};
 function gauge(p){const id=p.gauge==='theme'?C.themes[p.theme].face:p.gauge;return id==='legacy-digital'?'digital':Object.hasOwn(C.speedometerNames,id)?id:gaugeMap[id]||'theme'}
 function shell(surface,t){return surface==='drive'?(t.mode==='light'?'day-sport':'night-gt'):(t.mode==='light'?'studio':'lounge')}
 function local(){try{return globalThis.localStorage}catch{return null}}
 // A document retains its activated snapshot. Another tab cannot change the layout while driving.
 const session=new Map();
 function current(surface){
  if(!session.has(surface)){const p=active(local(),surface)?.appearance||null;session.set(surface,p?{p,results:new Map()}:null)}
  const entry=session.get(surface);if(!entry)return null;
  const dark=globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches===true;
  if(!entry.results.has(dark))entry.results.set(dark,Object.freeze({appearance:entry.p,tokens:C.resolve(entry.p,dark)}));
  return entry.results.get(dark);
 }
 // A preview lives only in this document. Keep the original snapshot even
 // when another tab updates its profile, and refuse conflicting writes.
 let editing=null,restoring=false;
 function beginPreview(surface,allowed,refresh){
  if(editing||!['drive','autohome'].includes(surface)||!allowed())return null;
  const storage=local(),profileKey=A.profileKey,original=current(surface)?.appearance||null;
  const previous=session.get(surface),saved=A.loadProfile(storage,surface);
  const initial=[storage.getItem(key),storage.getItem(profileKey)];
  const transaction={
   original,saved,
   show(raw){
    if(editing!==transaction||!allowed())return false;
    session.set(surface,raw?{p:C.normalize({...raw,surface}),results:new Map()}:previous);
    refresh();return true
   },
   cancel(){
    if(editing!==transaction)return;
    editing=null;session.set(surface,previous);
    restoring=true;try{refresh()}finally{restoring=false}
   },
   commit(raw){
    if(editing!==transaction||!allowed())return false;
    if(initial[0]!==storage.getItem(key)||initial[1]!==storage.getItem(profileKey))throw Error('profile-conflict');
    A.saveProfile(storage,C.normalize({...raw,surface}));
    try{changeLocal(surface,true)}catch(error){
     if(initial[1]===null)storage.removeItem(profileKey);else storage.setItem(profileKey,initial[1]);
     throw error
    }
    editing=null;refresh();return true
   }
  };
  editing=transaction;return transaction
 }
 function changeLocal(surface,enabled){set(local(),surface,enabled);session.delete(surface);}
 // A legacy/layout gauge choice updates only the gauge of the active Studio design.
 function changeDriveGauge(value){
  const id=value==='digital'?'legacy-digital':value;
  if(editing||!C.gauges.includes(id)||globalThis.TablohCockpitLayout?.canEdit?.()!==true)return false;
  const storage=local();if(!storage)return false;
  try{
   const before=current('drive')?.appearance,state=all(storage);
   if(!before||JSON.stringify(state.drive)!==JSON.stringify(before))return false;
   const next=C.normalize({...before,gauge:id});
   const saved=A.loadProfile(storage,'drive'),backup=storage.getItem(A.profileKey);
   A.saveProfile(storage,{...(saved||before),gauge:id});
   try{storage.setItem(key,JSON.stringify({version:1,surfaces:{...state,drive:next}}))}
   catch(error){if(backup===null)storage.removeItem(A.profileKey);else storage.setItem(A.profileKey,backup);throw error}
   session.delete('drive');return true;
  }catch{return false}
 }
 const wallpapers={road:'night-circuit',horizon:'coastal-sunset',mountain:'mountain-sunset',grid:'night-city',gradient:'golden-abstract',ambient:'neon-wave'};
 const materials={signature:'brushed-metal',luxury:'champagne-metal',motorsport:'carbon-fiber',future:'radial-metal',retro:'walnut'};
 const assetBase=typeof document==='object'&&document.currentScript?new URL('../design-studio/production-assets/',document.currentScript.src).href:null;
 function artwork(result){
  const p=result.appearance,t=result.tokens,enabled=t.artwork&&t.mode!=='amoled'&&t.mode!=='light'&&t.theme!=='minimal';
  const wall=enabled&&Object.hasOwn(wallpapers,p.background)?wallpapers[p.background]:null;
  const photo=p.background==='personal'&&t.mode!=='amoled'&&(p.wallpaperRef?globalThis.TablohAppearanceImages?.read(p.wallpaperRef):globalThis.TablohStudioLibrary?.photoStore(local())?.get('wallpaper'));
  const material=enabled&&Object.hasOwn(materials,p.theme)?materials[p.theme]:null;
  return {wall:photo?'url('+JSON.stringify(photo)+')':wall&&assetBase?'url("'+assetBase+'wallpapers/'+wall+'.webp")':'none',material:material&&assetBase?'url("'+assetBase+'materials/'+material+'.webp")':'none',dim:String(Math.min(.92,.72+p.wallDim/500))};
 }
 function standbyPreferences(base,p){
  if(!p)return base;
  const faces={digital:'mono',analog:'signature',vehicle:'vehicle',minimal:'minimal',sport:'sport-analog',scenic:'night-tunnel',weather:'mono',prayer:'mono',media:'mono'};
  return {...base,theme:Object.hasOwn(faces,p.standby)?faces[p.standby]:base.theme,format:p.clockFormat,date:p.date};
 }
 function faceArtwork(p,t){
  if(!t.artwork||t.mode!=='dark-blue'||p.theme==='minimal')return null;
  const face=p.gauge==='theme'?C.themes[p.theme].face:p.gauge;
  if(face==='retro-analog')return 'retro-brass';
  if(face==='luxury-analog')return 'luxury-gold';
  if(face==='digital')return t.theme==='future'?'future-octagon':'digital-rect';
  if(['ring','analog','dual','motorcycle'].includes(face))return 'signature-steel';
  return null;
 }
 const vars=['bg','surface','ink','muted','accent','edge','button-ink','radius','wall','material','dim','gauge-art','clock-art','motion','ui-font','ui-text'];
 function vehicleArt(node,p,t){
  const card=node.querySelector?.('.auto-vehicle');if(!card)return;
  const prior=card.querySelector(':scope > .appearance-vehicle-art');
  const data=p?.vehicleImage==='personal'&&(p.vehiclePhotoRef?globalThis.TablohAppearanceImages?.read(p.vehiclePhotoRef):globalThis.TablohStudioLibrary?.photoStore(local())?.get('vehicle'));
  if(!data&&(p?.vehicleArt!=='generic'||!globalThis.TablohStudioRender?.vectorVehicle)){prior?.remove();return}
  const d=node.ownerDocument;
  const art=data?d.createElement('img'):d.createElementNS('http://www.w3.org/2000/svg','svg');
  art.setAttribute('class','appearance-vehicle-art');art.setAttribute('aria-hidden','true');
  if(p.theme==='sirocco')art.dataset.siroccoVehicle=data?'photo':'illustration';
  if(prior)prior.replaceWith(art);else card.prepend(art);
  if(data){art.alt='';art.src=data}
  else{
   const renderer=globalThis.TablohStudioRender;
   const production=globalThis.TablohProductionArt;
   const view=p.theme==='sirocco'&&!production?.vehicleId(p.vehicle,p.view)
    ?production?.views(p.vehicle,C.vehicles[p.vehicle]?.type)?.find(angle=>production.vehicleId(p.vehicle,angle)):p.view;
   if(production?.vehicleId(p.vehicle,view)&&renderer.vehicle)renderer.vehicle(art,{...p,view},t);
   else renderer.vectorVehicle(art,p,t);
  }
 }
 const painted=new WeakMap();
 function paint(node,surface,result=current(surface)){
  if(!node)return;
  const before=painted.get(node);
  if(before&&before.surface===surface&&before.result===result)return;
  if(!result){vehicleArt(node,null,null);for(const key of ['p7Surface','p7Theme','p7Mode','p7Face','p7Motion','p7Clock','p7WallpaperPhoto','p7CardShape','p7Background','masarRoad','masarHeader'])delete node.dataset[key];for(const k of vars)node.style.removeProperty('--p7-'+k);painted.set(node,{surface,result});return}
  const t=result.tokens,p=result.appearance;
  vehicleArt(node,p,t);
  node.dataset.p7Surface=surface;node.dataset.p7Theme=t.theme;node.dataset.p7Mode=t.mode;
  node.dataset.p7Face=p.gauge==='theme'?C.themes[p.theme].face:p.gauge;
  node.dataset.p7Clock=p.clock;node.dataset.p7Background=p.background;
  if(t.theme==='masar'&&surface==='autohome'){
   node.dataset.masarRoad=String(p.masarRoad!==false);
   node.dataset.masarHeader=p.masarHeader||'full';
  }else {delete node.dataset.masarRoad;delete node.dataset.masarHeader;}

  if(p.cardShape)node.dataset.p7CardShape=p.cardShape;else delete node.dataset.p7CardShape;node.dataset.p7Motion=String(t.motion);
  if(p.background==='personal')node.dataset.p7WallpaperPhoto='true';else delete node.dataset.p7WallpaperPhoto;
  const rgb=t.accent.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  const luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  const face=faceArtwork(result.appearance,t);
  const clockFaces={analog:'minimal',luxury:'luxury',retro:'retro'};
  const clock=t.artwork&&t.mode==='dark-blue'&&t.theme!=='minimal'&&Object.hasOwn(clockFaces,result.appearance.clock)?clockFaces[result.appearance.clock]:null;
  const tones={warm:t.mode==='light'?'#523924':'#fff2d7',cool:t.mode==='light'?'#153d63':'#d4efff'};
  const fonts={serif:'"Tabloh Arabic", Georgia, serif',mono:'"Tabloh Arabic", ui-monospace, monospace'};
  const ink=Object.hasOwn(tones,p.textTone)?tones[p.textTone]:t.ink;
  const radius=p.cardShape==='crisp'?8:p.cardShape==='round'?26:t.radius;
  const uiFont=Object.hasOwn(fonts,p.textFont)?fonts[p.textFont]:'inherit';
  const uiText=p.textScale==='compact'?'.94':p.textScale==='large'?'1.12':'1';
  const values={'gauge-art':assetBase&&face?'url("'+assetBase+'gauge-frames/'+face+'.webp")':'none','clock-art':assetBase&&clock?'url("'+assetBase+'clock-faces/'+clock+'.webp")':'none',bg:p.masarBackdrop||t.background,surface:t.surface,ink,muted:t.muted,accent:t.accent,edge:`color-mix(in srgb,${t.muted} 42%,${t.surface})`,'button-ink':luminance>.179?'#000':'#fff',radius:radius+'px','ui-font':uiFont,'ui-text':uiText,motion:t.motion+'ms',...artwork(result)};
  for(const [k,v] of Object.entries(values))node.style.setProperty('--p7-'+k,v);
  painted.set(node,{surface,result});
 }
 function controls(host,surface,{allowed=()=>true,apply=()=>{},studioPath='design-studio/index.html'}={}){
  if(!host||host.querySelector('[data-p7-controls]'))return;
  const d=host.ownerDocument,en=d.documentElement.lang==='en',t=(a,b)=>en?b:a;
  const wrap=d.createElement('section');wrap.dataset.p7Controls='true';wrap.className='p7-controls';
  const h=d.createElement('strong');h.textContent=surface==='app'?t('المظهر والتصميم','Appearance and design'):t('تصميمات سابقة','Legacy designs');
  const note=d.createElement('p');note.textContent=t('احفظ تصميم الواجهة في الاستوديو، ثم طبّقه هنا. يمكنك الرجوع للمظهر السابق.','Save a surface design in Studio, then apply it here. You can return to the previous appearance.');
  const info=d.createElement('small');info.setAttribute('role','status');
  const button=(label,fn)=>{const b=d.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b};
  function can(){if(allowed())return true;info.textContent=t('غيّر التصميم بعد التوقف.','Customize when parked.');return false}
  function refresh(){let saved=false;try{saved=!!A.loadProfile(local(),surface)}catch{}
   const selected=current(surface);if(surface==='app'){use.disabled=!saved;revert.disabled=!selected}info.textContent=selected?t('مظهر Pro مفعّل','Pro appearance active'):saved?t('تصميم محفوظ جاهز للتطبيق','Saved design ready'):t('لا يوجد تصميم محفوظ لهذه الواجهة','No saved design for this surface');}
  const use=button(t('تطبيق التصميم المحفوظ','Apply saved design'),()=>{if(!can())return;try{changeLocal(surface,true);apply();refresh()}catch{info.textContent=t('تعذّر التطبيق؛ احفظ تصميم الواجهة أولًا.','Could not apply; save the surface design first.')}});
  const revert=button(t('الرجوع للمظهر السابق','Return to previous appearance'),()=>{if(!can())return;try{changeLocal(surface,false);apply();refresh()}catch{info.textContent=t('تعذّر الرجوع','Could not restore previous appearance')}});
  const open=button(t('أدوات التصميم والنسخ الاحتياطي','Design tools and backup'),()=>{if(can())globalThis.location.assign(studioPath+'?surface='+surface+'&tools=archive')});
  open.dataset.p7Action='open';use.dataset.p7Action='apply';revert.dataset.p7Action='revert';
  if(surface==='app'){
   wrap.append(open,use,revert,info);
   const modes=d.createElement('div');modes.className='p7-surface-switch';modes.setAttribute('role','group');
   const label=d.createElement('small');label.textContent=t('مظهر واجهات القيادة','Cockpit appearance');modes.setAttribute('aria-label',label.textContent);modes.append(label);
   for(const [id,title] of [['autohome','AutoHome'],['drive','Drive Mode']]){
    const b=button(title,()=>globalThis.location.assign('cockpit/index.html?mode='+id+'&appearance=1'));
    modes.append(b)
   }
   wrap.append(modes);
  }else wrap.append(h,note,open,use,revert,info);
  host.append(wrap);refresh();wrap.addEventListener('p7-refresh',refresh);
 }
 function diagnostics(){const root=globalThis.document?.documentElement;if(root)paint(root,'app',current('app'))}
 function deactivate(surface){try{changeLocal(surface,false);return true}catch{return false}}
 return Object.freeze({key,active,set,current,beginPreview,changeDriveGauge,isRestoring:()=>restoring,gauge,shell,paint,controls,diagnostics,deactivate,standbyPreferences,faceArtwork});
})(c,a);if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohAppearanceRuntime=api;})(typeof globalThis==='object'?globalThis:this);
