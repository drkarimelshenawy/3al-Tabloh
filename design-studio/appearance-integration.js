(function(root){const C=typeof module==='object'&&module.exports?require('./core.js'):root.TablohDesignStudio;const api=(function integration(C){
 'use strict';
 const keys=Object.freeze({display:'3at-theme',accent:'3at-gpro-accent',background:'3at-gpro-background',drive:'3al-tabloh:cockpit-appearance:v1:drive',autohome:'3al-tabloh:cockpit-appearance:v1:autohome',driveLayout:'3al-tabloh:pro-layout:v1',homeLayout:'3al-tabloh:autohome:pro-layout:v1',homeClock:'3al-tabloh:autohome:clock-display:v1',standby:'3al-tabloh:autohome:standby:v1'});
 const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 const maps={
 display:{system:'automatic',auto:'automatic',light:'light',dark:'dark-blue'},
 accent:{orange:'amber',teal:'emerald',blue:'ocean'},
 background:{none:'none',glow:'gradient',titanium:'solid'},
 driveTheme:{'night-gt':'luxury','day-sport':'motorsport'},
 homeTheme:{lounge:'luxury',studio:'minimal'},
 gauge:{theme:'theme',...Object.fromEntries(Object.keys(C.speedometerNames).map(id=>[id,id])),digital:'legacy-digital'},
 clock:{digital:'digital',large:'large',analog:'analog',compact:'minimal'},
 standby:{signature:'digital',mono:'minimal',night:'digital',split:'digital',orbit:'analog',instrument:'analog',led:'digital','mono-xl':'minimal','flip-gt':'digital',champagne:'analog',midnight:'digital','sport-analog':'analog','night-tunnel':'scenic',vehicle:'vehicle',minimal:'minimal'}
 };
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 function read(storage,key,json=false){
  try{const raw=storage?.getItem(key);if(raw===null||raw===undefined)return {state:'absent'};
   if(typeof raw!=='string'||raw.length>32768)return {state:'invalid'};
   if(!json)return {state:'ok',value:raw};
   const value=JSON.parse(raw);return obj(value)?{state:'ok',value}:{state:'invalid'};
  }catch{return {state:'unreadable'}}
 }
 // Read only selected appearance keys. Never expose raw objects or write legacy data.
 function previewLegacy(storage,surface,current){
  if(!['app','drive','autohome'].includes(surface))throw Error('unsupported-surface');
  const before=C.normalize(current),patch={surface},notes=[];
  function note(source,field,status){notes.push(Object.freeze({source,field,status}))}
  function get(id,json=false){const r=read(storage,keys[id],json);if(r.state!=='ok')note(id,null,r.state);return r.state==='ok'?r.value:undefined}
  function mapped(source,field,value,map){if(value===undefined)return;if(own(map,value)){patch[field]=map[value];note(source,field,'mapped')}else note(source,field,'unmapped')}
  function allowed(source,field,value,values){if(value===undefined)return;if(values.includes(value)){patch[field]=value;note(source,field,'mapped')}else note(source,field,'unmapped')}
  function compatibleLayout(source,value){if(value===undefined)return false;const ok=C.acceptsLayout(surface,value);if(ok)patch.layout=value;note(source,'layout',ok?'mapped':'unmapped');return ok}
  mapped('display','display',get('display'),maps.display);
  // Main app accents and backgrounds are not asserted to be cockpit preferences.
  if(surface==='app'){
   mapped('accent','variant',get('accent'),maps.accent);
   mapped('background','background',get('background'),maps.background);
  }else if(surface==='drive'){
   const appearance=get('drive',true),layout=get('driveLayout',true);
   if(appearance){mapped('drive','theme',appearance.theme,maps.driveTheme);mapped('drive','gauge',appearance.gauge,maps.gauge)}
   if(layout){const compatible=compatibleLayout('driveLayout',layout.selected);
    if(compatible&&obj(layout.profiles)&&Object.hasOwn(layout.profiles,layout.selected)){
     const profile=layout.profiles[layout.selected];
     if(obj(profile)&&profile.gauge!==null)mapped('driveLayout','gauge',profile.gauge,maps.gauge);
    }
    note('driveLayout',null,'retained-legacy-only'); // card sizes, order and slots stay with their original owner
   }
  }else{
   const appearance=get('autohome',true),layout=get('homeLayout'),clock=get('homeClock',true),standby=get('standby',true);
   if(appearance)mapped('autohome','theme',appearance.theme,maps.homeTheme);
   compatibleLayout('homeLayout',layout);
   if(clock){mapped('homeClock','clock',clock.mode,maps.clock);allowed('homeClock','clockFormat',clock.format,['12','24']);allowed('homeClock','date',clock.date,[true,false])}
   if(standby){mapped('standby','standby',standby.theme,maps.standby);note('standby',null,'retained-legacy-only')}
  }
  const count=notes.filter(n=>n.status==='mapped').length;
  return Object.freeze({surface,appearance:C.normalize({...before,...patch}),notes:Object.freeze(notes),count});
 }
 const profileKey='3al-tabloh:design-studio:surface-profiles:v1';
 const surfaces=['app','drive','autohome'];
 function profiles(storage){
  const record=read(storage,profileKey,true);
  if(record.state==='absent')return {};
  if(record.state!=='ok'||record.value.version!==1||!obj(record.value.profiles))throw Error('profile-store-unreadable');
  const result={};
  for(const surface of Object.keys(record.value.profiles)){const p=record.value.profiles[surface];if(!surfaces.includes(surface)||!obj(p)||p.version!==1||p.surface!==surface)throw Error('profile-store-unreadable');result[surface]=C.normalize(p)}
  return result;
 }
 function loadProfile(storage,surface){
  if(!surfaces.includes(surface))throw Error('unsupported-surface');
  return profiles(storage)[surface]||null;
 }
 function saveProfile(storage,raw){
  if(!obj(raw)||!surfaces.includes(raw.surface))throw Error('unsupported-surface');
  const p=C.normalize(raw),all=profiles(storage);
  if(!storage)throw Error('storage-unavailable');
  storage.setItem(profileKey,JSON.stringify({version:1,profiles:{...all,[p.surface]:p}}));
  return p;
 }
 function removeProfile(storage,surface){
  if(!surfaces.includes(surface))throw Error('unsupported-surface');
  const all=profiles(storage);delete all[surface];
  if(!storage)throw Error('storage-unavailable');
  storage.setItem(profileKey,JSON.stringify({version:1,profiles:all}));
 }
 // A single-key appearance-only backup. No user photos, telemetry, account data, or production settings.
 function exportProfiles(storage){
  return JSON.stringify({format:'tabloh-surface-appearance',version:1,profiles:profiles(storage)},null,2);
 }
 function inspectBackup(text){
  if(typeof text!=='string'||text.length>32768)throw Error('invalid-size');
  const data=JSON.parse(text);
  if(!obj(data)||data.format!=='tabloh-surface-appearance'||data.version!==1||!obj(data.profiles))throw Error('unsupported-backup');
  const result={};
  for(const key of Object.keys(data.profiles)){
   const p=data.profiles[key];
   if(!surfaces.includes(key)||!obj(p)||p.version!==1||p.surface!==key)throw Error('invalid-profile');
   result[key]=C.normalize(p);
  }
  if(!Object.keys(result).length)throw Error('empty-backup');
  return Object.freeze(result);
 }
 function previewBackup(storage,text){
  const incoming=inspectBackup(text),current=profiles(storage);
  const added=[],conflicts=[],unchanged=[];
  for(const key of Object.keys(incoming)){
   if(!Object.hasOwn(current,key))added.push(key);
   else if(JSON.stringify(current[key])===JSON.stringify(incoming[key]))unchanged.push(key);
   else conflicts.push(key);
  }
  return Object.freeze({incoming,current:Object.freeze(current),added:Object.freeze(added),conflicts:Object.freeze(conflicts),unchanged:Object.freeze(unchanged)});
 }
 function restoreBackup(storage,text,{replace=false,expectedCurrent}={}){
  if(!storage)throw Error('storage-unavailable');
  const plan=previewBackup(storage,text),current=plan.current,next={...current};
  if(expectedCurrent!==undefined&&JSON.stringify(expectedCurrent)!==JSON.stringify(current))throw Error('profile-review-stale');
  for(const key of [...plan.added,...(replace===true?plan.conflicts:[])])next[key]=plan.incoming[key];
  // Never clear a surface absent from the incoming backup, and never write if nothing changes.
  const count=plan.added.length+(replace===true?plan.conflicts.length:0);
  if(count)storage.setItem(profileKey,JSON.stringify({version:1,profiles:next}));
  return Object.freeze({restored:count,skipped:replace===true?0:plan.conflicts.length});
 }
 // App backups add the explicit Road layout, without copying raw cockpit settings.
 function exportAppAppearance(storage){
  const data=JSON.parse(exportProfiles(storage));
  const layout=read(storage,keys.driveLayout,true).value;
  if(layout?.selected==='on-the-road'){
   data.roadLayout={side:layout.profiles?.['on-the-road']?.side==='end'?'end':'start'};
  }
  return data;
 }
 function inspectAppAppearance(data){
  if(!obj(data)||data.format!=='tabloh-surface-appearance'||data.version!==1||!obj(data.profiles))throw Error('invalid-surface-appearance');
  const hasProfiles=Object.keys(data.profiles).length>0;
  if(hasProfiles)inspectBackup(JSON.stringify(data));
  if(Object.hasOwn(data,'roadLayout')){
   const r=data.roadLayout;
   if(!obj(r)||Object.keys(r).length!==1||!Object.hasOwn(r,'side')||!['start','end'].includes(r.side))throw Error('invalid-road-layout');
  }
  return hasProfiles||Object.hasOwn(data,'roadLayout');
 }
 function restoreAppAppearance(storage,data){
  if(!inspectAppAppearance(data))return {restored:0,skipped:0};
  const result=Object.keys(data.profiles).length?restoreBackup(storage,JSON.stringify(data)):{restored:0,skipped:0};
  let restored=result.restored,skipped=result.skipped;
  if(data.roadLayout){
   const road='on-the-road',side=data.roadLayout.side,current=read(storage,keys.driveLayout,true);
   // Do not replace a destination's independently selected layout or unreadable settings.
   if(current.state==='absent'){
    storage.setItem(keys.driveLayout,JSON.stringify({selected:road,profiles:{[road]:{layout:road,side}}}));
    restored++;
   }else if(current.value?.selected!==road||(current.value.profiles?.[road]?.side==='end'?'end':'start')!==side)skipped++;
  }
  return {restored,skipped};
 }
 // Future production consumers read an explicitly saved preview only, and opt in outside this module.
 function savedProjection(storage,surface,systemDark=false){
  if(!['app','drive','autohome'].includes(surface))return null;
  let p;
  try{p=loadProfile(storage,surface)}catch{return null}
  if(!p){const profileRecord=read(storage,profileKey,true);if(profileRecord.state!=='absent')return null;const r=read(storage,C.key,true);
   if(r.state!=='ok'||r.value.version!==1||r.value.surface!==surface)return null;
   p=C.normalize(r.value);
  }
  const t=C.resolve(p,systemDark);
  const appearance={theme:p.theme,display:p.display,variant:p.variant,background:p.background,wallDim:p.wallDim,performance:p.performance,reducedMotion:p.reducedMotion};
  if(surface==='drive')Object.assign(appearance,{layout:p.layout,gauge:p.gauge,rpmFace:p.rpmFace,technicalFace:p.technicalFace});
  if(surface==='autohome')Object.assign(appearance,{layout:p.layout,clock:p.clock,clockFormat:p.clockFormat,digits:p.digits,seconds:p.seconds,date:p.date,standby:p.standby});
  // Local photo bytes, vehicle identities and live service data are not included.
  return Object.freeze({version:1,surface,appearance:Object.freeze(appearance),tokens:t});
 }
 return Object.freeze({keys,profileKey,previewLegacy,savedProjection,loadProfile,saveProfile,removeProfile,exportProfiles,inspectBackup,previewBackup,restoreBackup,exportAppAppearance,inspectAppAppearance,restoreAppAppearance});
})(C);if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohAppearanceIntegration=api;})(typeof globalThis==='object'?globalThis:this);
