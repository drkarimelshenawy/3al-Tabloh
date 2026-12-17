/* Theme authoring format: definitions reference real, registered card renderers. */
(function(root){
'use strict';
const item=(ar,en,modes)=>Object.freeze({ar,en,modes:Object.freeze(modes),variants:Object.freeze(['theme'])});
const both=['autohome','drive'];
const cards=Object.freeze({
 map:item('الخريطة','Map',both),speed:item('عداد السرعة','Speedometer',['drive']),
 trip:item('الرحلة','Trip',['drive']),obd:item('الفحص','Vehicle readings',['drive']),
 media:item('الموسيقى','Music',both),prayer:item('الصلاة','Prayer',both),weather:item('الطقس','Weather',both),
 vehicle:item('المركبة','Vehicle',both),clock:item('الساعة','Clock',['autohome']),apps:item('الاختصارات','Shortcuts',['autohome']),
 maintenance:item('الصيانة','Maintenance',['drive'])
});
const backdrops=['theme','solid','gradient','local-photo'];
const geometry=Object.freeze({columns:12,rows:12});
function preset(value,count){
 if(typeof value==='string'&&/^[a-z][a-z0-9-]+$/.test(value))return value;
 if(!Array.isArray(value)||value.length!==count)throw new TypeError('Invalid board preset');
 const occupied=new Set();
 for(const area of value){
  if(typeof area!=='string'||!/^\d+\/\d+\/\d+\/\d+$/.test(area))throw new TypeError('Invalid card area');
  const [top,left,bottom,right]=area.split('/').map(Number);
  if(top<1||left<1||bottom>13||right>13||bottom<=top||right<=left)throw new TypeError('Card outside the board');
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
  surfaces[mode]=Object.freeze({cards:Object.freeze(options),presets:Object.freeze({portrait:preset(surface.presets.portrait,options.length),landscape:preset(surface.presets.landscape,options.length)})});
 }
 return Object.freeze({id:spec.id,background:Object.freeze({...spec.background}),geometry,surfaces:Object.freeze(surfaces)});
}
const refs=(...ids)=>ids.map(id=>({id,variant:'theme'}));
const obsidian=define({
 id:'obsidian',background:{kind:'theme',provider:'appearance-runtime'},
 surfaces:{
  autohome:{cards:refs('clock','weather','prayer','vehicle','map','media','apps'),presets:{
   landscape:['1/1/6/4','1/4/6/6','11/6/13/9','1/6/11/13','9/1/13/6','6/1/9/6','11/9/13/13'],
   portrait:['1/1/3/8','1/8/3/13','11/1/13/5','3/1/7/13','7/1/11/13','11/5/13/9','11/9/13/13']
  }},
  drive:{cards:refs('map','speed','trip','obd','media','maintenance','prayer','weather'),presets:{portrait:'obsidian-drive-portrait',landscape:'obsidian-drive-landscape'}}
 }
});
const api=Object.freeze({cards,define,themes:Object.freeze({obsidian})});
if(typeof module==='object'&&module.exports)module.exports=api;
if(root.document)root.TablohThemeDefinitions=api;
})(globalThis);
