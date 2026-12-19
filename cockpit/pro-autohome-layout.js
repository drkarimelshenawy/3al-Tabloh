/* Layout-only enhancement: reuses the live AutoHome nodes and their services. */
(function(root){
 'use strict';
 const KEY='3al-tabloh:autohome:pro-layout:v1';
 const specs=Object.freeze({
  original:['الواجهة الحالية','Original interface','نفس الشاشة وإعداداتك الحالية.','Your existing screen and settings.'],
  classic:['أوتوموتيف كلاسيك','Automotive Classic','الساعة والمركبة والوسائط أولًا.','Clock, vehicle and media come first.'],
  smart:['لوحة ذكية','Smart Dashboard','واجهة متوازنة مع اختيارات الكروت الحالية.','A balanced screen for your existing card choices.'],
  apps:['مشغّل التطبيقات','App Launcher','المفضلة في الواجهة ودرج التطبيقات على بُعد ضغطة.','Favorites up front and the app drawer one tap away.'],
  carmate:['شبكة CarMate','CarMate dashboard','شبكة الساعة والطقس والصلاة والمركبة والخريطة والوسائط.','Clock, weather, prayer, vehicle, map, and media.'],
  minimal:['واجهة بسيطة','Minimal Home','ساعة كبيرة ومفضلة ووسائط من غير زحمة.','A large clock, favorites and uncluttered media.']
 });
 // Positions are measured from the paired original previews. The sports slot is
 // mapped to existing app shortcuts, not to a fabricated scoreboard.
 const referenceSlots=['clock','weather','prayer','vehicle','map','media','apps'];
 const referenceLayouts=Object.freeze({
  'cm-app-ice':{wide:['1/1/6/5', '10/5/13/10', '8/10/13/13', '1/5/6/10', '6/1/13/5', '6/5/10/10', '1/10/8/13'],tall:['1/7/4/13', '4/7/8/13', '11/1/13/13', '4/1/8/7', '1/1/4/7', '8/7/11/13', '8/1/11/7']},
  'cm-app-rose':{wide:['1/1/6/5', '1/10/5/13', '5/10/9/13', '1/5/8/10', '8/5/13/10', '6/1/13/5', '9/10/13/13'],tall:['1/7/4/13', '7/7/10/13', '7/1/10/7', '4/7/7/13', '4/1/7/7', '1/1/4/7', '10/1/13/13']},
  'cm-app-ruby':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/4/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-app-silver':{wide:['1/10/6/13', '10/10/13/13', '6/10/10/13', '1/1/9/6', '6/6/13/10', '9/1/13/6', '1/6/6/10'],tall:['8/7/11/13', '11/1/13/13', '8/1/11/7', '1/7/5/13', '5/1/8/7', '1/1/5/7', '5/7/8/13']},
  'cm-app-violet':{wide:['4/1/9/4', '1/1/4/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/9/13/13', '8/4/13/9'],tall:['1/1/3/7', '1/7/3/13', '3/7/7/13', '3/1/7/7', '7/1/10/7', '10/1/13/13', '7/7/10/13']},
  'cm-aurora':{wide:['4/1/10/5', '11/1/13/5', '6/6/13/8', '1/1/3/5', '1/9/7/13', '1/6/5/8', '8/9/13/13'],tall:['1/1/4/6', '5/7/7/13', '8/7/10/13', '1/7/4/13', '8/1/10/6', '5/1/7/6', '11/1/13/13']},
  'cm-blueprint':{wide:['1/6/6/9', '9/6/13/9', '6/6/9/9', '9/1/13/6', '1/1/9/6', '1/9/7/13', '7/9/13/13'],tall:['5/7/8/13', '8/7/11/13', '5/1/8/7', '1/1/5/7', '1/7/5/13', '8/1/11/7', '11/1/13/13']},
  'cm-dark':{wide:['4/1/9/4', '1/1/4/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/9/13/13', '8/4/13/9'],tall:['1/1/3/7', '1/7/3/13', '3/7/7/13', '3/1/7/7', '7/1/10/7', '10/1/13/13', '7/7/10/13']},
  'cm-ember':{wide:['1/1/4/6', '10/1/13/6', '1/10/5/13', '4/1/10/6', '1/6/8/10', '8/6/13/10', '5/10/13/13'],tall:['1/7/5/13', '5/7/8/13', '8/1/11/7', '1/1/5/7', '5/1/8/7', '8/7/11/13', '11/1/13/13']},
  'cm-forest':{wide:['1/5/5/9', '9/1/13/5', '5/5/9/9', '1/9/9/13', '1/1/9/5', '9/5/13/9', '9/9/13/13'],tall:['4/7/7/13', '1/1/4/7', '4/1/7/7', '7/1/11/7', '1/7/4/13', '7/7/11/13', '11/1/13/13']},
  'cm-lagoon':{wide:['1/10/5/13', '8/1/13/5', '9/10/13/13', '1/1/8/5', '1/5/8/10', '5/10/9/13', '8/5/13/10'],tall:['8/7/11/13', '1/1/5/7', '11/1/13/13', '1/7/5/13', '5/7/8/13', '8/1/11/7', '5/1/8/7']},
  'cm-light':{wide:['1/1/5/4', '9/1/13/4', '5/1/9/4', '9/4/13/9', '1/4/9/9', '6/9/13/13', '1/9/6/13'],tall:['1/7/3/13', '3/7/7/13', '1/1/3/7', '7/7/11/13', '3/1/7/7', '11/1/13/13', '7/1/11/7']},
  'cm-mint':{wide:['10/6/13/10', '1/1/5/6', '8/10/13/13', '5/6/10/10', '5/1/13/6', '1/6/5/10', '1/10/8/13'],tall:['1/1/3/7', '1/7/3/13', '11/1/13/13', '7/7/11/13', '3/7/7/13', '3/1/7/7', '7/1/11/7']},
  'cm-ocean':{wide:['1/10/5/13', '5/10/9/13', '9/10/13/13', '1/6/8/10', '1/1/8/6', '8/1/13/6', '8/6/13/10'],tall:['8/7/11/13', '8/1/11/7', '11/1/13/13', '4/7/8/13', '1/7/4/13', '1/1/4/7', '4/1/8/7']},
  'cm-pearl':{wide:['1/1/5/5', '5/1/9/5', '9/1/13/5', '1/9/8/13', '1/5/8/9', '8/9/13/13', '8/5/13/9'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '7/1/11/7', '3/1/7/7', '11/1/13/13', '7/7/11/13']},
  'cm-pitlane':{wide:['1/10/7/13', '10/1/13/5', '7/10/13/13', '4/1/10/5', '5/5/13/10', '1/1/4/5', '1/5/5/10'],tall:['8/1/11/7', '8/7/11/13', '11/1/13/13', '1/1/5/7', '5/1/8/7', '1/7/5/13', '5/7/8/13']},
  'cm-signal':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/8/9', '1/9/8/13', '8/4/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-summit':{wide:['1/1/5/5', '5/1/9/5', '9/1/13/5', '1/5/8/9', '1/9/8/13', '8/5/13/9', '8/9/13/13'],tall:['1/7/3/13', '1/1/3/7', '3/7/7/13', '3/1/7/7', '7/1/11/7', '7/7/11/13', '11/1/13/13']},
  'cm-violet':{wide:['1/1/6/5', '1/10/5/13', '5/10/9/13', '1/5/8/10', '8/5/13/10', '6/1/13/5', '9/10/13/13'],tall:['1/7/4/13', '7/7/10/13', '7/1/10/7', '4/7/7/13', '4/1/7/7', '1/1/4/7', '10/1/13/13']},
  'cm-app-carmate':{wide:['1/1/5/4', '5/1/9/4', '9/1/13/4', '1/4/9/9', '1/9/9/13', '9/4/13/9', '9/9/13/13'],tall:['1/7/4/13', '1/1/4/7', '4/7/8/13', '4/1/8/7', '8/1/11/7', '8/7/11/13', '11/1/13/13']},
  'cm-alpine':{
   wide:['1/1/6/5','10/5/13/10','8/10/13/13','1/5/6/10','6/1/13/5','6/5/10/10','1/10/8/13'],
   tall:['1/7/4/13','4/7/8/13','11/1/13/13','4/1/8/7','1/1/4/7','8/7/11/13','8/1/11/7']},
  'cm-amber':{
   wide:['1/6/5/9','5/6/8/9','1/9/5/13','1/1/5/6','5/1/13/6','8/6/13/9','5/9/13/13'],
   tall:['5/7/8/13','5/1/8/7','8/1/11/7','1/7/5/13','1/1/5/7','8/7/11/13','11/1/13/13']},
  'cm-app-amber':{
   wide:['1/6/5/9','5/6/8/9','1/9/5/13','1/1/5/6','5/1/13/6','8/6/13/9','5/9/13/13'],
   tall:['5/7/8/13','5/1/8/7','8/1/11/7','1/7/5/13','1/1/5/7','8/7/11/13','11/1/13/13']},
  'cm-app-cockpit':{
   wide:['1/1/5/4','5/1/9/4','9/1/13/4','1/4/8/9','1/9/8/13','8/4/13/9','8/9/13/13'],
   tall:['1/7/3/13','1/1/3/7','3/7/7/13','3/1/7/7','7/1/11/7','7/7/11/13','11/1/13/13']},
  'cm-app-copper':{
   wide:['1/1/4/6','10/1/13/6','1/10/5/13','4/1/10/6','1/6/8/10','8/6/13/10','5/10/13/13'],
   tall:['1/7/5/13','5/7/8/13','8/1/11/7','1/1/5/7','5/1/8/7','8/7/11/13','11/1/13/13']},
  'cm-app-emerald':{
   wide:['1/10/5/13','5/10/9/13','9/10/13/13','1/6/8/10','1/1/8/6','8/1/13/6','8/6/13/10'],
   tall:['8/7/11/13','8/1/11/7','11/1/13/13','4/7/8/13','1/7/4/13','1/1/4/7','4/1/8/7']},
  'cm-app-lime':{
   wide:['1/10/7/13','10/1/13/5','7/10/13/13','4/1/10/5','5/5/13/10','1/1/4/5','1/5/5/10'],
   tall:['8/1/11/7','8/7/11/13','11/1/13/13','1/1/5/7','5/1/8/7','1/7/5/13','5/7/8/13']},
  'cm-mono':{
   wide:['1/10/6/13','10/10/13/13','6/10/10/13','1/1/9/6','6/6/13/10','9/1/13/6','1/6/6/10'],
   tall:['8/7/11/13','11/1/13/13','8/1/11/7','1/7/5/13','5/1/8/7','1/1/5/7','5/7/8/13']},
  'cm-stone':{
   wide:['4/1/9/4','9/1/13/4','1/1/4/4','9/4/13/9','1/4/9/9','1/9/7/13','7/9/13/13'],
   tall:['1/1/3/7','3/7/6/13','1/7/3/13','6/7/11/13','3/1/6/7','6/1/11/7','11/1/13/13']},
  'cm-terracotta':{
   wide:['9/1/13/4','5/1/9/4','1/1/5/4','1/9/9/13','1/4/8/9','8/4/13/9','9/9/13/13'],
   tall:['3/7/7/13','1/1/3/7','1/7/3/13','7/1/11/7','3/1/7/7','7/7/11/13','11/1/13/13']},
  'cm-app-ivory':{
   wide:['1/1/5/4','9/1/13/4','5/1/9/4','9/4/13/9','1/4/9/9','6/9/13/13','1/9/6/13'],
   tall:['1/7/3/13','3/7/6/13','1/1/3/7','6/7/11/13','3/1/6/7','11/1/13/13','6/1/11/7']},
  'cm-sunrise':{
   wide:['1/1/5/4','5/1/9/4','9/1/13/4','9/4/13/9','1/4/9/9','1/9/8/13','8/9/13/13'],
   tall:['1/7/3/13','1/1/3/7','3/7/7/13','7/7/11/13','3/1/6/7','6/1/11/7','11/1/13/13']}
 });
 const wingMeters=new Set(['cm-app-rose','cm-app-silver','cm-app-violet','cm-dark','cm-mono','cm-pearl','cm-violet']);
 const barMeters=new Set(['cm-amber','cm-app-amber','cm-app-cockpit','cm-app-lime','cm-app-ruby','cm-mint','cm-pitlane','cm-signal']);
 // Reuse tested seven-widget grids, without adding new archive references.
 const definitions=typeof module==='object'&&module.exports?require('./theme-board-definition.js'):root.TablohThemeDefinitions;
 const definedGrid=(id,meter)=>{const surface=definitions?.themes?.[id]?.surfaces?.autohome;
  if(!surface)return null;
  const {portrait:tall,landscape:wide}=surface.presets;
  function resolve(preset){
   const cells=preset.cells||preset,hidden=preset.hidden||[];
   const area=id=>cells[surface.cards.findIndex(c=>c.id===id)];
   return {grid:cells.length===referenceSlots.length?cells:referenceSlots.map(area),hidden:hidden.filter(id=>referenceSlots.includes(id)),
    extras:Object.fromEntries(surface.cards.filter(c=>!referenceSlots.includes(c.id)&&!hidden.includes(c.id)).map(c=>[c.id,area(c.id)]))};
  }
  const w=resolve(wide),p=resolve(tall);
  return {meter,wide:w.grid,tall:p.grid,hidden:{wide:w.hidden,tall:p.hidden},extras:{wide:w.extras,tall:p.extras}};
 };
 const startingHidden=(theme,mode)=>originalGrids[theme]?.hidden?.[mode]||[];
 const extraSlots=definitions?.additional?.autohome||[];
 const boardSlots=referenceSlots.concat(extraSlots);
 const nativeWidgetSlots=extraSlots.filter(id=>id.startsWith('app-widget-'));
 const defaultCell=id=>nativeWidgetSlots.includes(id)?'2/2/6/8':id==='drive-mode'?'2/2/4/4':'2/2/5/5';
 function cleanWidgets(raw,hidden=[]){
  return Object.fromEntries(nativeWidgetSlots.flatMap(id=>{
   const data=root.TablohAndroidWidgets?.widgetData(raw?.[id]);
   return data&&!hidden.includes(id)?[[id,data]]:[];
  }));
 }
 function migrateTemplate(raw){
  if(!Array.isArray(raw?.spaces)||!Array.isArray(raw.cells)||!Array.isArray(raw.hidden))return raw;
  if(raw.cells.length===boardSlots.length)return raw;
  const beforeShortcut=boardSlots.filter(id=>id!=='drive-mode');
  const oldSlots=beforeShortcut.filter(id=>!['radio','maquette'].includes(id));
  const withoutNative=list=>list.filter(id=>!nativeWidgetSlots.includes(id));
  const previous=[beforeShortcut,withoutNative(beforeShortcut),oldSlots,withoutNative(oldSlots),withoutNative(boardSlots)].find(slots=>slots.length===raw.cells.length);
  return previous?definitions.migrateFrame(raw,previous,boardSlots,defaultCell):raw;
 }
 function safeExtras(raw){return Object.fromEntries(extraSlots.flatMap(id=>typeof raw?.[id]==='string'&&/^\d{1,2}(\/\d{1,2}){3}$/.test(raw[id])?[[id,raw[id]]]:[]));}
 const originalGrids=Object.freeze({
  ...(definitions?.themes?.masar?{masar:{...definedGrid('masar','bar'),
   wide:['2/2/5/5','6/1/10/6','2/2/5/5','2/2/5/5','1/6/13/13','10/1/13/6','2/2/5/5'],
   tall:['2/2/5/5','8/1/11/7','2/2/5/5','2/2/5/5','1/1/8/13','11/1/13/13','2/2/5/5'],
   hidden:{wide:['clock','prayer','vehicle','apps'],tall:['clock','prayer','vehicle','apps']}
  }}:{}),
  ...(definitions?.themes?.circuit?{circuit:{...definedGrid('circuit','bar'),
   // Keep the optional legacy grid tool valid. The shared editor uses the full
   // authored frame (including the hidden map and the two extra cards) below.
   wide:['2/2/5/5','3/1/10/4','1/1/3/4','4/4/10/9','7/9/13/13','10/4/13/9','2/2/5/5'],
   tall:['2/2/5/5','5/1/7/7','1/1/3/4','3/1/5/13','9/1/13/13','7/1/9/13','2/2/5/5'],
   hidden:{wide:['clock','prayer','apps'],tall:['clock','prayer','apps']}
  }}:{ }),
  ...(definitions?.themes?.sirocco?{sirocco:definedGrid('sirocco','bar')}:{}),
  // 12×12. Each row lists clock, weather, prayer, vehicle, map, media and shortcuts.
  'titanium-metal':definedGrid('titanium-metal','arc')||{meter:'arc',
   wide:['1/9/6/13','6/9/9/13','9/6/13/8','1/1/9/9','9/1/13/6','9/8/13/11','9/11/13/13'],
   tall:['1/1/3/13','3/9/7/13','11/1/13/5','3/1/7/9','7/1/11/13','11/5/13/9','11/9/13/13']},
  'silver-light':definedGrid('silver-light','arc')||{meter:'arc',
   wide:['1/8/6/11','1/11/6/13','11/1/13/4','1/1/11/8','9/8/13/13','6/8/9/13','11/4/13/8'],
   tall:['5/1/7/8','5/8/7/13','11/1/13/5','1/1/5/13','7/1/11/13','11/5/13/9','11/9/13/13']},
  obsidian:definedGrid('obsidian','arc')||{meter:'arc',
   wide:['1/1/6/4','1/4/6/6','11/6/13/9','1/6/11/13','9/1/13/6','6/1/9/6','11/9/13/13'],
   tall:['1/1/3/8','1/8/3/13','11/1/13/5','3/1/7/13','7/1/11/13','11/5/13/9','11/9/13/13']},
  titanium:{meter:'arc',
   wide:['1/1/7/5','7/1/10/5','10/1/13/5','1/5/8/9','1/9/8/13','8/5/13/9','8/9/13/13'],
   tall:['1/1/3/13','3/1/5/7','3/7/5/13','9/1/13/7','5/1/9/13','9/7/11/13','11/7/13/13']},
  'neon-pulse':{meter:'bar',
   wide:['1/9/5/13','5/9/9/13','9/9/13/13','1/5/8/9','1/1/8/5','8/1/13/5','8/5/13/9'],
   tall:['1/1/3/7','7/1/9/7','7/7/9/13','1/7/3/13','3/1/7/13','9/1/13/7','9/7/13/13']},
  crystal:definedGrid('crystal','arc')||{meter:'arc',
   wide:['1/5/7/9','7/5/10/9','10/5/13/9','1/9/7/13','1/1/8/5','8/1/13/5','7/9/13/13'],
   tall:['1/1/3/7','1/7/3/13','11/1/13/7','7/1/11/7','3/1/7/13','7/7/11/13','11/7/13/13']},
  'egyptian-gt':definedGrid('egyptian-gt','wing')||{meter:'wing',
   wide:['1/1/6/5','1/9/5/13','5/9/9/13','1/5/7/9','7/5/13/9','6/1/13/5','9/9/13/13'],
   tall:['1/1/4/7','4/1/6/7','4/7/6/13','1/7/4/13','6/1/10/13','10/1/13/7','10/7/13/13']},
  'horizon-touring':{meter:'bar',
   wide:['1/9/4/13','4/9/7/13','7/9/10/13','10/9/13/13','1/1/9/9','9/1/13/6','9/6/13/9'],
   tall:['6/1/8/7','6/7/8/13','8/7/10/13','8/1/12/7','1/1/6/13','10/7/12/13','12/1/13/13']}
 });
 const gridModes=['wide','tall'];
 function cardColors(raw){
  return Object.fromEntries(boardSlots.flatMap(id=>typeof raw?.[id]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[id])?[[id,raw[id].toLowerCase()]]:[]));
 }
 function boardShapes(raw){
  return Object.fromEntries(boardSlots.flatMap(id=>definitions?.cards?.[id]?.variants.includes(raw?.[id])?[[id,raw[id]]]:[]));
 }
 function hiddenSlots(value){
  return Array.isArray(value)?referenceSlots.filter(id=>id!=='map'&&value.includes(id)):[];
 }
 function validGrid(grid,mode,hidden=[],slots=referenceSlots,template=false){
  if(!gridModes.includes(mode)||!Array.isArray(grid)||grid.length!==slots.length)return false;
  const cells=new Set(),ignored=new Set(hidden.filter(id=>(template||id!=='map')&&slots.includes(id)));
  for(const [i,area] of grid.entries()){
   if(typeof area!=='string'||!/^\d+\/\d+\/\d+\/\d+$/.test(area))return false;
   const [r,c,b,e]=area.split('/').map(Number);
   if(r<1||c<1||b>13||e>13||b-r<1||e-c<1)return false;
   if(ignored.has(slots[i]))continue;
   if(i===4&&(template?(b-r<3||e-c<3):mode==='tall'?(c!==1||e!==13||b-r<4):(b-r<4||e-c<4)))return false;
   for(let y=r;y<b;y++)for(let x=c;x<e;x++){const cell=y*13+x;if(cells.has(cell))return false;cells.add(cell)}
  }return true;
 }
 function identityGrid(theme,mode,value,hidden=[]){
  if(!Object.hasOwn(originalGrids,theme)||!gridModes.includes(mode))return null;
  return [...(validGrid(value,mode,hidden)?value:originalGrids[theme][mode])];
 }
 function swapGrid(grid,mode,a,b,hidden=[]){
  const i=referenceSlots.indexOf(a),j=referenceSlots.indexOf(b);
  if(!validGrid(grid,mode,hidden)||i<0||j<0||i===4||j===4)return null;
  const next=[...grid];[next[i],next[j]]=[next[j],next[i]];return validGrid(next,mode,hidden)?next:null;
 }
 function resizeGrid(grid,mode,slot,area,hidden=[]){
  const i=referenceSlots.indexOf(slot);if(i<0||!validGrid(grid,mode,hidden))return null;
  const next=[...grid];next[i]=area;return validGrid(next,mode,hidden)?next:null;
 }
 function dragGrid(grid,mode,slot,dx,dy,hidden=[],move=false){
  const i=referenceSlots.indexOf(slot);
  if(i<0||!validGrid(grid,mode,hidden)||!Number.isInteger(dx)||!Number.isInteger(dy))return null;
  const [r,c,b,e]=grid[i].split('/').map(Number);
  return resizeGrid(grid,mode,slot,[r+(move?dy:0),c+(move?dx:0),b+dy,e+dx].join('/'),hidden);
 }
 function referenceMeter(theme){
  if(!Object.hasOwn(referenceLayouts,theme))return null;
  return wingMeters.has(theme)?'wing':barMeters.has(theme)?'bar':'arc';
 }
 const cardIds=['clock','vehicle','media'];
 const normalize=id=>Object.hasOwn(specs,id)?id:'original';
 function normalizeCards(value){
  const known=new Set(cardIds);
  const order=[...new Set((Array.isArray(value?.order)?value.order:[]).filter(id=>known.has(id)).concat(cardIds))];
  const sizes=Object.fromEntries(cardIds.map(id=>[id,value?.sizes?.[id]==='compact'?'compact':'standard']));
  return {order,sizes};
 }
 const canEdit=({unsafe=false,active=false,speed=null}={})=>!unsafe&&!(Number.isFinite(speed)&&speed>=1)&&(!active||(Number.isFinite(speed)&&speed>=0&&speed<1));
 if(typeof module!=='undefined'&&module.exports){module.exports={KEY,specs,normalize,canEdit,normalizeCards,referenceLayouts,referenceMeter,originalGrids,validGrid,identityGrid,swapGrid,resizeGrid,dragGrid,hiddenSlots,cardColors,migrateTemplate};return}
 const doc=root.document;
 function init(){
  const body=doc.body,stage=doc.querySelector('#cockpit > .auto-stage');
  if(!stage||body.dataset.runtime!=='autohome'||stage.dataset.proHomeReady)return;
  const settings=doc.querySelector('#driveLauncherPanel .config-inside');
  if(!settings||!stage.querySelector('.precision-home-clock'))return;
  stage.dataset.proHomeReady='true';
  const t=(ar,en)=>doc.documentElement.lang.startsWith('ar')?ar:en;
  const make=(tag,cls,label)=>{const el=doc.createElement(tag);el.className=cls;if(label)el.textContent=label;return el};
  const btn=(label,cls='')=>{const b=make('button',cls,label);b.type='button';return b};

  const clockKey='3al-tabloh:autohome:clock-display:v1',clockHost=stage.querySelector('.precision-home-clock');
  const time=clockHost.querySelector('#time'),date=clockHost.querySelector('#today');
  const clockModes=['original','digital','large','analog','compact'];
  let clockPrefs={mode:'original',format:'original',date:true};
  try{
   const p=JSON.parse(root.localStorage.getItem(clockKey)||'null');
   if(p)clockPrefs={mode:clockModes.includes(p.mode)?p.mode:'original',format:['12','24'].includes(p.format)?p.format:'original',date:p.date!==false};
  }catch{}
  const themeClockKey=clockKey+':themes';
  let themeClocks={};
  try{
   const raw=root.localStorage.getItem(themeClockKey);
   const saved=raw&&raw.length<=16384?JSON.parse(raw):null;
   if(saved&&typeof saved==='object'&&!Array.isArray(saved))themeClocks=saved;
  }catch{}
  const clockOverride=theme=>{
   const v=Object.hasOwn(themeClocks,theme)?themeClocks[theme]:null;
   return {mode:clockModes.includes(v?.mode)?v.mode:'original',format:['12','24'].includes(v?.format)?v.format:'original',date:typeof v?.date==='boolean'?v.date:null};
  };
  const dial=make('span','pro-home-analog');
  dial.setAttribute('aria-hidden','true');dial.hidden=true;
  for(let i=0;i<12;i++){const tick=make('i','pro-home-tick');tick.style.setProperty('--pro-angle',i*30+'deg');dial.append(tick)}
  const hour=make('span','pro-home-hand is-hour'),minute=make('span','pro-home-hand is-minute');
  const second=make('span','pro-home-hand is-second');second.hidden=true;dial.append(hour,minute,second);clockHost.append(dial);
  const timeModes=new Map(['12','24'].map(format=>[format,new Intl.DateTimeFormat(doc.documentElement.lang,{hour:'2-digit',minute:'2-digit',hour12:format==='12'})]));
  const proFormatters=new Map();
  const secondaryClock=make('small','pro-home-secondary-clock');secondaryClock.hidden=true;secondaryClock.dir='auto';clockHost.append(secondaryClock);
  function proTime(p,now,utc=false){
   const locale=p.digits==='arabic'?'ar-EG-u-nu-arab':doc.documentElement.lang+'-u-nu-latn';
   const key=[locale,p.clockFormat,p.seconds,utc].join(':');
   if(!proFormatters.has(key))proFormatters.set(key,new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',...(p.seconds?{second:'2-digit'}:{}),hour12:p.clockFormat==='12',...(utc?{timeZone:'UTC'}:{})}));
   return proFormatters.get(key).format(now);
  }
  let secondsTimer=0;
  function paintTime({epoch=Date.now(),originalText}={}){
   const now=new Date(epoch),p=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const override=p?clockOverride(p.theme):null;
   const themeMode=p&&(['analog','luxury','retro'].includes(p.clock)?'analog':p.clock==='large'?'large':p.clock==='minimal'?'compact':'digital');
   const clockPrefsEffective=p?{mode:override.mode==='original'?themeMode:override.mode,format:override.format==='original'?p.clockFormat:override.format,date:override.date??p.date}:clockPrefs;
   const formatted=p&&{...p,clockFormat:clockPrefsEffective.format};
   if(clockPrefsEffective.mode==='original')delete clockHost.dataset.proClock;else clockHost.dataset.proClock=clockPrefsEffective.mode;
   const dualReference=body.dataset.proHomeLayout==='carmate'&&(!['obsidian','silver-light','titanium-metal'].includes(p?.theme)||p.clock==='dual'&&override.mode==='original');
   dial.hidden=!dualReference&&clockPrefsEffective.mode!=='analog';
   time.classList.toggle('pro-home-clock-sr',!dualReference&&!dial.hidden);
   date.hidden=!clockPrefsEffective.date;
   if(formatted)time.textContent=proTime(formatted,now);
   else if(clockPrefsEffective.format!=='original')time.textContent=timeModes.get(clockPrefsEffective.format).format(now);
   else if(originalText)time.textContent=originalText;
   secondaryClock.hidden=p?.clock!=='dual'||override?.mode!=='original';
   if(!secondaryClock.hidden)secondaryClock.textContent='UTC '+proTime(formatted,now,true);
   else secondaryClock.textContent='';
   clockHost.toggleAttribute('data-pro-clock-seconds',p?.seconds===true);
   second.hidden=dial.hidden||!p?.seconds;
   if(!dial.hidden){hour.style.setProperty('--pro-angle',(now.getHours()%12*30+now.getMinutes()/2)+'deg');minute.style.setProperty('--pro-angle',(now.getMinutes()*6+(p?.seconds?now.getSeconds()/10:0))+'deg');if(!second.hidden)second.style.setProperty('--pro-angle',now.getSeconds()*6+'deg')}
   root.clearTimeout(secondsTimer);secondsTimer=0;
   if(p?.seconds&&!doc.hidden&&clockHost.getClientRects().length)secondsTimer=root.setTimeout(()=>paintTime(),1000-Date.now()%1000+15);
  }
  let lastTick={epoch:Date.now(),originalText:time.textContent};
  root.addEventListener('tabloh-cockpit-clock',e=>{lastTick=e.detail;paintTime(lastTick)});
  paintTime();
  doc.addEventListener('visibilitychange',()=>{root.clearTimeout(secondsTimer);secondsTimer=0;if(!doc.hidden)paintTime()});
  root.addEventListener('pagehide',()=>root.clearTimeout(secondsTimer));
  const miniKey='3al-tabloh:autohome:pro-mini-map:v1';
  let mini=false;try{mini=root.localStorage.getItem(miniKey)==='yes'}catch{}
  const arrangementKey=KEY+':cards';
  let savedCards={};try{const p=JSON.parse(root.localStorage.getItem(arrangementKey)||'null');if(p&&typeof p==='object')savedCards=p}catch{}
  const gridKey=KEY+':identity-grids:v1';let savedGrids={},gridDraft=null,boardDraft=null;
  try{const raw=root.localStorage.getItem(gridKey);const data=raw&&raw.length<32000?JSON.parse(raw):null;
   for(const id of Object.keys(originalGrids)){
    if(data?.[id]?.hidden)(savedGrids[id]??={}).hidden=Object.fromEntries(gridModes.map(mode=>[mode,hiddenSlots(data[id].hidden[mode])]));
    for(const mode of gridModes)if(validGrid(data?.[id]?.[mode],mode,savedGrids[id]?.hidden?.[mode]))(savedGrids[id]??={})[mode]=data[id][mode];
    if(data?.[id]?.tones)(savedGrids[id]??={}).tones=Object.fromEntries(gridModes.map(mode=>[mode,cardColors(data[id].tones[mode])]));
    if(data?.[id]?.variants)(savedGrids[id]??={}).variants=Object.fromEntries(gridModes.map(mode=>[mode,boardShapes(data[id].variants[mode])]));
    if(data?.[id]?.extras)(savedGrids[id]??={}).extras=Object.fromEntries(gridModes.map(mode=>[mode,safeExtras(data[id].extras[mode])]));
    if(data?.[id]?.widgets)(savedGrids[id]??={}).widgets=Object.fromEntries(gridModes.map(mode=>[mode,cleanWidgets(data[id].widgets[mode])]));
    if(data?.[id]?.templates)(savedGrids[id]??={}).templates=Object.fromEntries(gridModes.flatMap(mode=>{const v=migrateTemplate(data[id].templates[mode]);return Array.isArray(v?.spaces)&&validBoardFrame(v,mode)?[[mode,v]]:[]}));
   }
  }catch{}
  let cardDraft=null,frame=0;
  let saved='original',draft=null,navActive=false,tripActive=false,kmh=null,at=0;
  try{saved=normalize(root.localStorage.getItem(KEY));}catch{}
  function safe(){return canEdit({unsafe:doc.hidden||body.dataset.drivingSafety==='active',active:navActive||tripActive,speed:Date.now()-at<=5000?kmh:null})}
  const entry=btn(t('تصميم الشاشة الرئيسية','Home layout'),'pro-home-entry');
  settings.prepend(entry);
  function installVehicleStudio(){
   const open=btn(t('عرض المركبة','Vehicle preview'),'pro-home-entry');
   open.dataset.vehicleStudio='';settings.append(open);
   const view=make('dialog','vehicle-studio'),top=make('div',''),title=make('strong','');
   const close=btn('×'),tag=make('span','','');
   close.setAttribute('aria-label',t('إغلاق','Close'));
   view.setAttribute('aria-label',open.textContent);
   const canvas=make('canvas',''),metrics=make('div',''),controls=make('div',''),hint=make('div','');
   const color=make('input',''),lite=make('input',''),label=make('label','');
   color.type='color';color.setAttribute('aria-label',t('لون السيارة','Paint'));
   lite.type='checkbox';lite.checked=root.navigator.deviceMemory<=4||root.navigator.hardwareConcurrency<=4||root.matchMedia('(prefers-reduced-motion: reduce)').matches;
   label.append(lite,t(' خفيف',' Lite'));
   const minus=btn('−'),plus=btn('+'),reset=btn('1×'),original=btn(t('الأصل','Original'));
   controls.append(minus,reset,plus,color,original,label);top.append(title,close);
   const asset=btn(t('تنزيل سيدان توضيحية · 1.9 MB','Get illustrative sedan · 1.9 MB'),'pro-home-entry');
   asset.dataset.sedan='';asset.style.cssText='display:block;margin:5px auto;min-height:44px;max-width:100%;font-size:13px';
   view.append(top,tag,canvas,metrics,controls,hint,asset);body.append(view);
   view.style.cssText='margin:auto;width:min(94vw,940px);max-height:96dvh;overflow:auto;padding:clamp(10px,2vmin,24px);box-sizing:border-box;border:1px solid #94accc55;border-radius:24px;background:var(--p7-bg,#101927);color:var(--p7-text,#eff7ff);text-align:center;box-shadow:0 24px 90px #0008';
   for(const row of [top,metrics,controls])row.style.cssText='display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px';
   top.style.justifyContent='space-between';
   for(const el of [close,minus,reset,plus,color,original,label])el.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;border:1px solid #8da3bf66;border-radius:14px;background:#869fc51c;color:inherit;font:inherit;padding:4px 10px;box-sizing:border-box';
   color.style.width='54px';lite.style.width='18px';
   canvas.style.cssText='display:block;width:100%;height:clamp(130px,min(43dvh,53vw),450px);background:radial-gradient(ellipse at 50% 72%,color-mix(in srgb,var(--p7-accent,#61d5ed) 26%,transparent),transparent 68%);touch-action:none';
   metrics.style.marginBlock='0 8px';hint.style.cssText='font-size:13px;margin-top:6px;opacity:.82';
   tag.style.cssText='color:var(--p7-accent,#6bdfea);font-size:15px';
   const card=stage.querySelector('.auto-vehicle');
   const owner=()=>card?.querySelector('[data-auto-action=vehicle]')?.dataset.vehicleId||'';
   let id='',session=null,warning=0,angle=.86,zoom=1,spin=0,drag=null,raf=0,last=0,timer=0,dirty=true;
   const key=()=>KEY+':studio:'+encodeURIComponent(id);
   let engine=null,epoch=0,busy=false,photo=null;
   const library=root.TablohModels;
   let picture=null,studioVehicle=null;
   let painted=false;
   original.onclick=()=>{if(parked()){painted=false;if(studioVehicle)library?.setPaint(studioVehicle,null);dirty=true;sync()}};
   async function loadAsset(request){
    const token=++epoch;
    busy=true;asset.disabled=true;
    const current=()=>token===epoch&&view.open&&id===owner();
    try{
     const v=id?await library.active():null;
     if(!current()||id&&v?.id!==id)return;
     studioVehicle=v;
     if(v)title.textContent=[v.make,v.model,v.year].filter(Boolean).join(' ')||t('المركبة النشطة','Active vehicle');
     const m=request?library.models[0]:null;
     const style=v?.garajShape;
     if(v?.photoData&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(v.photoData)&&!photo){
      const image=new Image();image.src=v.photoData;await image.decode();if(!current())return;photo=image
     }
     const personal=photo?.src?.startsWith('data:');
     const art=personal||!v?null:await library.picture(v,style,{exactOnly:true}).catch(()=>null);
     if(!current())return;
     picture=art;if(!request&&picture){const saved=library.paintColor(v);painted=!!saved;if(saved)color.value=saved}dirty=true;
     if(!m||!parked())return;
     const data=await library.bytes(m,true);
     if(!current())return;
     const module=await import('./vehicle-three.mjs');
     if(!current())return;
     const next=await module.create(data,m.id==='mint-sedan-v1');
     if(!current()){next.dispose();return}
     engine?.dispose();engine=next;lite.checked=false;dirty=true;
     asset.textContent=t('استخدام العرض الخفيف','Use light preview')
    }catch{
     if(current()){engine?.dispose();engine=null;dirty=true;asset.textContent=t('تعذّر العرض · إعادة المحاولة','Preview failed · retry')}
    }finally{if(current()){busy=false;sync()}}
   }
   asset.onclick=()=>{if(!parked()||busy)return;if(engine){lite.checked=!lite.checked;dirty=true;sync()}else void loadAsset(true)};
   function parked(){return safe()&&kmh===0&&Date.now()-at<=5000}
   function invalidate(){dirty=true}
   function cancel(){session=null;warning=0;drag=null;dirty=true;metrics.replaceChildren()}
   function sync(){
    if(!view.open)return;
    if(doc.hidden||owner()!==id||body.dataset.drivingSafety==='active'){view.close();return}
    const idle=parked();
    asset.disabled=!library||!idle||busy;
    const demo=engine&&!lite.checked;
    const available=demo||picture||photo?.naturalWidth;
    label.style.display=engine?'inline-flex':'none';
    asset.textContent=demo?t('العودة للصورة','Back to image'):t('تجربة Mint المنفصلة · 1.9 MB','Separate Mint demo · 1.9 MB');
    tag.textContent=demo?t('سيدان توضيحية · Mint','Illustrative sedan · Mint'):picture?(picture.item.my?'MyCar Pro · ':'CarMate · ')+(picture.item.names?.[0]||t('نوع الهيكل','Body style')):photo?.naturalWidth?t('صورة الجراج','Garage photo'):busy?t('جارٍ التحميل','Loading'):t('لا توجد صورة مطابقة','No matching image');
    for(const el of [minus,plus,reset,color,lite,original])el.disabled=!idle;
    for(const el of [minus,plus,reset])el.hidden=!available;
    original.style.display=!demo&&picture?.tintable?'inline-flex':'none';
    color.disabled=!idle||!demo&&!picture?.tintable;
    color.style.display=demo||picture?.tintable?'inline-flex':'none';
    canvas.style.display=available?'block':'none';
    if(!idle){drag=null;if(zoom!==1||angle!==.86){zoom=1;angle=.86;dirty=true}}
    hint.textContent=idle&&!demo?'':idle?t('اسحب للدوران · استخدم + و− للتكبير والتصغير','Drag to orbit · use + and − to zoom'):t('التحكم متاح بعد تأكيد التوقف','Controls require a verified stop');
    const now=Date.now(),lines=[];
    if(id&&session?.connected===true&&session.vehicleId===id&&Array.isArray(session.rows)){
     for(const [pid,name,unit,min,max] of [['2F',t('وقود','Fuel'),'%',0,100],['05',t('تبريد','Coolant'),'°C',-40,215],['42',t('جهد ECU','ECU'),'V',0,65.535]]){
      const r=session.rows.find(r=>r?.pid===pid),v=r?.reading?.value;
      if(Number.isFinite(v)&&v>=min&&v<=max&&r.reading.unit===unit&&Number.isFinite(r.timestamp)&&now>=r.timestamp&&now-r.timestamp<=5000)lines.push(name+' '+v.toFixed(unit==='V'?1:0)+' '+unit)
     }
    }
    if(warning&&warning<=now){warning=0;dirty=true}
    if(warning)lines.push(t('لمبة الأعطال','Check engine'));
    if(lines.join('|')!==metrics.dataset.lines){
     metrics.dataset.lines=lines.join('|');metrics.replaceChildren();
     for(const text of lines){const item=make('span','',text);item.style.cssText='padding:5px 12px;border-radius:16px;background:#8199bb26';metrics.append(item)}
    }
    if(!raf)raf=root.requestAnimationFrame(render)
   }
   function render(time){
    raf=0;if(!view.open||doc.hidden)return;
    const moving=engine&&!lite.checked&&kmh>0&&Date.now()-at<=5000;
    if(engine&&moving&&time-last<32){raf=root.requestAnimationFrame(render);return}
    if(moving&&last){spin=(spin-Math.min(80,time-last)*kmh/3600/.355)%(Math.PI*2);dirty=true}
    last=time;
    if(dirty){
     const scale=lite.checked?1:Math.min(root.devicePixelRatio||1,2);
     const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
     if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
     const ctx=canvas.getContext('2d');
     if(engine&&!lite.checked){
      const style=root.getComputedStyle(body);
      engine.draw(ctx,w,h,angle,zoom,color.value,spin,body.dataset.p7Mode==='light',style.getPropertyValue('--p7-accent').trim());
      if(warning){ctx.fillStyle='#ffbe47';ctx.font='bold 24px sans-serif';ctx.fillText('!',w*.5,h*.18)}
     }else if(picture){
      const img=picture.draw(painted?color.value:null),k=Math.min(w/img.width,h/img.height)*zoom;
      ctx.clearRect(0,0,w,h);ctx.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k)
     }else if(photo?.naturalWidth){
      const k=Math.min(w/photo.naturalWidth,h/photo.naturalHeight)*zoom;
      ctx.clearRect(0,0,w,h);ctx.drawImage(photo,(w-photo.naturalWidth*k)/2,(h-photo.naturalHeight*k)/2,photo.naturalWidth*k,photo.naturalHeight*k)
     }else ctx.clearRect(0,0,w,h);
     dirty=false
    }
    if(moving)raf=root.requestAnimationFrame(render)
   }
   open.onclick=()=>{
    if(!safe()||view.open)return;
    id=owner();if(id&&!card.hasAttribute('data-pro-generic-vehicle'))return;
    angle=.86;zoom=1;
    title.textContent=id?card.querySelector('b')?.textContent:t('معاينة السيارة','Vehicle preview');
    let saved='';try{saved=root.localStorage.getItem(key())}catch{}
    color.value=/^#[a-f0-9]{6}$/i.test(saved)?saved:'#298ac4';
    busy=false;
    painted=false;picture=null;
    photo=null;studioVehicle=null;
    asset.textContent=t('تنزيل سيدان توضيحية · 1.9 MB','Get illustrative sedan · 1.9 MB');
    view.showModal();if(library&&id)void loadAsset(false);sync();timer=root.setInterval(sync,250)
   };
   close.onclick=()=>view.close();
   view.onclose=()=>{epoch++;busy=false;engine?.dispose();engine=null;picture=null;photo=null;studioVehicle=null;root.clearInterval(timer);root.cancelAnimationFrame(raf);raf=0;drag=null;dirty=true;delete metrics.dataset.lines};
   canvas.onpointerdown=e=>{if(engine&&!lite.checked&&parked()){drag=[e.pointerId,e.clientX,angle];canvas.setPointerCapture(e.pointerId)}};
   canvas.onpointermove=e=>{if(parked()&&drag?.[0]===e.pointerId){angle=drag[2]+(e.clientX-drag[1])*6.283/canvas.clientWidth;dirty=true;sync()}};
   canvas.onlostpointercapture=()=>{drag=null};
   for(const [b,d] of [[plus,.1],[minus,-.1],[reset,0]])b.onclick=()=>{if(parked()){zoom=d?Math.max(.65,Math.min(1.6,zoom+d)):1;if(!d)angle=.86;dirty=true;sync()}};
   color.oninput=()=>{if(parked()){painted=true;try{root.localStorage.setItem(key(),color.value)}catch{}dirty=true;sync()}};
   color.onchange=()=>{if(parked()&&studioVehicle&&picture&&!engine)library?.setPaint(studioVehicle,color.value)};
   lite.onchange=()=>{dirty=true;sync()};
   root.addEventListener('resize',invalidate);
   root.addEventListener('tabloh-obd-readings',e=>{
    session=owner()&&e.detail?.vehicleId===owner()&&e.detail.connected===true?e.detail:null;
    if(!session){warning=0;dirty=true}sync()
   });
   root.addEventListener('tabloh-obd-capabilities',e=>{
    const p=e.detail;
    warning=p?.connected===true&&p.vehicleId===owner()&&owner()&&p.mil===true?Date.now()+5000:0;
    dirty=true;sync()
   });
   root.addEventListener('tabloh-active-vehicle',()=>{cancel();kmh=null;at=0;if(view.open)view.close()});
   doc.addEventListener('visibilitychange',sync);
   root.addEventListener('tabloh-speed-reading',()=>root.queueMicrotask(sync));
   const refresh=()=>{open.disabled=!!owner()&&!card.hasAttribute('data-pro-generic-vehicle');sync()};
   if(card){new root.MutationObserver(refresh).observe(card,{subtree:true,attributes:true,attributeFilter:['data-vehicle-id','data-pro-generic-vehicle']});refresh()}
  }
  installVehicleStudio();

  const touchLock=btn(t('قفل اللمس داخل AutoHome','Lock AutoHome touch'),'pro-home-entry');
  touchLock.dataset.touchLock='true';
  const lockDialog=make('dialog','pro-home-touch-lock');
  const lockHeading=make('h2','',t('اللمس متوقف داخل AutoHome','AutoHome touch is locked'));
  lockHeading.id='proHomeTouchLockHeading';lockDialog.setAttribute('aria-labelledby',lockHeading.id);
  const lockNote=make('p','',t('ده قفل للّمس هنا بس. شاشة الجهاز مش مقفولة.','This blocks touches here only. Your Android device is not locked.'));
  const unlock=btn(t('فتح اللمس','Unlock touch'));
  unlock.autofocus=true;lockDialog.append(lockHeading,lockNote,unlock);doc.body.append(lockDialog);
  settings.prepend(touchLock);
  touchLock.onclick=()=>{if(safe()&&!navActive&&!tripActive&&!lockDialog.open)lockDialog.showModal()};
  unlock.onclick=()=>lockDialog.close();

  const panel=make('dialog','pro-home-dialog precision-action-dialog');
  const heading=make('h2','',t('تصميم الشاشة الرئيسية','Home layout'));heading.id='proHomeHeading';panel.setAttribute('aria-labelledby',heading.id);

  const clockSettings=make('fieldset','pro-home-clock-settings');
  clockSettings.append(make('legend','',t('الساعة والتاريخ','Clock and date')));
  const clockControls=[];
  function clockOption(caption,choices,key){
   const label=make('label','',caption),select=make('select','');select.setAttribute('aria-label',caption);
   for(const [id,ar,en] of choices){const option=make('option','',t(ar,en));option.value=id;select.append(option)}
   label.append(select);clockSettings.append(label);
   const follow=key==='date'?make('option','',t('حسب الثيم','Use theme setting')):select.querySelector('[value=original]');
   if(key==='date'){follow.value='null';select.prepend(follow)}
   const fallbackText=follow.textContent;
   function sync(p){
    follow.hidden=!p&&key==='date';
    follow.textContent=p?t('حسب الثيم','Use theme setting'):fallbackText;
    select.value=String((p?clockOverride(p.theme):clockPrefs)[key]);
   }
   clockControls.push(sync);
   select.onchange=()=>{
    const p=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
    if(!safe()){sync(p);return}
    const value=key==='date'?(p&&select.value==='null'?null:select.value==='true'):select.value;
    try{
     if(p){
      const next={...themeClocks,[p.theme]:{...clockOverride(p.theme),[key]:value}};
      root.localStorage.setItem(themeClockKey,JSON.stringify(next));themeClocks=next;
     }else{
      const next={...clockPrefs,[key]:value};
      root.localStorage.setItem(clockKey,JSON.stringify(next));clockPrefs=next;
     }
    }catch{sync(p);return}
    paintTime(lastTick);
   };
  }
  clockOption(t('شكل الساعة','Clock face'),[['original','الحالية','Original'],['digital','رقمية','Digital'],['large','رقمية كبيرة','Large digital'],['analog','عقارب','Analog'],['compact','مصغرة','Compact']],'mode');
  clockOption(t('نظام الوقت','Time format'),[['original','إعدادك الحالي','Current setting'],['12','١٢ ساعة','12-hour'],['24','٢٤ ساعة','24-hour']],'format');
  clockOption(t('التاريخ','Date'),[['true','إظهار','Show'],['false','إخفاء','Hide']],'date');
  const miniLabel=make('label','pro-home-mini-opt',t('إظهار كارت الخريطة في اللوحة الذكية وشبكة CarMate','Show map in Smart and CarMate dashboards'));
  const miniToggle=make('input','','');miniToggle.type='checkbox';miniToggle.checked=mini;miniToggle.setAttribute('aria-label',miniLabel.textContent);miniLabel.prepend(miniToggle);
  miniToggle.onchange=()=>{
   if(!safe()){miniToggle.checked=mini;return}
   try{root.localStorage.setItem(miniKey,miniToggle.checked?'yes':'no')}catch{miniToggle.checked=mini;return}
   mini=miniToggle.checked;apply(draft||activeLayout());
  };
  const row=make('header','cockpit-dialog-heading');row.append(heading);
  const close=btn(t('إغلاق','Close'),'precision-action-close');row.append(close);panel.append(row);close.onclick=()=>panel.close();
  const options=make('div','pro-home-options');panel.append(options,clockSettings,miniLabel);doc.body.append(panel);
  const toolbar=make('aside','pro-home-preview-bar');toolbar.setAttribute('aria-label',t('معاينة التصميم','Layout preview'));toolbar.hidden=true;
  const badge=make('strong','','');badge.setAttribute('role','status');
  const save=btn(t('اعتماد','Apply'));const cancel=btn(t('رجوع','Cancel'));
  const customize=btn(t('ترتيب الكروت','Arrange cards'));customize.hidden=true;
  toolbar.append(badge,save,cancel,customize);body.append(toolbar);
  const cardDialog=make('dialog','pro-home-dialog precision-action-dialog');
  const cardHeading=make('h2','','');cardHeading.id='proHomeCardsTitle';cardHeading.textContent=t('ترتيب الكروت','Arrange cards');cardDialog.setAttribute('aria-labelledby',cardHeading.id);
  const cardBack=btn(t('عرض المعاينة','View preview'));
  const defaults=btn(t('استعادة ترتيب النمط','Reset card order'));
  const cardBox=make('div','pro-home-card-editor');cardDialog.append(cardHeading,cardBox,defaults,cardBack);body.append(cardDialog);
  const cards={clock:clockHost,vehicle:stage.querySelector('.auto-vehicle'),media:stage.querySelector('.auto-media')};
  // This face only displays the existing verified speed event; it never starts GPS or OBD.
  const vehicleSpeed=make('section','pro-home-reference-speed');
  vehicleSpeed.hidden=true;vehicleSpeed.setAttribute('aria-label',t('السرعة ومصدرها','Speed and source'));
  const referenceValue=make('strong','','—'),referenceUnit=make('small','',t('كم/س','km/h')),referenceSource=make('small','',t('مفيش قراءة حديثة','No recent reading'));
  vehicleSpeed.append(referenceValue,referenceUnit,referenceSource);cards.vehicle?.prepend(vehicleSpeed);
  const speedCard=make('article','auto-surface auto-board-extra auto-board-speed');
  const speedValue=make('strong','','—'),speedSource=make('small','',t('مفيش قراءة حديثة','No recent reading'));
  speedCard.append(make('b','',t('عداد السرعة','Speedometer')),speedValue,make('small','',t('كم/س','km/h')),speedSource);
  const referenceNumber=new Intl.NumberFormat(doc.documentElement.lang||'ar');
  let speedExpiry=0,currentSpeed=null,speedFace=null;
  const circuitSpeedAliases={
   ring:'light-arc',analog:'pro-classic',motorcycle:'pit-lane',dual:'apex-gt',hud:'blue-hud',
   'luxury-analog':'road-sport','retro-analog':'pro-sport',classic:'pro-classic',hybrid:'apex-gt',
   'legacy-digital':'digital','sport-bar':'linear'
  };
  function renderCircuitSpeed(){
   const appearance=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const gauge=['circuit','masar'].includes(appearance?.theme)||speedCard.dataset.themeBoardShape==='masar'?appearance?.gauge||'theme':'theme';
   root.TablohMasarWidget?.speed(speedCard,speedCard.dataset.themeBoardShape==='masar'&&gauge==='theme');
   if((speedCard.dataset.circuitGauge||'theme')===gauge)return;
   speedFace?.destroy();speedFace=null;
   delete speedCard.dataset.circuitGauge;
   if(gauge==='theme')return;
   const id=Object.hasOwn(circuitSpeedAliases,gauge)?circuitSpeedAliases[gauge]:gauge;
   if(id==='linear'){
    const bar=make('span','circuit-speed-linear');bar.setAttribute('aria-hidden','true');speedCard.append(bar);
    speedFace={setSpeed(kmh){bar.style.setProperty('--circuit-speed-progress',Math.min(kmh??0,200)/2+'%')},destroy(){bar.remove()}};
   }else if(!['digital','minimal','pro-digital','pro-minimal'].includes(id)){
    speedFace=root.TablohApprovedSpeedometers?.mountLive(id,speedCard);
    if(!speedFace)return;
   }
   speedCard.dataset.circuitGauge=gauge;
   speedFace?.setSpeed(currentSpeed);
  }
  function paintReferenceSpeed(reading=null){
   root.clearTimeout(speedExpiry);speedExpiry=0;
   const live=body.dataset.proHomeLayout==='carmate'&&!doc.hidden&&reading&&
    ['gps','obd'].includes(reading.source)&&Number.isFinite(reading.kmh)&&reading.kmh>=0&&reading.kmh<=360;
   const appearance=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const numeral=appearance?.theme==='circuit'&&doc.documentElement.lang.startsWith('ar')?
    new Intl.NumberFormat('ar-EG',{numberingSystem:appearance.digits==='arabic'?'arab':'latn'}):referenceNumber;
   referenceValue.textContent=live?numeral.format(Math.round(reading.kmh)):'—';
   referenceSource.textContent=live?reading.source.toUpperCase():t('مفيش قراءة حديثة','No recent reading');
   speedValue.textContent=referenceValue.textContent;speedSource.textContent=referenceSource.textContent;
   currentSpeed=live?reading.kmh:null;speedFace?.setSpeed(currentSpeed);
   root.TablohMasarWidget?.updateSpeed(speedCard,currentSpeed,live?reading.source:null);
   if(live)speedExpiry=root.setTimeout(paintReferenceSpeed,2600);
  }
  root.addEventListener('tabloh-speed',e=>paintReferenceSpeed(e.detail));
  root.addEventListener('tabloh-active-vehicle',()=>paintReferenceSpeed());
  root.addEventListener('pagehide',()=>paintReferenceSpeed());
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)paintReferenceSpeed()});
  const cardNames={clock:t('الساعة','Clock'),vehicle:t('المركبة','Vehicle'),media:t('الوسائط','Media')};
  const customizable=id=>['smart','classic'].includes(id);
  function putCards(id){
   const tuning=customizable(id)?normalizeCards(draft===id&&cardDraft?cardDraft:savedCards[id]):null;
   for(const el of Object.values(cards)){el.style.removeProperty('--p4-target-area');delete el.dataset.proHomeCardSize}
   if(tuning){
    const areas=cardIds.map(key=>root.getComputedStyle(cards[key]).getPropertyValue('--p4-area').trim());
    const reordered=tuning.order.some((key,index)=>key!==cardIds[index]);
    tuning.order.forEach((key,index)=>{const el=cards[key];if(reordered&&areas[index])el.style.setProperty('--p4-target-area',areas[index]);el.dataset.proHomeCardSize=tuning.sizes[key]});
   }
  }
  function redrawCards(){
   if(!cardDraft)return;
   cardBox.replaceChildren();
   for(const [index,key] of cardDraft.order.entries()){
    const row=make('div','pro-home-card-row');
    row.append(make('strong','',cardNames[key]));
    for(const [direction,name] of [[-1,t('تقديم','Move earlier')],[1,t('تأخير','Move later')]]){
     const option=btn(name);option.disabled=!Number.isInteger(index+direction)||index+direction<0||index+direction>=cardDraft.order.length;
     option.setAttribute('aria-label',name+': '+cardNames[key]);option.dataset.move=key+':'+direction;
     option.onclick=()=>{
      if(!safe()||!cardDraft)return;
      const target=index+direction;[cardDraft.order[index],cardDraft.order[target]]=[cardDraft.order[target],cardDraft.order[index]];
      putCards(draft);redrawCards();(cardBox.querySelector('[data-move="'+key+':'+direction+'"]:not(:disabled)')||cardBox.querySelector('[data-move="'+key+':'+(-direction)+'"]:not(:disabled)'))?.focus();
     };row.append(option);
    }
    const size=make('select','','');size.setAttribute('aria-label',t('حجم ','Size: ')+cardNames[key]);
    for(const [id,title] of [['standard',t('قياسي','Standard')],['compact',t('صغير','Compact')]]){const option=make('option','',title);option.value=id;size.append(option)}
    size.value=cardDraft.sizes[key];size.onchange=()=>{if(safe()&&cardDraft){cardDraft.sizes[key]=size.value;putCards(draft)}};row.append(size);cardBox.append(row);
   }
  }
  customize.onclick=()=>{if(safe()&&customizable(draft)&&cardDraft){redrawCards();cardDialog.showModal()}};
  cardBack.onclick=()=>cardDialog.close();
  defaults.onclick=()=>{if(safe()&&customizable(draft)){cardDraft=normalizeCards();putCards(draft);redrawCards()}};

  const launch=btn(t('كل التطبيقات','All apps'),'pro-home-open-apps');launch.hidden=true;
  launch.onclick=()=>doc.querySelector('.precision-sidebar [data-auto-action="apps"]')?.click();
  const launcherIntro=make('section','pro-home-launcher-intro auto-surface');launcherIntro.hidden=true;
  launcherIntro.append(make('strong','',t('التطبيقات','Apps')),make('p','',t('افتح تطبيقات جهازك أو ثبّت مفضلاتك للوصول السريع.','Open installed apps, or pin your favorites for quicker access.')));stage.append(launcherIntro);
  stage.append(launch);
  const mapButton=btn('','pro-home-open-map');mapButton.hidden=true;
  const mapLabel=t('عرض الخريطة','Open map');
  const mapTitle=make('span','pro-home-map-title',t('الخريطة','Map'));
  const mapArt=make('span','pro-home-map-art');mapArt.setAttribute('aria-hidden','true');
  const mapStatus=make('span','pro-home-map-status',t('معاينة الخريطة متوقفة','Map preview is off'));
  mapButton.setAttribute('aria-label',mapLabel);
  const mapCta=make('span','pro-home-map-cta',mapLabel);
  const mapIcon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  mapIcon.setAttribute('viewBox','0 0 24 24');mapIcon.setAttribute('aria-hidden','true');
  const mapOutline=doc.createElementNS(mapIcon.namespaceURI,'path');
  mapOutline.setAttribute('d','M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16');
  mapIcon.append(mapOutline);mapCta.prepend(mapIcon);
  mapButton.append(mapTitle,mapArt,mapStatus,mapCta);
  mapButton.onclick=()=>{
   doc.dispatchEvent(new CustomEvent('tabloh-open-navigation-map',{detail:{trigger:mapButton}}));
   // Opening the card never grants access. Let the existing decline handler
   // close its consent-only view and restore focus to this exact trigger.
   const consent=doc.querySelector('#navigationPanel[open].tabloh-map-consent-only .tabloh-search-consent:not([hidden])');
   const decline=consent?.querySelector(':scope > button:last-of-type');
   if(!decline)return;
   consent.onkeydown=event=>{
    if(event.key!=='Escape'||!consent.closest('#navigationPanel[open].tabloh-map-consent-only'))return;
    event.preventDefault();event.stopPropagation();decline.click();
   };
   decline.focus({preventScroll:true});
  };
  stage.append(mapButton);
  const referenceCards=new Map();
  for(const [name,label] of [['weather',t('الطقس','Weather')],['prayer',t('الصلاة','Prayer times')]]){
   const card=make('article','pro-home-reference-card auto-surface');card.dataset.referenceCard=name;
   card.setAttribute('aria-label',label);card.hidden=true;stage.append(card);
   referenceCards.set(name,{card,mounted:false,cleanup:null});
  }
  function referenceWidgets(id){
   for(const [kind,x] of referenceCards){
    const duplicate=!!stage.querySelector('.autohome-card-replacement[data-card="'+kind+'"]');
    x.card.hidden=id!=='carmate'||duplicate;
    if(x.card.hidden){
     if(x.mounted){x.cleanup?.();x.card.replaceChildren();x.mounted=false;x.cleanup=null}
     continue;
    }
    if(x.mounted)continue;
    const factory=root.TablohAutoHomeCards?.[kind];if(typeof factory!=='function')continue;
    try{x.cleanup=factory(x.card,kind==='weather'?{passive:true}:{locationOnly:true});x.mounted=true}
    catch{x.card.replaceChildren(make('small','',t('غير متاح حاليًا','Currently unavailable')))}
   }
  }
  doc.addEventListener('tabloh-autohome-card-layout-changed',()=>referenceWidgets(body.dataset.proHomeLayout));
  const status=make('p','pro-home-feedback');status.setAttribute('role','status');settings.prepend(status);
  const activeIdentity=()=>root.TablohAppearanceRuntime?.current('autohome')?.appearance.theme;
  const gridEntry=btn(t('ترتيب بطاقات الثيم','Theme card layout'),'pro-home-entry');gridEntry.dataset.homeGridEditor='';settings.append(gridEntry);
  const gridDialog=make('dialog','home-grid-editor');gridDialog.setAttribute('aria-label',gridEntry.textContent);body.append(gridDialog);
  const gridTitle=make('h2','',gridEntry.textContent),gridModesRow=make('div','home-grid-actions'),gridBoard=make('div','home-grid-board');
  const gridTools=make('div','home-grid-actions'),gridStatus=make('p','home-grid-status');gridStatus.setAttribute('role','status');
  const quickSizes=make('div','home-grid-actions'),gridFields=make('div','home-grid-fields'),gridFooter=make('div','home-grid-actions');
  const resizeHelp=make('p','card-resize-help',t('اسحب ↔ لنقل الكارت أو ↘ لتغيير حجمه. بالكيبورد: Alt للنقل وShift للحجم مع الأسهم.','Drag ↔ to move a card or ↘ to resize. Keyboard: Alt + arrows to move, Shift + arrows to resize.'));
  const gridNames={clock:t('الساعة','Clock'),weather:t('الطقس','Weather'),prayer:t('الصلاة','Prayer'),vehicle:t('المركبة','Vehicle'),map:t('الخريطة','Map'),media:t('الوسائط','Media'),apps:t('التطبيقات','Apps')};
  let gridMode='tall',chosen='clock';
  const modeButtons=gridModes.map(mode=>{const b=btn(mode==='wide'?t('أفقي','Landscape'):t('رأسي','Portrait'));b.onclick=()=>{if(safe()&&gridDraft){gridMode=mode;renderGrid()}};gridModesRow.append(b);return b});
  const cardPicker=make('select','');cardPicker.setAttribute('aria-label',t('البطاقة المراد تعديلها','Card to edit'));
  for(const id of referenceSlots){const option=make('option','',gridNames[id]);option.value=id;cardPicker.append(option)}
  const pickerLabel=make('label','home-grid-picker',t('البطاقة','Card'));pickerLabel.append(cardPicker);
  cardPicker.onchange=()=>{if(safe()&&gridDraft&&referenceSlots.includes(cardPicker.value)){chosen=cardPicker.value;renderGrid()}};
  const swap=make('select','');swap.setAttribute('aria-label',t('تبديل مع بطاقة','Swap with card'));
  const swapButton=btn(t('تبديل','Swap')),resizeButton=btn(t('تطبيق الأبعاد','Apply dimensions'));
  const visibilityButton=btn('');visibilityButton.dataset.homeGridVisibility='';
  visibilityButton.onclick=()=>{
   if(!gridDraft||!safe()||chosen==='map')return;
   const current=gridDraft.hidden[gridMode];
   const next=current.includes(chosen)?current.filter(id=>id!==chosen):hiddenSlots([...current,chosen]);
   if(!validGrid(gridDraft[gridMode],gridMode,next)){
    gridStatus.textContent=t('مكان الكارت مش فاضي. حرّك الكارت التاني أو اخفيه قبل الإظهار.','This spot is occupied. Move or hide the other card before showing this one.');
    return;
   }
   gridDraft.hidden[gridMode]=next;renderGrid();
  };
  gridTools.append(swap,swapButton,resizeButton,visibilityButton);
  const fields=[t('الصف','Row'),t('العمود','Column'),t('الارتفاع','Height'),t('العرض','Width')].map(name=>{const label=make('label','',name),input=make('input','');input.type='number';input.min='1';input.max='12';input.step='1';label.append(input);gridFields.append(label);return input});
  const tone=make('input','home-grid-color');tone.type='color';tone.dataset.homeGridColor='';
  const toneLabel=make('label','home-grid-picker',t('لون البطاقة','Card color'));toneLabel.append(tone);
  const toneReset=btn(t('لون الثيم','Use theme color'));toneReset.dataset.homeGridColorReset='';
  tone.onchange=()=>{if(safe()&&gridDraft){gridDraft.tones[gridMode][chosen]=tone.value;renderGrid()}};
  toneReset.onclick=()=>{if(safe()&&gridDraft){delete gridDraft.tones[gridMode][chosen];renderGrid()}};
  gridTools.append(toneLabel,toneReset);
  const revert=btn(t('استعادة الافتراضي','Reset this orientation')),discard=btn(t('إلغاء','Cancel')),confirm=btn(t('حفظ','Save'));
  gridFooter.append(revert,discard,confirm);gridDialog.append(gridTitle,gridModesRow,resizeHelp,gridBoard,pickerLabel,quickSizes,gridFields,gridTools,gridStatus,gridFooter);
  gridFooter.classList.add('card-editor-sticky');
  confirm.textContent=t('حفظ كل التعديلات','Save all changes');
  for(const [axis,dir,title] of [[0,-1,t('عرض أقل','Narrower')],[0,1,t('عرض أكبر','Wider')],[1,-1,t('ارتفاع أقل','Shorter')],[1,1,t('ارتفاع أكبر','Taller')]]){
   const b=btn(title);b.dataset.gridSizeAxis=String(axis);b.dataset.gridSizeStep=String(dir);
   b.onclick=()=>changeGrid(gridDraft&&dragGrid(gridDraft[gridMode],gridMode,chosen,axis===0?dir:0,axis===1?dir:0,gridDraft.hidden[gridMode]));
   quickSizes.append(b);
  }
  function renderGrid(){
   if(!gridDraft)return;const g=gridDraft[gridMode];gridBoard.dataset.orientation=gridMode;gridBoard.replaceChildren();
   modeButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(gridModes[i]===gridMode)));
   referenceSlots.forEach((id,i)=>{
    if(gridDraft.hidden[gridMode].includes(id))return;
    const b=btn(gridNames[id]);b.dataset.gridSlot=id;b.style.gridArea=g[i];
    b.setAttribute('aria-keyshortcuts','Shift+ArrowRight Shift+ArrowLeft Shift+ArrowDown Shift+ArrowUp Alt+ArrowRight Alt+ArrowLeft Alt+ArrowDown Alt+ArrowUp');
    setCardTone(b,gridDraft.tones[gridMode][id]);
    b.setAttribute('aria-pressed',String(id===chosen));
    b.onclick=()=>{if(safe()&&gridDraft){chosen=id;renderGrid()}};
    wireGridKeys(b,id);
    addGridGrip(b,id,i,false);
    addGridGrip(b,id,i,true);
    gridBoard.append(b);
   });
   cardPicker.value=chosen;tone.value=gridDraft.tones[gridMode][chosen]||'#8094a8';toneReset.disabled=!gridDraft.tones[gridMode][chosen];
   const [r,c,b,e]=g[referenceSlots.indexOf(chosen)].split('/').map(Number);[r,c,b-r,e-c].forEach((v,i)=>fields[i].value=v);
   swap.replaceChildren();for(const id of referenceSlots.filter(id=>id!==chosen&&id!=='map')){const option=make('option','',gridNames[id]);option.value=id;swap.append(option)}
   swap.disabled=swapButton.disabled=chosen==='map';
   visibilityButton.disabled=chosen==='map';
   visibilityButton.textContent=gridDraft.hidden[gridMode].includes(chosen)?t('إظهار الكارت','Show card'):t('إخفاء الكارت','Hide card');
   gridStatus.textContent='';paintReferenceGrid(activeLayout());
  }
  function addGridGrip(tile,id,index,move){
   const grip=make('span',move?'home-card-move-grip':'card-resize-grip',move?'↔':'↘');
   if(move)grip.dataset.homeCardMove=id;else grip.dataset.homeCardResize=id;grip.setAttribute('aria-hidden','true');
   tile.append(grip);
   const refocus=()=>gridBoard.querySelector('[data-grid-slot="'+id+'"]')?.focus({preventScroll:true});
   let session=null;
   grip.onpointerdown=e=>{
    if(e.button!==0||!safe()||!gridDraft)return;
    e.preventDefault();e.stopPropagation();
    grip.setPointerCapture(e.pointerId);chosen=id;
    const rect=gridBoard.getBoundingClientRect();
    session={token:e.pointerId,draft:gridDraft,mode:gridMode,grid:gridDraft[gridMode],x:e.clientX,y:e.clientY,
      pitchX:Math.max(1,(rect.width-8)/12),pitchY:Math.max(1,(rect.height-8)/12)};
    grip.setAttribute('data-dragging','');tile.setAttribute('aria-pressed','true');
   };
   grip.onpointermove=e=>{
    const p=session;if(!p||e.pointerId!==p.token||p.draft!==gridDraft||p.mode!==gridMode||!safe())return;
    const hit=move?doc.elementFromPoint(e.clientX,e.clientY)?.closest('[data-grid-slot]'):null;
     const target=hit?.parentElement===gridBoard?hit.dataset.gridSlot:null;
     gridBoard.querySelector('[data-card-drop-target]')?.removeAttribute('data-card-drop-target');
     p.swap=target&&target!==id?swapGrid(p.grid,p.mode,id,target,gridDraft.hidden[p.mode]):null;
     if(p.swap){hit.setAttribute('data-card-drop-target','');gridDraft[p.mode]=p.grid;tile.style.gridArea=p.grid[index];grip.removeAttribute('data-blocked');gridStatus.textContent=t('سيب الكارت هنا عشان تبدّل المكان.','Release to swap places.');return;}
     const next=dragGrid(p.grid,p.mode,id,Math.round((e.clientX-p.x)/p.pitchX),Math.round((e.clientY-p.y)/p.pitchY),gridDraft.hidden[p.mode],move);
    if(!next){grip.setAttribute('data-blocked','');gridStatus.textContent=t('المقاس ده بيتداخل مع كارت تاني أو بيصغّر الخريطة زيادة.','That size overlaps another card or makes the map too small.');return}
    grip.removeAttribute('data-blocked');gridStatus.textContent='';
    gridDraft[p.mode]=next;tile.style.gridArea=next[index];
    const [r,c,b,end]=next[index].split('/').map(Number);
    [r,c,b-r,end-c].forEach((v,i)=>fields[i].value=v);paintReferenceGrid(activeLayout());
   };
   function end(e,revert){
    const p=session;if(!p||e.pointerId!==p.token)return;session=null;
    if(!safe()||p.draft!==gridDraft||p.mode!==gridMode)return;
    if(revert)gridDraft[p.mode]=p.grid;else if(p.swap)gridDraft[p.mode]=p.swap;
    const blocked=grip.hasAttribute('data-blocked');renderGrid();
    if(blocked&&!revert)gridStatus.textContent=t('اتحفظ آخر مقاس ما فيهوش تداخل في المعاينة.','The last size without overlap is kept in the preview.');
    refocus();
   }
   grip.onpointerup=e=>end(e,false);grip.onpointercancel=e=>end(e,true);grip.onlostpointercapture=e=>end(e,true);
   grip.onclick=e=>{e.preventDefault();e.stopPropagation()};
  }
  function wireGridKeys(tile,id){
   tile.onkeydown=e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!(e.shiftKey||e.altKey)||!step||!safe()||!gridDraft)return;
    e.preventDefault();chosen=id;changeGrid(dragGrid(gridDraft[gridMode],gridMode,id,...step,gridDraft.hidden[gridMode],e.altKey));gridBoard.querySelector('[data-grid-slot="'+id+'"]')?.focus({preventScroll:true});
   };
  }
  function changeGrid(next){if(!safe()||!gridDraft)return;if(!next){gridStatus.textContent=t('المساحة غير متاحة أو الخريطة أصغر من الحد المسموح.','Space overlaps or the map is too small.');return}gridDraft[gridMode]=next;renderGrid()}
  swapButton.onclick=()=>{if(gridDraft)changeGrid(swapGrid(gridDraft[gridMode],gridMode,chosen,swap.value,gridDraft.hidden[gridMode]))};
  resizeButton.onclick=()=>{if(!gridDraft)return;const [r,c,h,w]=fields.map(x=>Number(x.value));changeGrid(resizeGrid(gridDraft[gridMode],gridMode,chosen,[r,c,r+h,c+w].join('/'),gridDraft.hidden[gridMode]))};
  revert.onclick=()=>{if(safe()&&gridDraft){gridDraft.tones[gridMode]={};gridDraft.hidden[gridMode]=[...startingHidden(gridDraft.theme,gridMode)];changeGrid(identityGrid(gridDraft.theme,gridMode))}};
  function closeGrid(){gridDraft=null;if(gridDialog.open)gridDialog.close();paintReferenceGrid(activeLayout());}
  discard.onclick=closeGrid;gridDialog.addEventListener('cancel',e=>{e.preventDefault();closeGrid()});
  confirm.onclick=()=>{if(!safe()||!gridDraft||gridDraft.theme!==activeIdentity())return;const {theme,wide,tall,tones,hidden}=gridDraft,next={...savedGrids,[theme]:{wide,tall,tones,hidden,variants:savedGrids[theme]?.variants,extras:savedGrids[theme]?.extras,templates:savedGrids[theme]?.templates,widgets:savedGrids[theme]?.widgets}};try{root.localStorage.setItem(gridKey,JSON.stringify(next));savedGrids=next;closeGrid();status.textContent=t('اتحفظ ترتيب الرأسي والأفقي.','Portrait and landscape layouts saved.')}catch{gridStatus.textContent=t('تعذّر الحفظ','Could not save')}};
  gridDialog.addEventListener('close',()=>{if(gridDraft)closeGrid()});
  gridEntry.onclick=()=>{const theme=activeIdentity();if(!safe()||activeLayout()!=='carmate'||theme==='masar'||!Object.hasOwn(originalGrids,theme))return;gridMode=root.matchMedia('(orientation: landscape)').matches?'wide':'tall';chosen='clock';gridDraft={theme,hidden:Object.fromEntries(gridModes.map(mode=>[mode,hiddenSlots(savedGrids[theme]?.hidden?.[mode]??startingHidden(theme,mode))])),tones:Object.fromEntries(gridModes.map(mode=>[mode,cardColors(savedGrids[theme]?.tones?.[mode])])),...Object.fromEntries(gridModes.map(mode=>[mode,identityGrid(theme,mode,savedGrids[theme]?.[mode],savedGrids[theme]?.hidden?.[mode])]))};renderGrid();gridDialog.showModal()};
  function setCardTone(node,color){
   node.toggleAttribute('data-custom-card-tone',!!color);
   if(color)node.style.setProperty('--custom-card-tone',color);else node.style.removeProperty('--custom-card-tone');
  }
  const cardSelectors={
   clock:'.precision-home-clock',weather:'[data-reference-card=weather]',prayer:'[data-reference-card=prayer]',
   vehicle:'.auto-vehicle',map:'.auto-nav,.pro-home-open-map',media:'.auto-media',apps:'.ah-reference-shortcuts,#autoFavorites'
  };
  function orientationNow(){return root.matchMedia('(orientation: landscape)').matches?'wide':'tall'}
  function boardReady(scope){
   return safe()&&!gridDialog.open&&!!definitions?.themes?.[scope?.theme]?.surfaces?.autohome&&activeIdentity()===scope.theme&&
    activeLayout()==='carmate'&&orientationNow()===scope.mode;
  }
  function authoredHomeFrame(theme,mode){
   const surface=definitions.themes[theme].surfaces.autohome;
   const preset=surface.presets[mode==='wide'?'landscape':'portrait'];
   const ids=surface.cards.map(c=>c.id);
   const variants=Object.fromEntries(surface.cards.filter(c=>c.variant!=='theme').map(c=>[c.id,c.variant]));
   return {cells:boardSlots.map(id=>preset.cells[ids.indexOf(id)]||defaultCell(id)),
    hidden:[...preset.hidden,...boardSlots.filter(id=>!ids.includes(id))],tones:{},variants,spaces:[]};
  }
  function boardRecord(theme){
   const stored=savedGrids[theme];
   const hidden=Object.fromEntries(gridModes.map(mode=>[mode,hiddenSlots(stored?.hidden?.[mode]??startingHidden(theme,mode))]));
   const tones=Object.fromEntries(gridModes.map(mode=>[mode,cardColors(stored?.tones?.[mode])]));
   const variants=Object.fromEntries(gridModes.map(mode=>[mode,boardShapes(stored?.variants?.[mode])]));
   const record={theme,hidden,tones,variants,extras:{},templates:{...stored?.templates},widgets:{...stored?.widgets},...Object.fromEntries(gridModes.map(mode=>[mode,identityGrid(theme,mode,stored?.[mode],hidden[mode])]))};
   for(const mode of gridModes){
    // The reference exposes maps from the dock; users can still add a map card.
    if(['circuit','masar'].includes(theme)&&!stored?.[mode]&&!record.templates[mode])record.templates[mode]=authoredHomeFrame(theme,mode);
    record.extras[mode]=safeExtras(stored?.extras?.[mode]??originalGrids[theme]?.extras?.[mode]);
    if(!validBoardFrame(fullFrame(record,mode),mode))record.extras[mode]={};
   }
   return record;
  }
  function fullFrame(info,mode){
   if(info.templates?.[mode])return info.templates[mode];
   const extras=info.extras?.[mode]||{};
   return {cells:info[mode].concat(extraSlots.map(id=>extras[id]||defaultCell(id))),
    hidden:info.hidden[mode].concat(extraSlots.filter(id=>!extras[id])),tones:info.tones[mode],variants:info.variants[mode],widgets:cleanWidgets(info.widgets?.[mode],info.hidden[mode].concat(extraSlots.filter(id=>!extras[id])))};
  }
  function validBoardFrame(frame,mode){
   const template=Array.isArray(frame?.spaces);
   return !!frame&&Array.isArray(frame.hidden)&&frame.hidden.every(id=>(template||id!=='map')&&boardSlots.includes(id))&&
    validGrid(frame.cells,mode,frame.hidden,boardSlots,template)&&root.TablohThemeBoard?.validSpaces(frame,boardSlots)===true&&
    nativeWidgetSlots.every(id=>frame.hidden.includes(id)||!!cleanWidgets(frame.widgets)[id])&&
    Object.keys(frame.tones||{}).every(id=>Object.hasOwn(cardColors(frame.tones),id))&&
    Object.keys(frame.variants||{}).every(id=>Object.hasOwn(boardShapes(frame.variants),id));
  }
  const mountedExtras=new Map();
  function syncExtras(extras,widgets,variants,tones){
   for(const id of extraSlots){
    const existing=mountedExtras.get(id),data=widgets?.[id],area=nativeWidgetSlots.includes(id)&&!data?null:extras[id];
    if(!area){
     if(existing){
      existing.stop?.();
      if(id==='trip'){delete existing.node.dataset.homeBoardExtra;existing.node.style.removeProperty('--home-extra-area');}
      else existing.node.remove();
      mountedExtras.delete(id);
     }
     continue;
    }
    const decorate=node=>{
     if(id==='maquette')root.TablohMaquetteWidget?.render(node,variants?.[id],tones?.[id]);
     node.dataset.themeBoardShape=variants?.[id]||'theme';
     setCardTone(node,tones?.[id]);
     if(id==='speed')renderCircuitSpeed();
    };
    if(existing){existing.node.style.setProperty('--home-extra-area',area);if(data)root.TablohAndroidWidgets.configureTile(existing.node,data);decorate(existing.node);continue;}
    const node=id==='speed'?speedCard:id==='trip'?stage.querySelector('.precision-trip'):
     make('article','auto-surface auto-board-extra');
    if(!node)continue;
    let stop;
    if(data){root.TablohAndroidWidgets.configureTile(node,data);stop=()=>root.TablohAndroidWidgets.dismissTile(node);}
    if(id==='radio')stop=root.TablohRadio?.mountWidget(node);
    if(id==='drive-mode')root.TablohDriveModeWidget?.mount(node);
    decorate(node);
    if(id==='obd'||id==='maintenance'){
     const factory=root.TablohAutoHomeCards?.[id];
     if(typeof factory!=='function')continue;
     try{
      if(!node.parentElement)stage.append(node);
      const registration=factory(node);
      stop=typeof registration==='function'?registration:registration?.cleanup?.bind(registration);
     }catch{node.remove();continue;}
    }
    node.dataset.homeBoardExtra=id;
    node.style.setProperty('--home-extra-area',area);
    if(!node.parentElement)stage.append(node);
    mountedExtras.set(id,{node,stop});
   }
   stage.toggleAttribute('data-home-board-speed',mountedExtras.has('speed'));
  }
  function boardPreview(frame,scope){
   if(!frame){boardDraft=null;paintReferenceGrid(activeLayout());return true;}
   if(!boardReady(scope)||!validBoardFrame(frame,scope.mode))return false;
   const info=boardRecord(scope.theme);
   info.widgets[scope.mode]=cleanWidgets(frame.widgets,frame.hidden);
   if(Array.isArray(frame.spaces))info.templates[scope.mode]=frame;
   else delete info.templates[scope.mode];
   if(!Array.isArray(frame.spaces)){
   info[scope.mode]=frame.cells.slice(0,referenceSlots.length);info.hidden[scope.mode]=hiddenSlots(frame.hidden);info.tones[scope.mode]=cardColors(frame.tones);info.variants[scope.mode]=boardShapes(frame.variants);
   info.extras[scope.mode]=Object.fromEntries(extraSlots.flatMap((id,i)=>frame.hidden.includes(id)?[]:[[id,frame.cells[referenceSlots.length+i]]]));
   }
   boardDraft=info;paintReferenceGrid(activeLayout());return true;
  }
  if(root.TablohThemeBoard)root.TablohThemeBoard.register('autohome',{
   stage,ready:boardReady,shapes:true,
   begin(){
    const scope={theme:activeIdentity(),mode:orientationNow()};
    if(!boardReady(scope))return null;
    const info=boardRecord(scope.theme);
    return {scope,slots:[...boardSlots],frame:fullFrame(info,scope.mode),protected:['circuit','masar'].includes(scope.theme)?[]:['map'],templateProtected:[]};
   },
   node(id){return (cardSelectors[id]?[...stage.querySelectorAll(cardSelectors[id])]:[mountedExtras.get(id)?.node]).find(node=>node&&!node.hidden&&node.getClientRects().length)},
   valid(frame){return validBoardFrame(frame,orientationNow());},
   preview:boardPreview,
   defaults(scope){return boardReady(scope)&&scope.theme==='masar'?authoredHomeFrame('masar',scope.mode):null;},
   save(frame,scope){
    if(!boardPreview(frame,scope))return false;
    const {theme,wide,tall,tones,hidden,variants,extras,templates,widgets}=boardDraft;
    const next={...savedGrids,[theme]:{wide,tall,tones,hidden,variants,extras,templates,widgets}};
    try{root.localStorage.setItem(gridKey,JSON.stringify(next))}catch{return false;}
    savedGrids=next;boardDraft=null;paintReferenceGrid(activeLayout());return true;
   }
  });
  function paintReferenceGrid(id){
   const appearance=root.TablohAppearanceRuntime?.current('autohome')?.appearance;
   const theme=appearance?.theme;
   const original=id==='carmate'&&Object.hasOwn(originalGrids,theme)?originalGrids[theme]:null;
   const layout=original||(id==='carmate'&&Object.hasOwn(referenceLayouts,theme)?referenceLayouts[theme]:null);
   stage.toggleAttribute('data-cm-grid',!!layout);
   stage.toggleAttribute('data-cm-paper',!!layout&&theme!=='masar'&&appearance.background==='none'&&appearance.performance!=='performance');
   const meter=original?.meter||(layout?referenceMeter(theme):null);
   if(meter)vehicleSpeed.dataset.referenceMeter=meter;
   else delete vehicleSpeed.dataset.referenceMeter;
   const liveMode=root.matchMedia('(orientation: landscape)').matches?'wide':'tall';
   const selected=boardDraft?.theme===theme?boardDraft:gridDraft?.theme===theme?gridDraft:savedGrids[theme];

   const definition=definitions?.themes?.[theme]?.surfaces?.autohome,defaults=definition?.cards;
   const record=original&&definition?(boardDraft?.theme===theme?boardDraft:boardRecord(theme)):null;
   const activeTemplate=record?.templates?.[liveMode];
   const tones=activeTemplate?.tones||(original&&selected?.tones?.[liveMode]);
   const variants=activeTemplate?.variants||(original&&selected?.variants?.[liveMode]);
   stage.toggleAttribute('data-masar-board',theme==='masar'&&!!record);
   stage.toggleAttribute('data-circuit-reference',theme==='circuit'&&!!record&&!boardDraft&&!gridDraft&&!selected?.[liveMode]&&!selected?.templates?.[liveMode]);
   const validExtras=activeTemplate?Object.fromEntries(extraSlots.flatMap((id,i)=>activeTemplate.hidden.includes(id)?[]:[[id,activeTemplate.cells[referenceSlots.length+i]]])):record?.extras?.[liveMode]||{};
   syncExtras(validExtras,cleanWidgets(activeTemplate?.widgets||record?.widgets?.[liveMode],activeTemplate?.hidden),
    activeTemplate?.variants||record?.variants?.[liveMode],activeTemplate?.tones||record?.tones?.[liveMode]);
   const hidden=activeTemplate?activeTemplate.hidden:original?hiddenSlots(selected?.hidden?.[liveMode]??startingHidden(theme,liveMode)):[];
   for(const slot of referenceSlots)for(const node of stage.querySelectorAll(cardSelectors[slot])){setCardTone(node,tones?.[slot]);const variant=variants?.[slot]||defaults?.find(card=>card.id===slot)?.variant;if(variant&&variant!=='theme')node.dataset.themeBoardShape=variant;else delete node.dataset.themeBoardShape;node.toggleAttribute('data-home-grid-hidden',hidden.includes(slot));}
   for(const mode of gridModes){
    const positions=record?.templates?.[mode]?.cells||(layout&&(original?identityGrid(theme,mode,selected?.[mode],selected?.hidden?.[mode]??startingHidden(theme,mode)):layout[mode]));
    for(const [i,slot] of referenceSlots.entries()){const key='--cm-'+slot+'-'+mode;if(positions)stage.style.setProperty(key,positions[i]);else stage.style.removeProperty(key)}
   }
  }
  function apply(id){
   gridEntry.hidden=id!=='carmate'||activeIdentity()==='masar'||!Object.hasOwn(originalGrids,activeIdentity());
   paintReferenceGrid(id);
   if(id==='original')delete body.dataset.proHomeLayout;else body.dataset.proHomeLayout=id;
   if((id==='smart'||id==='carmate')&&mini)body.dataset.proHomeMiniMap='true';else delete body.dataset.proHomeMiniMap;
   customize.hidden=!customizable(id)||draft===null;
   putCards(id);
   launch.hidden=launcherIntro.hidden=id!=='apps';
   mapButton.hidden=id!=='classic'&&id!=='smart'&&(id!=='carmate'||mini);
   doc.dispatchEvent(new CustomEvent('tabloh-pro-home-layout-changed',{detail:{layout:id}}));
   const isReference=id==='carmate';if(vehicleSpeed.hidden===isReference){vehicleSpeed.hidden=!isReference;paintReferenceSpeed()}
   referenceWidgets(id);renderCircuitSpeed();paintTime(lastTick);
  }
  const activeLayout=()=>root.TablohAppearanceRuntime?.current('autohome')?.appearance.layout||saved;
  function selectLayout(id){
   if(!safe()||!Object.hasOwn(specs,id))return false;
   try{root.localStorage.setItem(KEY,id)}catch{return false}
   saved=id;draft=null;cardDraft=null;toolbar.hidden=true;
   if(root.TablohAppearanceRuntime?.current('autohome'))root.TablohAppearanceRuntime.deactivate('autohome');
   apply(saved);return true;
  }
  function editCards(){
   if(!safe())return false;
   if(!gridEntry.hidden){gridEntry.click();return gridDialog.open}
   const id=activeLayout();
   if(!customizable(id))return false;
   draft=id;cardDraft=normalizeCards(savedCards[id]);apply(id);
   badge.textContent=t('معاينة ترتيب الكروت','Card order preview');toolbar.hidden=false;
   customize.click();return cardDialog.open;
  }
  root.TablohProHomeAppearance=Object.freeze({canEdit:safe,select:selectLayout,editCards});
  doc.addEventListener('tabloh-p7-appearance-changed',e=>{if(e.detail?.surface==='autohome'&&(safe()||root.TablohAppearanceRuntime?.isRestoring?.())){if(gridDraft&&gridDraft.theme!==activeIdentity())closeGrid();apply(activeLayout());paintTime(lastTick)}});
  function cancelPreview(){if(cardDialog.open)cardDialog.close();draft=null;cardDraft=null;toolbar.hidden=true;apply(activeLayout())}
  toolbar.id='tablohProHomePreview';cancel.dataset.proHomeCancel='true';
  function show(){
   clockControls.forEach(sync=>sync(root.TablohAppearanceRuntime?.current('autohome')?.appearance));
   const current=activeLayout();
   options.replaceChildren();
   for(const [id,labels] of Object.entries(specs)){
    const b=btn('','pro-home-option');b.dataset.homeLayout=id;b.setAttribute('aria-pressed',String(id===current));
    b.append(make('strong','',t(labels[0],labels[1])),make('small','',t(labels[2],labels[3])));
    if(id===current)b.append(make('small','pro-home-current',t('المستخدم حاليًا','Current layout')));
    b.onclick=()=>{
     if(!safe())return;
     draft=id;cardDraft=customizable(id)?normalizeCards(savedCards[id]):null;panel.close();const parent=settings.closest('details');if(parent?.open)parent.open=false;
     apply(id);badge.textContent=t('معاينة: ','Preview: ')+t(labels[0],labels[1]);toolbar.hidden=false;cancel.focus();
    };options.append(b)
   }
   panel.showModal()
  }
  entry.onclick=()=>{if(safe())show()};
  save.onclick=()=>{
   if(!safe()||draft===null)return;
   try{if(cardDraft){const next={...savedCards,[draft]:cardDraft};root.localStorage.setItem(arrangementKey,JSON.stringify(next));savedCards=next}root.localStorage.setItem(KEY,draft)}catch{badge.textContent=t('تعذّر حفظ التصميم','Could not save this layout');return}
   if(root.TablohAppearanceRuntime?.current('autohome')){if(!root.TablohAppearanceRuntime.deactivate('autohome'))return;doc.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'autohome'}}));}saved=draft;draft=null;cardDraft=null;toolbar.hidden=true;apply(saved);
  };
  cancel.onclick=cancelPreview;
  root.addEventListener('resize',()=>{if(!frame)frame=root.requestAnimationFrame(()=>{frame=0;paintReferenceGrid(draft||activeLayout());putCards(draft||activeLayout())})});
  doc.addEventListener('keydown',e=>{if(draft!==null&&!cardDialog.open&&e.key==='Escape'){e.preventDefault();cancelPreview()}});
  let previousLocked=null;
  function guard(){
   const locked=!safe();if(locked!==previousLocked){entry.disabled=gridEntry.disabled=locked;
   status.textContent=locked?t('غيّر التصميم بعد التوقف.','Customize when parked.'):'';previousLocked=locked}
   touchLock.disabled=locked||navActive||tripActive;
   if(touchLock.disabled&&lockDialog.open)lockDialog.close();
   if(locked){if(gridDraft)closeGrid();if(panel.open)panel.close();if(draft!==null)cancelPreview()}
  }
  root.addEventListener('tabloh-speed-reading',e=>{
   const r=e.detail,now=Date.now();
   if(!['gps','obd'].includes(r?.source)||!Number.isFinite(r.timestamp)||r.timestamp>now||r.timestamp<at)return;
   kmh=Number.isFinite(r.kmh)&&r.kmh>=0&&r.kmh<=360?r.kmh:null;at=r.timestamp;guard();
  });
  root.addEventListener('tabloh-drive-navigation-summary',e=>{navActive=e.detail?.guiding===true||['guidance','guiding','waiting','rerouting'].includes(e.detail?.phase);guard()});
  doc.addEventListener('visibilitychange',guard);
  root.addEventListener('pagehide',()=>{if(gridDraft)closeGrid();if(draft!==null)cancelPreview()});
  const circuitTrip=make('strong','circuit-trip-distance');
  const circuitTripLabel=make('small','circuit-trip-label',t('المسافة','Distance'));circuitTrip.append(circuitTripLabel);
  circuitTrip.hidden=true;stage.querySelector('.precision-trip')?.append(circuitTrip);
  root.addEventListener('tabloh-trip-summary',e=>{
   const data=e.detail;
   const real=!!data.statistics&&!data.error&&['running','recording','paused'].includes(data.phase)&&Number.isFinite(data.distanceM)&&data.distanceM>=0;
   circuitTrip.hidden=!real;
   const distance=real?new Intl.NumberFormat(doc.documentElement.lang.startsWith('ar')?'ar-EG':doc.documentElement.lang||'en',{maximumFractionDigits:1,numberingSystem:doc.documentElement.lang.startsWith('ar')?'arab':'latn'}).format(data.distanceM/1000)+' '+t('كم','km'):'';
   if(circuitTrip.firstChild?.nodeType!==3)circuitTrip.prepend(doc.createTextNode(distance));
   else circuitTrip.firstChild.nodeValue=distance;
   const phase=e.detail?.phase||e.detail?.state||e.detail?.status;tripActive=e.detail?.active===true||['running','recording','paused'].includes(phase);guard()});
  new MutationObserver(guard).observe(body,{attributes:true,attributeFilter:['data-driving-safety']});
  apply(activeLayout());guard();
 }
 doc.addEventListener('tabloh-cockpit-ready',init);
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window==='undefined'?globalThis:window);
