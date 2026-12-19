/* Theme authoring format: definitions reference real, registered card renderers. */
(function(root){
'use strict';
const item=(ar,en,modes)=>Object.freeze({ar,en,modes:Object.freeze(modes),variants:Object.freeze(['theme','soft','square'])});
const both=['autohome','drive'];
const variantItem=(ar,en)=>Object.freeze({...item(ar,en,both),variants:Object.freeze(['theme','soft','square','masar'])});
const cards=Object.freeze({
 map:item('الخريطة','Map',both),speed:variantItem('عداد السرعة','Speedometer'),
 trip:variantItem('الرحلة','Trip'),obd:item('الفحص','Vehicle readings',both),
 media:variantItem('الموسيقى','Music'),radio:item('الراديو','Radio',both),
 maquette:Object.freeze({ar:'ماكيت العربية',en:'Car model',modes:Object.freeze(both),
  variants:(root.TablohMaquetteWidget||(typeof module==='object'&&module.exports?require('./maquette-widget.js'):null))?.variants||Object.freeze(['theme','sedan-side'])}),
 prayer:item('الصلاة','Prayer',both),weather:variantItem('الطقس','Weather'),
 vehicle:item('المركبة','Vehicle',both),clock:item('الساعة','Clock',['autohome']),apps:item('الاختصارات','Shortcuts',['autohome']),
 maintenance:item('الصيانة','Maintenance',both),'drive-mode':item('وضع القيادة','Drive Mode',['autohome']),
 ...Object.fromEntries((root.TablohAndroidWidgets?.ids||[]).map(id=>[id,item('ويدجت تطبيق','App widget',['autohome'])]))
});
const backdrops=['theme','solid','gradient','local-photo'];
const geometry=Object.freeze({columns:12,rows:12});
function preset(value,options,pinned=['map','speed']){
 const count=options.length;
 if(['current-layout','authored'].includes(value?.source)){
  const ids=options.map(c=>c.id),hidden=value.hidden;
  if(!Array.isArray(hidden)||hidden.some(id=>!ids.includes(id)||pinned.includes(id))||new Set(hidden).size!==hidden.length)
   throw new TypeError('Invalid hidden defaults');
  return Object.freeze({source:value.source,cells:checkCells(value.cells,count,new Set(hidden.map(id=>ids.indexOf(id)))),hidden:Object.freeze(hidden.slice())});
 }
 if(typeof value==='string'&&/^[a-z][a-z0-9-]+$/.test(value))return value;
 return checkCells(value,count);
}
function checkCells(value,count,ignored=new Set()){
 if(!Array.isArray(value)||value.length!==count)throw new TypeError('Invalid board preset');
 const occupied=new Set();
 for(const [index,area] of value.entries()){
  if(typeof area!=='string'||!/^\d+\/\d+\/\d+\/\d+$/.test(area))throw new TypeError('Invalid card area');
  const [top,left,bottom,right]=area.split('/').map(Number);
  if(top<1||left<1||bottom>13||right>13||bottom<=top||right<=left)throw new TypeError('Card outside the board');
  if(ignored.has(index))continue;
  for(let row=top;row<bottom;row++)for(let col=left;col<right;col++){
   const cell=row*13+col;if(occupied.has(cell))throw new TypeError('Overlapping preset cards');occupied.add(cell);
  }
 }
 return Object.freeze(value.slice());
}
function define(spec){
 if(!/^[a-z][a-z0-9-]{0,63}$/.test(spec?.id||'')||!backdrops.includes(spec?.background?.kind)||
   typeof spec?.background?.provider!=='string'||!spec.background.provider||
   !spec?.surfaces||!Object.keys(spec.surfaces).length)throw new TypeError('Invalid theme definition');
 const surfaces={};
 for(const [mode,surface] of Object.entries(spec.surfaces)){
  if(!both.includes(mode)||!Array.isArray(surface?.cards)||!surface.cards.length||
    !surface?.presets?.portrait||!surface?.presets?.landscape)throw new TypeError('Invalid theme surface');
  const seen=new Set();
  const options=surface.cards.map(c=>{
   if(!Object.hasOwn(cards,c?.id)||!cards[c.id].modes.includes(mode)||seen.has(c.id)||!cards[c.id].variants.includes(c.variant))
    throw new TypeError('Unregistered or duplicate card variant');
   seen.add(c.id);return Object.freeze({id:c.id,variant:c.variant});
  });
  if(!seen.has('map')||mode==='drive'&&!seen.has('speed'))throw new TypeError('Required cockpit card missing');
  const pins=['circuit','masar'].includes(spec.id)&&mode==='autohome'?['speed']:['map','speed'];
  const guidance=mode==='drive'&&surface.guidance?Object.freeze({
   portrait:preset(surface.guidance.portrait,options),landscape:preset(surface.guidance.landscape,options)
  }):null;
  if(guidance&&Object.values(guidance).some(frame=>frame?.source!=='authored'))throw new TypeError('Guidance needs authored board areas');
  surfaces[mode]=Object.freeze({...(guidance?{guidance}:{}),layout:typeof surface.layout==='string'?surface.layout:(mode==='autohome'?'carmate':spec.id),cards:Object.freeze(options),presets:Object.freeze({portrait:preset(surface.presets.portrait,options,pins),landscape:preset(surface.presets.landscape,options,pins)})});
 }
 const title=Object.freeze({ar:String(spec.title?.ar||spec.id).slice(0,60),en:String(spec.title?.en||spec.id).slice(0,60)});
 return Object.freeze({id:spec.id,title,modes:Object.freeze(Object.keys(surfaces)),background:Object.freeze({...spec.background}),geometry,surfaces:Object.freeze(surfaces)});
}
const refs=(...ids)=>ids.map(id=>({id,variant:'theme'}));
const obsidian=define({
 id:'obsidian',title:{ar:'أوبسيديان',en:'Obsidian'},background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/obsidian.css'},
 surfaces:{
  autohome:{cards:refs('clock','weather','prayer','vehicle','map','media','apps'),presets:{
   landscape:['1/1/6/4','1/4/6/6','11/6/13/9','1/6/11/13','9/1/13/6','6/1/9/6','11/9/13/13'],
   portrait:['1/1/3/8','1/8/3/13','11/1/13/5','3/1/7/13','7/1/11/13','11/5/13/9','11/9/13/13']
  }},
  drive:{cards:refs('map','speed','trip','obd','media','maintenance','prayer','weather'),presets:{
   portrait:{source:'current-layout',cells:['1/1/8/13','8/1/13/7','11/1/13/7','8/7/13/13','2/2/5/5','2/2/5/5','2/2/5/5','2/2/5/5'],hidden:['trip','media','maintenance','prayer','weather']},
   landscape:{source:'current-layout',cells:['1/1/13/8','1/8/7/13','8/8/10/13','7/8/13/13','2/2/5/5','2/2/5/5','2/2/5/5','2/2/5/5'],hidden:['trip','media','maintenance','prayer','weather']}
  }}
 }
});
const home=(landscape,portrait)=>({layout:'carmate',cards:refs('clock','weather','prayer','vehicle','map','media','apps'),presets:{landscape,portrait}});
const off=['trip','media','maintenance','prayer','weather'];
const drive=(layout,portrait,landscape)=>({layout,cards:refs('map','speed','trip','obd','media','maintenance','prayer','weather'),presets:{
 portrait:{source:'current-layout',cells:portrait,hidden:off},
 landscape:{source:'current-layout',cells:landscape,hidden:off}
}});
const tail=['2/2/5/5','2/2/5/5','2/2/5/5','2/2/5/5'];
const boardPortrait=(mapEnd=8)=>['1/1/'+mapEnd+'/13',mapEnd+'/1/13/7','11/1/13/7',mapEnd+'/7/13/13',...tail];
const boardSide=(span=8)=>['1/1/13/'+span,'1/'+span+'/7/13','8/'+span+'/10/13','7/'+span+'/13/13',...tail];
const silver=define({id:'silver-light',title:{ar:'سيلفر لايت',en:'Silver Light'},
 background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/silver-light.css'},
 surfaces:{autohome:home(
 ['1/8/6/11','1/11/6/13','11/1/13/4','1/1/11/8','9/8/13/13','6/8/9/13','11/4/13/8'],
 ['5/1/7/8','5/8/7/13','11/1/13/5','1/1/5/13','7/1/11/13','11/5/13/9','11/9/13/13']),
 drive:drive('silver-light',boardPortrait(),boardSide(9))}});
const titanium=define({id:'titanium-metal',title:{ar:'تيتانيوم',en:'Titanium'},
 background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/titanium-metal.css'},
 surfaces:{autohome:home(
 ['1/9/6/13','6/9/9/13','9/6/13/8','1/1/9/9','9/1/13/6','9/8/13/11','9/11/13/13'],
 ['1/1/3/13','3/9/7/13','11/1/13/5','3/1/7/9','7/1/11/13','11/5/13/9','11/9/13/13']),
 drive:drive('titanium-metal',boardPortrait(9),['1/1/8/13','8/4/13/10','8/1/13/4','8/10/13/13',...tail])}});
const crystal=define({id:'crystal',title:{ar:'كريستال',en:'Crystal'},
 background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/drive-reference-themes.css'},
 surfaces:{autohome:home(
 ['1/5/7/9','7/5/10/9','10/5/13/9','1/9/7/13','1/1/8/5','8/1/13/5','7/9/13/13'],
 ['1/1/3/7','1/7/3/13','11/1/13/7','7/1/11/7','3/1/7/13','7/7/11/13','11/7/13/13']),
 drive:drive('hybrid',boardPortrait(),boardSide())}});
const egyptian=define({id:'egyptian-gt',title:{ar:'إيجيبشن GT',en:'Egyptian GT'},
 background:{kind:'theme',provider:'appearance-runtime',asset:'mountain',stylesheet:'cockpit/drive-reference-themes.css'},
 surfaces:{autohome:home(
 ['1/1/6/5','1/9/5/13','5/9/9/13','1/5/7/9','7/5/13/9','6/1/13/5','9/9/13/13'],
 ['1/1/4/7','4/1/6/7','4/7/6/13','1/7/4/13','6/1/10/13','10/1/13/7','10/7/13/13']),
 drive:drive('hybrid',boardPortrait(),boardSide(7))}});
const sirocco=define({id:'sirocco',title:{ar:'سيروكو',en:'Sirocco'},
 background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/sirocco.css'},
 surfaces:{autohome:{layout:'carmate',cards:refs('clock','weather','prayer','vehicle','map','media','apps'),presets:{landscape:{source:'authored',cells:["2/2/5/5","9/7/13/10","9/10/13/13","1/1/9/8","1/8/9/13","9/1/13/7","2/2/5/5"],hidden:["clock","apps"]},portrait:{source:'authored',cells:["2/2/5/5","11/1/13/7","11/7/13/13","1/1/5/13","5/1/9/13","9/1/11/13","2/2/5/5"],hidden:["clock","apps"]}}},
  drive:{layout:'hybrid',cards:refs('map','speed','trip','obd','media','maintenance','prayer','weather','vehicle'),presets:{landscape:{source:'authored',cells:["1/1/13/8","1/8/7/13","11/8/13/13","2/2/5/5","2/2/5/5","2/2/5/5","2/2/5/5","2/2/5/5","7/8/11/13"],hidden:["obd","media","maintenance","prayer","weather"]},portrait:{source:'authored',cells:["1/1/8/13","8/1/11/7","11/1/13/13","2/2/5/5","2/2/5/5","2/2/5/5","2/2/5/5","2/2/5/5","8/7/11/13"],hidden:["obd","media","maintenance","prayer","weather"]}}}
 }});
const circuit=define({id:'circuit',title:{ar:'الحلبة',en:'The Circuit'},
 background:{kind:'theme',provider:'appearance-runtime',asset:'cockpit/circuit-dusk.webp',stylesheet:'cockpit/circuit.css'},
 surfaces:{autohome:{layout:'carmate',cards:refs('clock','weather','prayer','vehicle','map','media','apps','speed','trip'),
 presets:{
  landscape:{source:'authored',cells:['2/2/5/5','4/1/9/4','1/1/3/4','4/4/10/10','9/1/13/5','10/4/13/10','2/2/5/5','1/4/4/10','4/10/9/13'],hidden:['clock','prayer','apps','map']},
  portrait:{source:'authored',cells:['2/2/5/5','7/1/10/7','1/1/3/4','3/1/7/13','9/1/13/13','10/1/13/13','2/2/5/5','1/1/3/13','7/7/10/13'],hidden:['clock','prayer','apps','map']}
 }},drive:{layout:'hybrid',cards:refs('map','speed','trip','obd','media','maintenance','prayer','weather','vehicle'),
 presets:{
  landscape:{source:'authored',cells:['1/5/13/13','1/1/7/5','11/1/13/5',...tail,'2/2/5/5','7/1/11/5'],hidden:['obd','media','maintenance','prayer','weather']},
  portrait:{source:'authored',cells:['1/1/9/13','9/1/13/7',...tail,'2/2/5/5','2/2/5/5','9/7/13/13'],hidden:['trip','obd','media','maintenance','prayer','weather']}
 },
 guidance:{
  landscape:{source:'authored',cells:['1/5/13/13','1/1/13/5',...tail,'2/2/5/5','2/2/5/5','2/2/5/5'],hidden:['trip','obd','media','maintenance','prayer','weather','vehicle']},
  portrait:{source:'authored',cells:['1/1/10/13','10/1/13/13',...tail,'2/2/5/5','2/2/5/5','2/2/5/5'],hidden:['trip','obd','media','maintenance','prayer','weather','vehicle']}
 }}}});
const masar=define({id:'masar',title:{ar:'مسار · جرافيت ونحاس',en:'Masar · Graphite and Copper'},
 background:{kind:'gradient',provider:'appearance-runtime',stylesheet:'cockpit/masar-autohome.css',asset:'cockpit/masar-road.svg'},
 surfaces:{autohome:{layout:'carmate',cards:[
  ...refs('clock'),{id:'weather',variant:'masar'},...refs('prayer','vehicle','map'),{id:'media',variant:'masar'},...refs('apps'),
  {id:'speed',variant:'masar'},{id:'trip',variant:'masar'},{id:'maquette',variant:'sedan-side'}],presets:{
  landscape:{source:'authored',cells:['2/2/5/5','6/1/10/6','2/2/5/5','2/2/5/5','2/2/5/5','10/1/13/6','2/2/5/5','1/9/6/13','1/1/6/6','6/6/13/13'],hidden:['clock','prayer','vehicle','map','apps']},
  portrait:{source:'authored',cells:['2/2/5/5','8/1/11/7','2/2/5/5','2/2/5/5','2/2/5/5','11/1/13/13','2/2/5/5','1/5/4/13','8/7/11/13','4/1/8/13'],hidden:['clock','prayer','vehicle','map','apps']}
 }}}});
const additional=Object.freeze({autohome:Object.freeze(['speed','trip','obd','maintenance',...(root.TablohAndroidWidgets?.available()?root.TablohAndroidWidgets.ids:[]),'radio','maquette','drive-mode']),drive:Object.freeze(['vehicle','radio','maquette'])});
function catalogue(surface,mode){
 const base=surface?.cards||[],extras=additional[mode]||[];
 if(surface===masar.surfaces.autohome)return [...base.filter(c=>!extras.includes(c.id)),...extras.map(id=>base.find(c=>c.id===id)||{id,variant:'theme'})];
 return [...base,...refs(...extras.filter(id=>!base.some(c=>c.id===id)))];
}
const layouts=Object.freeze({
 focus:{ar:'خانة كبيرة وخانتين',en:'Large and two',home:{wide:['1/1/13/8','1/8/7/13','7/8/13/13'],tall:['1/1/8/13','8/1/13/7','8/7/13/13']},
  drive:{wide:['1/1/13/8','1/8/5/13','5/8/9/13','9/8/13/13'],tall:['1/1/8/13','8/1/13/6','8/6/11/13','11/6/13/13']}},
 quad:{ar:'أربع خانات',en:'Four sections',home:{wide:['1/1/7/7','1/7/7/13','7/1/13/7','7/7/13/13'],tall:['1/1/7/7','1/7/7/13','7/1/13/7','7/7/13/13']},
  drive:{wide:['1/1/8/8','1/8/8/13','8/1/13/8','8/8/13/13'],tall:['1/1/7/13','7/1/10/7','7/7/10/13','10/1/13/13']}},
 grid:{ar:'ست خانات',en:'Six sections',home:{wide:['1/1/7/5','1/5/7/9','1/9/7/13','7/1/13/5','7/5/13/9','7/9/13/13'],tall:['1/1/5/7','1/7/5/13','5/1/9/7','5/7/9/13','9/1/13/7','9/7/13/13']},
  drive:{wide:['1/1/9/8','1/8/6/13','6/8/9/13','9/1/13/5','9/5/13/9','9/9/13/13'],tall:['1/1/7/13','7/1/10/7','7/7/10/13','10/1/13/5','10/5/13/9','10/9/13/13']}}
});
function layoutPlan(id,mode,orientation){
 if(!Object.hasOwn(layouts,id)||!both.includes(mode))return null;
 const wide=['wide','landscape'].includes(orientation);
 return layouts[id][mode==='drive'?'drive':'home'][wide?'wide':'tall'].slice();
}
// Layout records written before optional slots were added stored cells by index.
 // Map by ID, not by inserting in the middle or shifting another widget.
 function migrateFrame(frame,legacySlots,slots,defaultCell){
  if(!Array.isArray(frame?.cells)||!Array.isArray(frame?.hidden)||frame.cells.length!==legacySlots.length||
    legacySlots.some(id=>!slots.includes(id))||new Set(legacySlots).size!==legacySlots.length)return frame;
  const cells=new Map(legacySlots.map((id,i)=>[id,frame.cells[i]]));
  return {...frame,cells:slots.map(id=>cells.has(id)?cells.get(id):defaultCell(id)),
    hidden:[...new Set([...frame.hidden,...slots.filter(id=>!cells.has(id))])]};
 }
 const api=Object.freeze({cards,define,catalogue,additional,layouts,layoutPlan,migrateFrame,themes:Object.freeze({obsidian,'silver-light':silver,'titanium-metal':titanium,crystal,'egyptian-gt':egyptian,sirocco,circuit,masar})});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root.document)root.TablohThemeDefinitions=api;
})(globalThis);
