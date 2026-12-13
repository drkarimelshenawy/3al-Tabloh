/* Phase 07 independent appearance model; no live service or legacy settings writes. */
(function(root){const api=(function designCore(){
 'use strict';
 const freeze=Object.freeze;
 const themes=freeze({
 signature:freeze({ar:'الهوية الرسمية',en:'Tabloh Signature',accent:'#ff963c',radius:18,face:'ring',style:'signature'}),
 luxury:freeze({ar:'الفخامة',en:'Automotive Luxury',accent:'#c5a36c',radius:12,face:'luxury-analog',style:'luxury'}),
 motorsport:freeze({ar:'رياضي',en:'Motorsport',accent:'#ff5454',radius:4,face:'linear',style:'motorsport'}),
 future:freeze({ar:'المستقبل الرقمي',en:'Digital Future',accent:'#39d8e9',radius:6,face:'digital',style:'future'}),
 minimal:freeze({ar:'البساطة',en:'Minimal',accent:'#a6b2bd',radius:8,face:'minimal',style:'minimal'}),
 retro:freeze({ar:'كلاسيكي',en:'Retro Classic',accent:'#ca9c5c',radius:24,face:'retro-analog',style:'retro'})});
 const palettes=freeze({
 signature:['#101c2a','#1b2b3e','#f0f3f7','#ffffff'],
 luxury:['#211c18','#322921','#f5eee2','#fffaf1'],
 motorsport:['#171a20','#252a34','#edf0f4','#fbfcff'],
 future:['#091f25','#132f38','#e9f5f6','#f6feff'],
 minimal:['#1a2026','#252d34','#edf1f2','#ffffff'],
 retro:['#23241d','#32372c','#f4efdf','#fff9e9']
 });
 const modes=freeze(['automatic','light','dark-blue','amoled']), gauges=freeze(['theme','ring','analog','digital','linear','minimal','motorcycle','dual','hud','luxury-analog','retro-analog']), clocks=freeze(['digital','analog','large','minimal','luxury','sport','retro','future','dual','vehicle']), layouts=freeze({app:freeze(['original']),drive:freeze(['legacy','navigation','digital','hybrid','focus']),autohome:freeze(['original','classic','smart','apps','minimal'])});
 const variants=freeze({ocean:'#1676bb',emerald:'#16865c',titanium:'#8696a5',amber:'#be812a',red:'#d94343',graphite:'#697681',sand:'#a98759'});
 const vehicles=freeze({sedan:freeze({type:'car',ar:'سيدان',en:'Generic Sedan'}),hatchback:freeze({type:'car',ar:'هاتشباك',en:'Generic Hatchback'}),suv:freeze({type:'car',ar:'دفع رباعي',en:'Generic SUV'}),coupe:freeze({type:'car',ar:'كوبيه',en:'Generic Coupe'}),pickup:freeze({type:'car',ar:'بيك أب',en:'Generic Pickup'}),van:freeze({type:'car',ar:'فان',en:'Generic Van'}),wagon:freeze({type:'car',ar:'ستيشن',en:'Generic Wagon'}),scooter:freeze({type:'motorcycle',ar:'سكوتر',en:'Generic Scooter'}),motorcycle:freeze({type:'motorcycle',ar:'موتوسيكل',en:'Generic Motorcycle'}),sportbike:freeze({type:'motorcycle',ar:'موتوسيكل رياضي',en:'Generic Sport Bike'}),cruiser:freeze({type:'motorcycle',ar:'كروزر',en:'Generic Cruiser'}),adventure:freeze({type:'motorcycle',ar:'مغامرات',en:'Generic Adventure Bike'})});
 const colors=freeze({white:'#e8edf2',black:'#32363b',silver:'#9aa7b5',blue:'#317ac2',red:'#c43e43',green:'#308268',sand:'#b39b78'});
 const backgrounds=freeze(['none','gradient','road','solid','carbon','horizon','mountain','grid','ambient','personal']), standbys=freeze(['digital','analog','vehicle','minimal','sport','scenic','weather','prayer','media']), performance=freeze(['balanced','high','performance']);
 const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 const pick=(a,k,f)=>a.includes(k)?k:f;
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const defaults=freeze({version:1,theme:'signature',display:'automatic',variant:'default',gauge:'theme',technicalFace:'arc',clock:'digital',vehicle:'sedan',color:'silver',view:'side',vehicleImage:'vector',clockFormat:'24',digits:'western',seconds:false,date:false,wallDim:35,background:'none',standby:'digital',performance:'balanced',surface:'app',layout:'original',reducedMotion:false});
 function normalize(raw){
  const x=object(raw),surface=own(layouts,x.surface)?x.surface:defaults.surface;
  return freeze({version:1,theme:own(themes,x.theme)?x.theme:defaults.theme,display:pick(modes,x.display,defaults.display),variant:own(variants,x.variant)?x.variant:'default',gauge:pick(gauges,x.gauge,'theme'),technicalFace:pick(['arc','bar','numeric','segment'],x.technicalFace,'arc'),clock:pick(clocks,x.clock,'digital'),vehicle:own(vehicles,x.vehicle)?x.vehicle:'sedan',color:own(colors,x.color)?x.color:'silver',view:pick(own(vehicles,x.vehicle)&&vehicles[x.vehicle].type==='motorcycle'?['side','front','rear']:['side','front','rear','top'],x.view,'side'),vehicleImage:pick(['vector','personal'],x.vehicleImage,'vector'),clockFormat:pick(['12','24'],x.clockFormat,'24'),digits:pick(['western','arabic'],x.digits,'western'),seconds:x.seconds===true,date:x.date===true,wallDim:Number.isFinite(x.wallDim)?Math.max(0,Math.min(85,Math.round(x.wallDim))):35,background:pick(backgrounds,x.background,'none'),standby:pick(standbys,x.standby,'digital'),performance:pick(performance,x.performance,'balanced'),surface,layout:pick(layouts[surface],x.layout,layouts[surface][0]),reducedMotion:x.reducedMotion===true});
 }
 function resolve(raw,systemDark=false){
  const p=normalize(raw),t=themes[p.theme],mode=p.display==='automatic'?(systemDark?'dark-blue':'light'):p.display;
  const dark=mode!=='light', palette=palettes[p.theme];
  return freeze({mode,theme:p.theme,background:mode==='amoled'?'#000000':dark?palette[0]:palette[2],surface:mode==='amoled'?'#101010':dark?palette[1]:palette[3],ink:dark?'#f4f7fa':'#142c43',muted:dark?'#b8c9d8':'#4c6175',accent:p.variant==='default'?t.accent:variants[p.variant],radius:t.radius,gauge:p.gauge==='theme'?t.face:p.gauge,danger:dark?'#ff8a89':'#ad2222',warning:dark?'#ffd17c':'#805000',success:dark?'#84e4b1':'#126b42',motion:p.reducedMotion||p.performance==='performance'?0:160});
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
 return freeze({themes,modes,gauges,clocks,layouts,vehicles,colors,variants,backgrounds,standbys,performance,defaults,normalize,resolve,store,packages,applyPackage,exportPreset,importPreset,key});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohDesignStudio=api;})(typeof globalThis==='object'?globalThis:this);
