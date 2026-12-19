/* Phase 07 independent appearance model; no live service or legacy settings writes. */
(function(root){const api=(function designCore(){
 'use strict';
 const freeze=Object.freeze;
 // CarMate reference-derived, Tabloh-native palettes; no foreign executable code.
 const featured=freeze(["obsidian","silver-light","titanium-metal","crystal","egyptian-gt"]);
 const experimental=freeze(['sirocco','circuit']),autohomeThemes=freeze(['masar']);
 const themes=freeze({
  masar:freeze({ar:"مسار · جرافيت ونحاس",en:"Masar · Graphite and Copper",accent:"#ff9965",radius:22,face:"digital",style:"motorsport"}),
  circuit:freeze({ar:'الحلبة',en:'The Circuit',accent:'#ff8a24',radius:17,face:'digital',style:'motorsport'}),
  sirocco:freeze({ar:'سيروكو',en:'Sirocco',accent:'#f3a17e',radius:8,face:'linear',style:'motorsport'}),
  'titanium-metal':freeze({ar:'تيتانيوم',en:'Titanium',accent:'#e1c3eb',radius:20,face:'pro-minimal',style:'minimal'}),
  'silver-light':freeze({ar:'سيلفر لايت',en:'Silver Light',accent:'#9ad4ff',radius:10,face:'pro-digital',style:'future'}),
  obsidian:freeze({ar:"أوبسيديان",en:"Obsidian",accent:"#f1ba90",radius:4,face:"pro-classic",style:"signature"}),
  'horizon-touring':freeze({ar:'هورايزون تورينج',en:'Horizon Touring',accent:'#80e5cb',radius:16,face:'digital',style:'minimal'}),
  titanium:freeze({ar:'تيتانيوم السابق',en:'Legacy Titanium',accent:'#c3daf3',radius:10,face:'analog',style:'signature'}),
  'neon-pulse':freeze({ar:'نبض النيون',en:'Neon Pulse',accent:'#3dfada',radius:6,face:'linear',style:'motorsport'}),
  crystal:freeze({ar:'كريستال',en:'Crystal',accent:'#9ee8ff',radius:26,face:'ring',style:'future'}),
  'egyptian-gt':freeze({ar:'إيجيبشن GT',en:'Egyptian GT',accent:'#ffcc73',radius:14,face:'dual',style:'luxury'}),
 signature:freeze({ar:'الهوية الرسمية',en:'Tabloh Signature',accent:'#268bff',radius:18,face:'ring',style:'signature'}),
 luxury:freeze({ar:'الفخامة',en:'Automotive Luxury',accent:'#d8b473',radius:12,face:'luxury-analog',style:'luxury'}),
 motorsport:freeze({ar:'رياضي',en:'Motorsport',accent:'#ff4a42',radius:4,face:'linear',style:'motorsport'}),
 future:freeze({ar:'المستقبل الرقمي',en:'Digital Future',accent:'#32ddf4',radius:6,face:'digital',style:'future'}),
 minimal:freeze({ar:'البساطة',en:'Minimal',accent:'#c4cde5',radius:8,face:'minimal',style:'minimal'}),
 retro:freeze({ar:'كلاسيكي',en:'Retro Classic',accent:'#d1ad69',radius:24,face:'retro-analog',style:'retro'}),
  "cm-alpine":freeze({ar:"كار ميت — ألبي",en:"CarMate — Alpine",accent:'#80c6eb',radius:18,face:'ring',style:'signature'}),
  "cm-amber":freeze({ar:"كار ميت — عنبر",en:"CarMate — Amber",accent:'#f7be65',radius:16,face:'analog',style:'signature'}),
  "cm-app-amber":freeze({ar:"كار ميت — عنبر التطبيق",en:"CarMate — App Amber",accent:'#edb44e',radius:14,face:'ring',style:'signature'}),
  "cm-app-carmate":freeze({ar:"كار ميت — كار ميت",en:"CarMate — CarMate",accent:'#71c6e5',radius:18,face:'ring',style:'signature'}),
  "cm-app-cockpit":freeze({ar:"كار ميت — قمرة",en:"CarMate — App Cockpit",accent:'#ff8b83',radius:8,face:'linear',style:'signature'}),
  "cm-app-copper":freeze({ar:"كار ميت — نحاسي",en:"CarMate — App Copper",accent:'#e7ab8f',radius:12,face:'analog',style:'signature'}),
  "cm-app-emerald":freeze({ar:"كار ميت — زمرد",en:"CarMate — App Emerald",accent:'#68e1bc',radius:16,face:'ring',style:'signature'}),
  "cm-app-ice":freeze({ar:"كار ميت — جليدي",en:"CarMate — App Ice",accent:'#a0c8ff',radius:14,face:'digital',style:'signature'}),
  "cm-app-ivory":freeze({ar:"كار ميت — عاجي",en:"CarMate — App Ivory",accent:'#dfd3a2',radius:18,face:'analog',style:'signature'}),
  "cm-app-lime":freeze({ar:"كار ميت — ليموني",en:"CarMate — App Lime",accent:'#c3e96f',radius:10,face:'linear',style:'signature'}),
  "cm-app-rose":freeze({ar:"كار ميت — وردي",en:"CarMate — App Rose",accent:'#f2a5d2',radius:18,face:'ring',style:'signature'}),
  "cm-app-ruby":freeze({ar:"كار ميت — ياقوتي",en:"CarMate — App Ruby",accent:'#ff8c9c',radius:8,face:'linear',style:'signature'}),
  "cm-app-silver":freeze({ar:"كار ميت — فضي",en:"CarMate — App Silver",accent:'#c5d1dd',radius:12,face:'minimal',style:'signature'}),
  "cm-app-violet":freeze({ar:"كار ميت — بنفسجي التطبيق",en:"CarMate — App Violet",accent:'#b9b5ff',radius:14,face:'digital',style:'signature'}),
  "cm-aurora":freeze({ar:"كار ميت — شفق",en:"CarMate — Aurora",accent:'#9fb5f1',radius:24,face:'ring',style:'signature'}),
  "cm-blueprint":freeze({ar:"كار ميت — مخطط أزرق",en:"CarMate — Blueprint",accent:'#80ccff',radius:8,face:'digital',style:'signature'}),
  "cm-dark":freeze({ar:"كار ميت — داكن",en:"CarMate — Dark",accent:'#8ec6fa',radius:18,face:'ring',style:'signature'}),
  "cm-ember":freeze({ar:"كار ميت — جمر",en:"CarMate — Ember",accent:'#ffb58b',radius:16,face:'analog',style:'signature'}),
  "cm-forest":freeze({ar:"كار ميت — غابة",en:"CarMate — Forest",accent:'#b1e3a1',radius:16,face:'analog',style:'signature'}),
  "cm-lagoon":freeze({ar:"كار ميت — بحيرة",en:"CarMate — Lagoon",accent:'#6be4db',radius:20,face:'ring',style:'signature'}),
  "cm-light":freeze({ar:"كار ميت — فاتح",en:"CarMate — Light",accent:'#c9d9a0',radius:18,face:'analog',style:'signature'}),
  "cm-mint":freeze({ar:"كار ميت — نعناع",en:"CarMate — Mint",accent:'#9de6c3',radius:24,face:'ring',style:'signature'}),
  "cm-mono":freeze({ar:"كار ميت — أحادي",en:"CarMate — Mono",accent:'#d5d8df',radius:10,face:'minimal',style:'signature'}),
  "cm-ocean":freeze({ar:"كار ميت — محيط",en:"CarMate — Ocean",accent:'#69ddf4',radius:22,face:'ring',style:'signature'}),
  "cm-pearl":freeze({ar:"كار ميت — لؤلؤ",en:"CarMate — Pearl",accent:'#f3d4a4',radius:22,face:'analog',style:'signature'}),
  "cm-pitlane":freeze({ar:"كار ميت — حلبة",en:"CarMate — Pitlane",accent:'#c9eb72',radius:6,face:'linear',style:'signature'}),
  "cm-signal":freeze({ar:"كار ميت — إشارة",en:"CarMate — Signal",accent:'#ff8f9c',radius:8,face:'linear',style:'signature'}),
  "cm-stone":freeze({ar:"كار ميت — حجري",en:"CarMate — Stone",accent:'#bacbd2',radius:12,face:'minimal',style:'signature'}),
  "cm-summit":freeze({ar:"كار ميت — قمة",en:"CarMate — Summit",accent:'#90b9ff',radius:24,face:'ring',style:'signature'}),
  "cm-sunrise":freeze({ar:"كار ميت — شروق",en:"CarMate — Sunrise",accent:'#ffcbac',radius:20,face:'analog',style:'signature'}),
  "cm-terracotta":freeze({ar:"كار ميت — طيني",en:"CarMate — Terracotta",accent:'#f5c095',radius:18,face:'analog',style:'signature'}),
  "cm-violet":freeze({ar:"كار ميت — بنفسجي",en:"CarMate — Violet",accent:'#d5b1ff',radius:22,face:'ring',style:'signature'})});
 const palettes=freeze({
 'titanium-metal':freeze(['#322b3b','#423747','#dcd3d2','#f3ede7']),
 masar:freeze(['#0a1018','#17212b','#dce8e9','#f8f6f1']),
 circuit:freeze(['#0b1825','#122432','#e9f2f7','#f9fcff']),
 sirocco:freeze(['#142421','#24443d','#eadbbe','#f7ebd0']),
 'silver-light':freeze(['#182733','#243647','#dce4eb','#f3f6f9']),
 obsidian:freeze(["#151b22","#26323e","#e9e1db","#f9f5f0"]),
 'horizon-touring':freeze(['#0b2026','#18363c','#e3f2ef','#f7fcfa']),
 titanium:freeze(['#10151d','#232d38','#e1e8ef','#f7f9fc']),
 'neon-pulse':freeze(['#08091c','#191634','#eeebff','#fcfaff']),
 crystal:freeze(['#0b2540','#173f58','#dff5fc','#f6fdff']),
 'egyptian-gt':freeze(['#081d22','#113239','#f7ecd5','#fffbef']),
 signature:['#071322','#10243a','#f0f3f7','#ffffff'],
 luxury:['#11100e','#242019','#f5eee2','#fffaf1'],
 motorsport:['#0c1016','#1b2029','#edf0f4','#fbfcff'],
 future:['#04121b','#0c2230','#e9f5f6','#f6feff'],
 minimal:['#10151e','#1a222e','#edf1f2','#ffffff'],
 retro:['#1c1912','#322b20','#f4efdf','#fff9e9'],
  "cm-alpine":freeze(['#142632','#243c4c','#dee8ec','#eaf4f9']),
  "cm-amber":freeze(['#241610','#41261d','#f7ead8','#fff8ed']),
  "cm-app-amber":freeze(['#241910','#372412','#f5e9db','#fff7e9']),
  "cm-app-carmate":freeze(['#101317','#202c3b','#e4ebf2','#f7faff']),
  "cm-app-cockpit":freeze(['#14161b','#201e26','#e7e8ef','#f6f7fb']),
  "cm-app-copper":freeze(['#1f1c1a','#322723','#f1e7e0','#fff8f4']),
  "cm-app-emerald":freeze(['#0d221f','#172e29','#e3f1e8','#f1fcf5']),
  "cm-app-ice":freeze(['#132334','#243747','#e9ebec','#f5f6fb']),
  "cm-app-ivory":freeze(['#23231e','#38392e','#ededea','#f7f9f9']),
  "cm-app-lime":freeze(['#161814','#252e24','#e8edd8','#f5fae9']),
  "cm-app-rose":freeze(['#211d2f','#322433','#f1e3ec','#fff4fa']),
  "cm-app-ruby":freeze(['#191719','#241e23','#f4e4e5','#fff4f5']),
  "cm-app-silver":freeze(['#121416','#232a31','#e5e8ed','#f5f7fb']),
  "cm-app-violet":freeze(['#16202c','#242f3b','#e9e5f4','#faf7ff']),
  "cm-aurora":freeze(['#14191d','#2c354e','#e1e7f2','#f5f7ff']),
  "cm-blueprint":freeze(['#14283d','#1d385a','#dfebf6','#f3f9ff']),
  "cm-dark":freeze(['#0f192d','#1d2939','#e4e9f1','#f6f9ff']),
  "cm-ember":freeze(['#2f1c17','#4e2f27','#f6e5d8','#fff6ee']),
  "cm-forest":freeze(['#1c2f2b','#243c35','#dcebe2','#f1fbf4']),
  "cm-lagoon":freeze(['#10373a','#1a3f43','#dcefed','#f1fcfa']),
  "cm-light":freeze(['#222d2a','#39443e','#dee0d3','#e9eae0']),
  "cm-mint":freeze(['#192f29','#31483d','#d2e3d7','#dfece4']),
  "cm-mono":freeze(['#17191c','#24252a','#e4e6e9','#f7f8fa']),
  "cm-ocean":freeze(['#0c222b','#17485a','#dcecf4','#f1faff']),
  "cm-pearl":freeze(['#2d2720','#443b2e','#f2e8d8','#faeddb']),
  "cm-pitlane":freeze(['#101313','#29312f','#e3ebdf','#f4f8ed']),
  "cm-signal":freeze(['#180f11','#432126','#f4dfe3','#fff3f5']),
  "cm-stone":freeze(['#121618','#313639','#e1e7e9','#f5f9fa']),
  "cm-summit":freeze(['#0f131a','#1c2d4c','#e1e8f5','#f4f7ff']),
  "cm-sunrise":freeze(['#2d232f','#523947','#f4e6e6','#fff5f3']),
  "cm-terracotta":freeze(['#382820','#4b3930','#e6d0bd','#f2d8c0']),
  "cm-violet":freeze(['#2a1e3e','#3a284f','#ece4f9','#faf6ff'])
 });
 const lightAccents=freeze({
 'horizon-touring':'#126b58',
 masar:'#a13e23',circuit:'#a24104',sirocco:'#963c29','titanium-metal':'#59456b','silver-light':'#244b73', obsidian:'#88432e', titanium:'#314b63','neon-pulse':'#5c2197',crystal:'#03587a','egyptian-gt':'#824b0a',
  signature:'#1262b3',luxury:'#856018',motorsport:'#b02923',future:'#087485',minimal:'#505e77',retro:'#805814',
  ocean:'#125d93',emerald:'#116c4a',titanium:'#4d6578',amber:'#85590d',red:'#a92c31',graphite:'#52606e',sand:'#725629',
  "cm-alpine":'#185b83',
  "cm-amber":'#86500e',
  "cm-app-amber":'#815210',
  "cm-app-carmate":'#125c83',
  "cm-app-cockpit":'#9c322d',
  "cm-app-copper":'#80442e',
  "cm-app-emerald":'#116347',
  "cm-app-ice":'#245b9a',
  "cm-app-ivory":'#625719',
  "cm-app-lime":'#52690e',
  "cm-app-rose":'#8f356a',
  "cm-app-ruby":'#9e3048',
  "cm-app-silver":'#495968',
  "cm-app-violet":'#514995',
  "cm-aurora":'#3c5e9f',
  "cm-blueprint":'#1c5888',
  "cm-dark":'#1b5a93',
  "cm-ember":'#963e20',
  "cm-forest":'#34652c',
  "cm-lagoon":'#126666',
  "cm-light":'#566125',
  "cm-mint":'#24694f',
  "cm-mono":'#4b5360',
  "cm-ocean":'#125e7a',
  "cm-pearl":'#775121',
  "cm-pitlane":'#536c12',
  "cm-signal":'#9f3049',
  "cm-stone":'#475f6c',
  "cm-summit":'#315996',
  "cm-sunrise":'#8a4937',
  "cm-terracotta":'#84482b',
  "cm-violet":'#684097'
 });
 const modes=freeze(['automatic','light','dark-blue','amoled']), rpmFaces=freeze(['theme','ring','analog','digital','linear','minimal','motorcycle','dual','hud','luxury-analog','retro-analog']),
 speedometerNames=freeze({
  'track-sport':freeze(['Track Sport','Track Sport']),'pit-lane':freeze(['Pit Lane','Pit Lane']),'apex-gt':freeze(['Apex GT','Apex GT']),
  'light-arc':freeze(['Light Arc','Light Arc']),'road-sport':freeze(['Road Sport','Road Sport']),'blue-hud':freeze(['HUD أزرق','Blue HUD']),
  'pro-classic':freeze(['برو كلاسيكي','Pro Classic']),'pro-digital':freeze(['برو رقمي','Pro Digital']),'pro-sport':freeze(['برو رياضي','Pro Sport']),'pro-minimal':freeze(['برو بسيط','Pro Minimal']),
  titanium:freeze(['تيتانيوم','Titanium']),'neon-pulse':freeze(['نيون بالس','Neon Pulse']),crystal:freeze(['كريستال','Crystal']),'egyptian-gt':freeze(['إيجيبت GT','Egyptian GT']),
  classic:freeze(['الأصلي','Original']),hybrid:freeze(['رقمي وإبرة','Hybrid']),'sport-bar':freeze(['شريط رياضي','Sport Bar']),'legacy-digital':freeze(['رقمي أصلي','Original Digital'])
 }),
 gauges=freeze([...rpmFaces,...Object.keys(speedometerNames)]), clocks=freeze(['digital','analog','large','minimal','luxury','sport','retro','future','dual','vehicle']), layoutCompatibility=freeze({app:freeze(['original']),drive:freeze(['legacy','navigation','digital','hybrid','obsidian','silver-light','titanium-metal','focus']),autohome:freeze(['original','classic','smart','apps','minimal','carmate'])});
 const compositions=freeze({
  drive:freeze({
   circuit:freeze({layout:'hybrid',gauge:'theme',display:'dark-blue',digits:'arabic',clockFormat:'12',background:'none',wallDim:35}),
   sirocco:freeze({layout:'hybrid',gauge:'linear',display:'light',background:'none',vehicle:'sedan',view:'three-quarter',vehicleArt:'generic'}),
   'titanium-metal':freeze({layout:'titanium-metal',gauge:'theme',display:'light',background:'none',view:'three-quarter'}),
   'silver-light':freeze({layout:'silver-light',gauge:'theme',display:'light',background:'none',view:'side'}),
   obsidian:freeze({layout:'obsidian',gauge:'theme',background:'none',view:'three-quarter'}),
   'cm-aurora':freeze({layout:'navigation',gauge:'ring',background:'gradient'}),'cm-alpine':freeze({layout:'digital',gauge:'analog',background:'mountain'}),
   'cm-lagoon':freeze({layout:'hybrid',gauge:'ring',background:'horizon'}),'cm-app-copper':freeze({layout:'legacy',gauge:'analog',background:'carbon'}),
   'cm-app-carmate':freeze({layout:'navigation',gauge:'digital',background:'road'}),'cm-pitlane':freeze({layout:'focus',gauge:'linear',background:'road'}),
   'cm-app-rose':freeze({layout:'digital',gauge:'ring',background:'gradient'}),'cm-terracotta':freeze({layout:'hybrid',gauge:'analog',background:'mountain'}),
   titanium:freeze({layout:'hybrid',gauge:'theme',background:'carbon'}),'neon-pulse':freeze({layout:'hybrid',gauge:'theme',background:'ambient'}),
   crystal:freeze({layout:'hybrid',gauge:'theme',background:'none'}),'egyptian-gt':freeze({layout:'hybrid',gauge:'theme',background:'mountain'}),
   'horizon-touring':freeze({layout:'hybrid',gauge:'theme',background:'horizon'})
  }),
  autohome:freeze({
   masar:freeze({layout:'carmate',display:'dark-blue',gauge:'theme',digits:'western',clockFormat:'12',background:'none',wallDim:15}),
   circuit:freeze({layout:'carmate',clock:'digital',display:'dark-blue',digits:'arabic',clockFormat:'12',background:'none',wallDim:15}),
   sirocco:freeze({layout:'carmate',clock:'digital',display:'light',background:'none',vehicle:'sedan',view:'three-quarter',vehicleArt:'generic'}),
   'titanium-metal':freeze({layout:'carmate',clock:'large',display:'light',background:'none',view:'three-quarter'}),
   'silver-light':freeze({layout:'carmate',clock:'large',display:'light',background:'none',view:'side'}),
   obsidian:freeze({layout:'carmate',clock:'large',background:'none',view:'three-quarter'}),
   'cm-aurora':freeze({layout:'carmate',clock:'digital',background:'gradient'}),'cm-alpine':freeze({layout:'carmate',clock:'analog',background:'mountain'}),
   'cm-lagoon':freeze({layout:'carmate',clock:'dual',background:'horizon'}),'cm-app-copper':freeze({layout:'carmate',clock:'retro',background:'carbon'}),
   'cm-app-carmate':freeze({layout:'carmate',clock:'digital',background:'road'}),'cm-pitlane':freeze({layout:'carmate',clock:'sport',background:'road'}),
   'cm-app-rose':freeze({layout:'carmate',clock:'large',background:'gradient'}),'cm-terracotta':freeze({layout:'carmate',clock:'analog',background:'mountain'}),
   titanium:freeze({layout:'carmate',clock:'analog',background:'carbon'}),'neon-pulse':freeze({layout:'carmate',clock:'sport',background:'ambient'}),
   crystal:freeze({layout:'carmate',clock:'minimal',background:'none'}),'egyptian-gt':freeze({layout:'carmate',clock:'luxury',background:'mountain'}),
   'horizon-touring':freeze({layout:'carmate',clock:'dual',background:'horizon'})
  })
 });
 const composition=(surface,theme)=>Object.hasOwn(compositions,surface)&&Object.hasOwn(compositions[surface],theme)?compositions[surface][theme]:null;
 const variants=freeze({ocean:'#1676bb',emerald:'#16865c',titanium:'#8696a5',amber:'#be812a',red:'#d94343',graphite:'#697681',sand:'#a98759'});
 const vehicles=freeze({sedan:freeze({type:'car',ar:'سيدان',en:'Generic Sedan'}),hatchback:freeze({type:'car',ar:'هاتشباك',en:'Generic Hatchback'}),suv:freeze({type:'car',ar:'دفع رباعي',en:'Generic SUV'}),coupe:freeze({type:'car',ar:'كوبيه',en:'Generic Coupe'}),pickup:freeze({type:'car',ar:'بيك أب',en:'Generic Pickup'}),van:freeze({type:'car',ar:'فان',en:'Generic Van'}),wagon:freeze({type:'car',ar:'ستيشن',en:'Generic Wagon'}),scooter:freeze({type:'motorcycle',ar:'سكوتر',en:'Generic Scooter'}),motorcycle:freeze({type:'motorcycle',ar:'موتوسيكل',en:'Generic Motorcycle'}),sportbike:freeze({type:'motorcycle',ar:'موتوسيكل رياضي',en:'Generic Sport Bike'}),cruiser:freeze({type:'motorcycle',ar:'كروزر',en:'Generic Cruiser'}),adventure:freeze({type:'motorcycle',ar:'مغامرات',en:'Generic Adventure Bike'})});
 const productionViews=freeze({
  sedan:freeze(['side','three-quarter']),coupe:freeze(['side','three-quarter']),suv:freeze(['side','three-quarter']),
  hatchback:freeze(['side']),pickup:freeze(['side']),
  scooter:freeze(['three-quarter']),motorcycle:freeze(['three-quarter']),sportbike:freeze(['three-quarter']),cruiser:freeze(['three-quarter']),adventure:freeze(['three-quarter'])
 });
 function views(vehicle) {
  if(!own(vehicles,vehicle)) vehicle=defaults.vehicle;
  return productionViews[vehicle]?[...productionViews[vehicle]]:['side'];
 }
 const colors=freeze({white:'#e8edf2',black:'#32363b',silver:'#9aa7b5',blue:'#317ac2',red:'#c43e43',green:'#308268',sand:'#b39b78'});
 const backgrounds=freeze(['none','gradient','road','solid','carbon','horizon','mountain','grid','ambient','personal']), standbys=freeze(['digital','analog','vehicle','minimal','sport','scenic','weather','prayer','media']), performance=freeze(['balanced','high','performance']);
 const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 const pick=(a,k,f)=>a.includes(k)?k:f;
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x:{};
 const defaults=freeze({version:1,theme:'signature',display:'automatic',variant:'default',gauge:'theme',rpmFace:'theme',technicalFace:'arc',clock:'digital',vehicle:'sedan',color:'silver',view:'side',vehicleImage:'vector',clockFormat:'24',digits:'western',seconds:false,date:false,wallDim:35,background:'none',standby:'digital',performance:'balanced',surface:'app',layout:'original',reducedMotion:false});
 // Layout IDs only reopen existing designs and theme compositions, not selectable presets.
 const surfaces=freeze(Object.keys(layoutCompatibility));
 const acceptsLayout=(surface,id)=>own(layoutCompatibility,surface)&&layoutCompatibility[surface].includes(id);
 function normalize(raw){
  const x=object(raw),surface=surfaces.includes(x.surface)?x.surface:defaults.surface;
  return freeze({version:1,theme:own(themes,x.theme)&&(!autohomeThemes.includes(x.theme)||surface==='autohome')?x.theme:defaults.theme,display:pick(modes,x.display,defaults.display),variant:own(variants,x.variant)?x.variant:'default',gauge:pick(gauges,x.gauge,'theme'),rpmFace:pick(rpmFaces,x.rpmFace,'theme'),technicalFace:pick(['arc','bar','numeric','segment'],x.technicalFace,'arc'),clock:pick(clocks,x.clock,'digital'),vehicle:own(vehicles,x.vehicle)?x.vehicle:'sedan',color:own(colors,x.color)?x.color:'silver',view:pick(views(x.vehicle),x.view,'side'),vehicleImage:pick(['vector','personal'],x.vehicleImage,'vector'),clockFormat:pick(['12','24'],x.clockFormat,'24'),digits:pick(['western','arabic'],x.digits,'western'),seconds:x.seconds===true,date:x.date===true,wallDim:Number.isFinite(x.wallDim)?Math.max(0,Math.min(85,Math.round(x.wallDim))):35,background:pick(backgrounds,x.background,'none'),standby:pick(standbys,x.standby,'digital'),performance:pick(performance,x.performance,'balanced'),surface,layout:(acceptsLayout(surface,x.layout)?x.layout:layoutCompatibility[surface][0]),reducedMotion:x.reducedMotion===true,
   ...(pick(['system','serif','mono'],x.textFont,'system')!=='system'?{textFont:x.textFont}:{}),
   ...(pick(['compact','normal','large'],x.textScale,'normal')!=='normal'?{textScale:x.textScale}:{}),
   ...(pick(['theme','warm','cool'],x.textTone,'theme')!=='theme'?{textTone:x.textTone}:{}),
   ...(pick(['theme','crisp','round'],x.cardShape,'theme')!=='theme'?{cardShape:x.cardShape}:{}),
   ...(typeof x.wallpaperRef==='string'&&/^[a-f0-9-]{36}$/.test(x.wallpaperRef)?{wallpaperRef:x.wallpaperRef}:{}),
   ...(typeof x.vehiclePhotoRef==='string'&&/^[a-f0-9-]{36}$/.test(x.vehiclePhotoRef)?{vehiclePhotoRef:x.vehiclePhotoRef}:{}),
   ...(x.vehicleArt==='generic'?{vehicleArt:'generic'}:{}),
   ...(surface==='autohome'&&x.theme==='masar'&&x.masarRoad===false?{masarRoad:false}:{}),
   ...(surface==='autohome'&&x.theme==='masar'&&x.masarHeader==='compact'?{masarHeader:'compact'}:{}),
   ...(surface==='autohome'&&x.theme==='masar'&&typeof x.masarBackdrop==='string'&&/^#[0-9a-f]{6}$/i.test(x.masarBackdrop)?{masarBackdrop:x.masarBackdrop.toLowerCase()}:{})});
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
 const packages=freeze({luxury:freeze({theme:'titanium',gauge:'analog',clock:'analog',background:'gradient'}),sport:freeze({theme:'egyptian-gt',gauge:'linear',clock:'digital',background:'road'}),digital:freeze({theme:'neon-pulse',gauge:'digital',clock:'digital',background:'gradient'}),minimal:freeze({theme:'crystal',gauge:'minimal',clock:'large',background:'none',reducedMotion:true}),motorcycle:freeze({vehicle:'motorcycle',gauge:'motorcycle',clock:'digital'})});
 function applyPackage(current,id){if(!own(packages,id))throw Error('unknown-preset');return normalize({...normalize(current),...packages[id]})}
 function exportPreset(raw){const {wallpaperRef,vehiclePhotoRef,...appearance}=normalize(raw);return JSON.stringify({format:'tabloh-visual-preset',version:1,appearance})}
 function importPreset(raw){if(typeof raw!=='string'||raw.length>8192)throw Error('invalid-size');const x=JSON.parse(raw);if(x?.format!=='tabloh-visual-preset'||x.version!==1||x.appearance?.version!==1||typeof x.appearance!=='object'||Array.isArray(x.appearance))throw Error('unsupported-preset');return normalize(x.appearance)}
 return freeze({featured,experimental,autohomeThemes,themes,modes,gauges,rpmFaces,speedometerNames,clocks,surfaces,acceptsLayout,compositions,composition,vehicles,views,colors,variants,backgrounds,standbys,performance,defaults,normalize,resolve,store,packages,applyPackage,exportPreset,importPreset,key});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohDesignStudio=api;})(typeof globalThis==='object'?globalThis:this);
