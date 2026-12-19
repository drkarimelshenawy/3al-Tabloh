/* A bounded shelf for built-in identities; user presets remain in the existing Studio library. */
(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('../design-studio/core.js'):root.TablohDesignStudio;
 const key=surface=>'3al-tabloh:appearance-identities:v1:'+surface;
 // Retain archived identity settings and image references when a built-in slot is replaced.
 const shelfThemes=[...C.featured,...(C.experimental||[]),...(C.autohomeThemes||[]),'horizon-touring','neon-pulse','titanium'];
 const eligible=(surface,theme)=>['drive','autohome'].includes(surface)&&shelfThemes.includes(theme)&&(!(C.autohomeThemes||[]).includes(theme)||surface==='autohome');
 function load(storage,surface,theme){
  if(!eligible(surface,theme))return null;
  try{
   const raw=storage.getItem(key(surface));
   if(!raw||raw.length>65536)return null;
   const row=JSON.parse(raw)?.[theme];
   return row?.surface===surface&&row.theme===theme&&row.version===1?C.normalize(row):null;
  }catch{return null}
 }
 function defaults(surface,theme){
  if(!eligible(surface,theme))throw Error('invalid-identity');
  return C.normalize({...C.defaults,surface,theme,display:'dark-blue',date:true,...C.composition(surface,theme)});
 }
 function save(storage,raw){
  if(!eligible(raw?.surface,raw?.theme))return false;
  const row=C.normalize(raw),next={};
  for(const id of shelfThemes){const previous=load(storage,row.surface,id);if(previous)next[id]=previous}
  next[row.theme]=row;storage.setItem(key(row.surface),JSON.stringify(next));return true;
 }
 const api=Object.freeze({load,save,defaults});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.TablohAppearanceShelves=api;
})(globalThis);
