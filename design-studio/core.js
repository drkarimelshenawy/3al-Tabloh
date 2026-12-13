/* Phase 07 independent appearance model; no live service or legacy settings writes. */
(function(root){const api=(function designCore(){
 'use strict';
 const freeze=Object.freeze;
 const themes=freeze({
 signature:freeze({ar:'الهوية الرسمية',en:'Tabloh Signature',accent:'#268bff',radius:18,face:'ring',style:'signature'}),
 luxury:freeze({ar:'الفخامة',en:'Automotive Luxury',accent:'#d8b473',radius:12,face:'luxury-analog',style:'luxury'}),
 motorsport:freeze({ar:'رياضي',en:'Motorsport',accent:'#ff4a42',radius:4,face:'linear',style:'motorsport'}),
 future:freeze({ar:'المستقبل الرقمي',en:'Digital Future',accent:'#32ddf4',radius:6,face:'digital',style:'future'}),
 minimal:freeze({ar:'البساطة',en:'Minimal',accent:'#c4cde5',radius:8,face:'minimal',style:'minimal'}),
 retro:freeze({ar:'كلاسيكي',en:'Retro Classic',accent:'#d1ad69',radius:24,face:'retro-analog',style:'retro'})});
 const palettes=freeze({
 signature:['#071322','#10243a','#f0f3f7','#ffffff'],
 luxury:['#11100e','#242019','#f5eee2','#fffaf1'],
 motorsport:['#0c1016','#1b2029','#edf0f4','#fbfcff'],
 future:['#04121b','#0c2230','#e9f5f6','#f6feff'],
 minimal:['#10151e','#1a222e','#edf1f2','#ffffff'],
 retro:['#1c1912','#322b20','#f4efdf','#fff9e9']
 });
 const lightAccents=freeze({
  signature:'#1262b3',luxury:'#856018',motorsport:'#b02923',future:'#087485',minimal:'#505e77',retro:'#805814',
  ocean:'#125d93',emerald:'#116c4a',titanium:'#4d6578',amber:'#85590d',red:'#a92c31',graphite:'#52606e',sand:'#725629'
 });
 const modes=freeze(['automatic','light','dark-blue','amoled']), gauges=freeze(['theme','ring','analog','digital','linear','minimal','motorcycle','dual','hud','luxury-analog','retro-analog']), clocks=freeze(['digital','analog','large','minimal','luxury','sport','retro','future','dual','vehicle']), layouts=freeze({app:freeze(['original']),drive:freeze(['legacy','navigation','digital','hybrid','focus']),autohome:freeze(['original','classic','smart','apps','minimal'])});
 const variants=freeze({ocean:'#1676bb',emerald:'#16865c',titanium:'#8696a5',amber:'#be812a',red:'#d94343',graphite:'#697681',sand:'#a98759'});
 const vehicles=freeze({sedan:freeze({type:'car',ar:'سيدان',en:'Generic Sedan'}),hatchback:freeze({type:'car',ar:'هاتشباك',en:'Generic Hatchback'}),suv:freeze({type:'car',ar:'دفع رباعي',en:'Generic SUV'}),coupe:freeze({type:'car',ar:'كوبيه',en:'Generic Coupe'}),pickup:freeze({type:'car',ar:'بيك أب',en:'Generic Pickup'}),van:freeze({type:'car',ar:'فان',en:'Generic Van'}),wagon:freeze({type:'car',ar:'ستيشن',en:'Generic Wagon'}),scooter:freeze({type:'motorcycle',ar:'سكوتر',en:'Generic Scooter'}),motorcycle:freeze({type:'motorcycle',ar:'موتوسيكل',en:'Generic Motorcycle'}),sportbike:freeze({type:'motorcycle',ar:'موتوسيكل رياضي',en:'Generic Sport Bike'}),cruiser:freeze({type:'motorcycle',ar:'كروزر',en:'Generic Cruiser'}),adventure:freeze({type:'motorcycle',ar:'مغامرات',en:'Generic Adventure Bike'})});
 const quarterVehicles=freeze(['sedan','coupe','suv','scooter','motorcycle','sportbike','cruiser','adventure']);
 function views(vehicle) {
  if(!own(vehicles,vehicle)) vehicle=defaults.vehicle;
  const options=vehicles[vehicle].type==='car'?['side','front','rear','top']:['side','front','rear'];
  if(quarterVehicles.includes(vehicle)) options.splice(1,0,'three-quarter');
  return options;
 }
 const colors=freeze({white:'#e8edf2',black:'#32363b',silver:'#9aa7b5',blue:'#317ac2',red:'#c43e43',green:'#308268',sand:'#b39b78'});
 const backgrounds=freeze(['none','gradient','road','solid','carbon','horizon','mountain','grid','ambient','personal']), standbys=freeze(['digital','analog','vehicle','minimal','sport','scenic','weather','prayer','media']), performance=freeze(['balanced','high','performance']);
 const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 const pick=(a,k,f)=>a.includes(k)?k:f;
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const defaults=freeze({version:1,theme:'signature',display:'automatic',variant:'default',gauge:'theme',rpmFace:'theme',technicalFace:'arc',clock:'digital',vehicle:'sedan',color:'silver',view:'side',vehicleImage:'vector',clockFormat:'24',digits:'western',seconds:false,date:false,wallDim:35,background:'none',standby:'digital',performance:'balanced',surface:'app',layout:'original',reducedMotion:false});
 function normalize(raw){
  const x=object(raw),surface=own(layouts,x.surface)?x.surface:defaults.surface;
  return freeze({version:1,theme:own(themes,x.theme)?x.theme:defaults.theme,display:pick(modes,x.display,defaults.display),variant:own(variants,x.variant)?x.variant:'default',gauge:pick(gauges,x.gauge,'theme'),rpmFace:pick(gauges,x.rpmFace,'theme'),technicalFace:pick(['arc','bar','numeric','segment'],x.technicalFace,'arc'),clock:pick(clocks,x.clock,'digital'),vehicle:own(vehicles,x.vehicle)?x.vehicle:'sedan',color:own(colors,x.color)?x.color:'silver',view:pick(views(x.vehicle),x.view,'side'),vehicleImage:pick(['vector','personal'],x.vehicleImage,'vector'),clockFormat:pick(['12','24'],x.clockFormat,'24'),digits:pick(['western','arabic'],x.digits,'western'),seconds:x.seconds===true,date:x.date===true,wallDim:Number.isFinite(x.wallDim)?Math.max(0,Math.min(85,Math.round(x.wallDim))):35,background:pick(backgrounds,x.background,'none'),standby:pick(standbys,x.standby,'digital'),performance:pick(performance,x.performance,'balanced'),surface,layout:pick(layouts[surface],x.layout,layouts[surface][0]),reducedMotion:x.reducedMotion===true});
 }
 function resolve(raw,systemDark=false){
  const p=normalize(raw),t=themes[p.theme],mode=p.display==='automatic'?(systemDark?'dark-blue':'light'):p.display;
  const dark=mode!=='light', palette=palettes[p.theme];
  return freeze({mode,artwork:p.performance!=='performance',theme:p.theme,background:mode==='amoled'?'#000000':dark?palette[0]:palette[2],surface:mode==='amoled'?'#101010':dark?palette[1]:palette[3],ink:dark?'#f4f7fa':'#142c43',muted:dark?'#b8c9d8':'#4c6175',accent:dark?(p.variant==='default'?t.accent:variants[p.variant]):lightAccents[p.variant==='default'?p.theme:p.variant],radius:t.radius,gauge:p.gauge==='theme'?t.face:p.gauge,danger:dark?'#ff8a89':'#ad2222',warning:dark?'#ffd17c':'#805000',success:dark?'#84e4b1':'#126b42',motion:p.reducedMotion||p.performance==='performance'?0:160});
 }
 const key='3al-tabloh:design-studio:prototype:v1';
 function store(storage){
  let saved=defaults,draft=null;
  try{const raw=storage?.getItem(key);if(raw)saved=normalize(JSON.parse(raw));}catch{}
  return freeze({get:()=>saved,preview:()=>draft||saved,begin(){draft=saved;return draft},change(patch){if(!draft)throw Error('no-draft');draft=normalize({...draft,...object(patch)});return draft},cancel(){draft=null;return saved},save(){if(!draft)throw Error('no-draft');if(!storage)throw Error('storage-unavailable');storage.setItem(key,JSON.stringify(draft));saved=draft;draft=null;return saved}});
 }
 const packages=freeze({luxury:freeze({theme:'luxury',gauge:'analog',clock:'analog',background:'gradient'}),sport:freeze({theme:'motorsport',gauge:'linear',clock:'digital',background:'road'}),digital:freeze({theme:'future',gauge:'digital',clock:'digital',background:'gradient'}),minimal:freeze({theme:'minimal',gauge:'minimal',clock:'large',background:'none',reducedMotion:true}),motorcycle:freeze({vehicle:'motorcycle',gauge:'motorcycle',clock:'digital'})});
 function applyPackage(current,id){if(!own(packages,id))throw Error('unknown-preset');return normalize({...normalize(current),...packages[id]})}
 function exportPreset(raw){return JSON.stringify({format:'tabloh-visual-preset',version:1,appearance:normalize(raw)})}
 function importPreset(raw){if(typeof raw!=='string'||raw.length>8192)throw Error('invalid-size');const x=JSON.parse(raw);if(x?.format!=='tabloh-visual-preset'||x.version!==1||x.appearance?.version!==1||typeof x.appearance!=='object'||Array.isArray(x.appearance))throw Error('unsupported-preset');return normalize(x.appearance)}
 return freeze({themes,modes,gauges,clocks,layouts,vehicles,views,colors,variants,backgrounds,standbys,performance,defaults,normalize,resolve,store,packages,applyPackage,exportPreset,importPreset,key});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohDesignStudio=api;})(typeof globalThis==='object'?globalThis:this);
