/* Playlists, favourites and play history (specs 19, 20) over the local media the
   app already knows. Stored under its own key so the smart-media preferences in
   3al-tabloh:smart-media:v1 stay untouched; on first run any favourites that key
   already holds are migrated once and the old key is left exactly as it was. */
(function(root){'use strict';
 const KEY='3al-tabloh:media-library:v1',LEGACY_KEY='3al-tabloh:smart-media:v1';
 const LIMITS={playlists:20,tracks:200,favourites:200,history:100};
 const clean=(value,limit=120)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 const validAt=at=>Number.isSafeInteger(at)&&at>0;
 function track(value){
  if(!value||typeof value!=='object')return null;
  const id=clean(value.id,80),name=clean(value.name,120);
  if(!id||!name)return null;
  return {id,name,src:clean(value.src,300)};
 }
 function emptyLibrary(){return {version:1,playlists:[],favourites:[],history:[]}}
 function normalizeLibrary(value){
  const source=value&&typeof value==='object'?value:{};
  const playlists=(Array.isArray(source.playlists)?source.playlists:[]).slice(0,LIMITS.playlists).map(entry=>{
   const id=clean(entry?.id,80),name=clean(entry?.name,60);
   if(!id||!name)return null;
   const tracks=(Array.isArray(entry.tracks)?entry.tracks:[]).slice(0,LIMITS.tracks).map(track).filter(Boolean);
   return {id,name,tracks};
  }).filter(Boolean);
  const favourites=[...new Set((Array.isArray(source.favourites)?source.favourites:[]).map(entry=>clean(entry,80)).filter(Boolean))].slice(0,LIMITS.favourites);
  const history=(Array.isArray(source.history)?source.history:[]).map(entry=>({id:clean(entry?.id,80),name:clean(entry?.name,120),at:validAt(entry?.at)?entry.at:null}))
   .filter(entry=>entry.id&&entry.name&&entry.at).sort((a,b)=>b.at-a.at).slice(0,LIMITS.history);
  return {version:1,playlists,favourites,history};
 }
 function migrate(legacyPrefs,library){
  const current=normalizeLibrary(library);
  if(current.favourites.length)return {library:current,migrated:0};
  const legacy=Array.isArray(legacyPrefs?.favourites)?legacyPrefs.favourites:[];
  const merged=normalizeLibrary({...current,favourites:legacy});
  return {library:merged,migrated:merged.favourites.length};
 }
 function toggleFavourite(library,id){
  const current=normalizeLibrary(library),key=clean(id,80);
  if(!key)return current;
  const favourites=current.favourites.includes(key)?current.favourites.filter(entry=>entry!==key):[...current.favourites,key].slice(0,LIMITS.favourites);
  return {...current,favourites};
 }
 function recordPlay(library,entry){
  const current=normalizeLibrary(library),item=track(entry);
  if(!item)return current;
  const at=validAt(entry?.at)?entry.at:Date.now();
  const history=[{id:item.id,name:item.name,at},...current.history.filter(row=>row.id!==item.id)].slice(0,LIMITS.history);
  return {...current,history};
 }
 function createPlaylist(library,name,id){
  const current=normalizeLibrary(library),label=clean(name,60),key=clean(id,80);
  if(!label||!key)return current;
  if(current.playlists.some(entry=>entry.id===key))return current;
  return {...current,playlists:[...current.playlists,{id:key,name:label,tracks:[]}].slice(0,LIMITS.playlists)};
 }
 function addToPlaylist(library,playlistId,entry){
  const current=normalizeLibrary(library),key=clean(playlistId,80),item=track(entry);
  if(!key||!item)return current;
  const playlists=current.playlists.map(list=>{
   if(list.id!==key)return list;
   if(list.tracks.some(row=>row.id===item.id))return list;
   return {...list,tracks:[...list.tracks,item].slice(0,LIMITS.tracks)};
  });
  return {...current,playlists};
 }
 const api={KEY,LEGACY_KEY,LIMITS,emptyLibrary,normalizeLibrary,migrate,toggleFavourite,recordPlay,createPlaylist,addToPlaylist};
 root.TablohMediaLibrary=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function read(){
  let stored=null,legacy=null;
  try{stored=JSON.parse(root.localStorage?.getItem(KEY)||'null')}catch{stored=null}
  try{legacy=JSON.parse(root.localStorage?.getItem(LEGACY_KEY)||'null')}catch{legacy=null}
  const result=migrate(legacy,stored);
  if(result.migrated)write(result.library);
  return result.library;
 }
 function write(library){
  try{root.localStorage?.setItem(KEY,JSON.stringify(normalizeLibrary(library)))}catch{/* storage blocked */}
 }
 function render(){
  const host=doc.getElementById('media-library');
  if(!host)return;
  const library=read();
  host.replaceChildren();
  const line=node('p','obd-settings-note',say('مفضلة: '+library.favourites.length+' · قوائم: '+library.playlists.length+' · سجل: '+library.history.length,
   library.favourites.length+' favourites · '+library.playlists.length+' playlists · '+library.history.length+' in history'));
  line.id='media-library-state';line.setAttribute('role','status');
  host.append(line);
  const list=node('ul','obd-alert-list');
  const rows=[
   ...library.playlists.map(entry=>({kind:'playlist',text:entry.name+' · '+entry.tracks.length})),
   ...library.history.slice(0,5).map(entry=>({kind:'history',text:entry.name}))
  ];
  if(!rows.length){
   const item=node('li','obd-alert-row');item.dataset.kind='note';
   const head=node('div','obd-alert-head');
   head.append(node('strong','',say('مفيش قوائم ولا سجل لسه. أي ملف تشغّله من الجهاز هيتسجل هنا.','No playlists or history yet. Anything you play from this device is recorded here.')));
   item.append(head);list.append(item);
  }
  for(const row of rows){
   const item=node('li','obd-alert-row');item.dataset.kind='note';
   const head=node('div','obd-alert-head');
   head.append(node('span','obd-alert-chip',row.kind),node('strong','',row.text));
   item.append(head);list.append(item);
  }
  host.append(list);
  const field=node('label','obd-history-field');
  field.append(node('span','',say('اسم قائمة جديدة','New playlist name')));
  const input=node('input');input.type='text';input.id='media-library-new';input.maxLength=60;
  field.append(input);
  const add=node('button','obd-button obd-quiet',say('أنشئ قائمة','Create playlist'));
  add.type='button';add.id='media-library-create';
  add.addEventListener('click',()=>{
   const name=input.value.trim();
   if(!name)return;
   write(createPlaylist(library,name,'pl-'+Date.now()));
   render();
  });
  host.append(field,add);
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('storage',()=>{render()});
})(typeof globalThis!=='undefined'?globalThis:this);
