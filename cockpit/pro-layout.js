/* One layout surface; all navigation, OBD, media and trip services remain owned by their existing modules. */
(function(root){'use strict';
 const KEY='3al-tabloh:pro-layout:v1';
 const CHANGE='tabloh-pro-layout-changed',GUARD='tabloh-pro-layout-editability';
 const orientations=new Set(['portrait','landscape']);
 const profiles=Object.freeze({
  legacy:Object.freeze({ar:'الواجهة الحالية',en:'Original interface',optional:Object.freeze([])}),
  navigation:Object.freeze({ar:'الملاحة',en:'Navigation',optional:Object.freeze(['trip','media','maintenance','prayer','weather'])}),
  digital:Object.freeze({ar:'العدادات الرقمية',en:'Digital',optional:Object.freeze(['obd','trip','media','maintenance','prayer','weather'])}),
  'titanium-metal':Object.freeze({ar:'تيتانيوم',en:'Titanium',optional:Object.freeze(['obd','trip','media','maintenance','prayer','weather'])}),
  'silver-light':Object.freeze({ar:'سيلفر لايت',en:'Silver Light',optional:Object.freeze(['obd','trip','media','maintenance','prayer','weather'])}),
  obsidian:Object.freeze({ar:'أوبسيديان',en:'Obsidian',optional:Object.freeze(['obd','trip','media','maintenance','prayer','weather'])}),
  hybrid:Object.freeze({ar:'متوازن',en:'Hybrid',optional:Object.freeze(['obd','trip','media','maintenance','prayer','weather'])}),
  'on-the-road':Object.freeze({ar:'عَ الطريق',en:'On the Road',optional:Object.freeze([])}),
  focus:Object.freeze({ar:'تركيز',en:'Focus',optional:Object.freeze([])})
 });
 const referenceThemes=new Set(['signature','luxury','motorsport','future','minimal','retro']);
 const identityThemes=new Set(['circuit','sirocco','titanium-metal','silver-light','obsidian','titanium','neon-pulse','crystal','egyptian-gt','horizon-touring']);
 const cardIds=Object.freeze(['trip','media','obd','maintenance','prayer','weather']);
 const presets={
  legacy:{order:[],cards:{},sizes:{}},
  navigation:{order:['trip','media','maintenance','prayer','weather'],cards:{trip:true,media:true},sizes:{trip:'medium',media:'medium'}},
  digital:{order:['obd','trip','media','maintenance','prayer','weather'],cards:{obd:true,trip:true,media:false},sizes:{obd:'wide',trip:'medium',media:'medium'}},
  'titanium-metal':{order:['trip','obd','media','maintenance','prayer','weather'],cards:{obd:true,trip:true},sizes:{obd:'medium',trip:'medium'}},
  'silver-light':{order:['obd','trip','media','maintenance','prayer','weather'],cards:{obd:true},sizes:{obd:'medium'}},
  obsidian:{order:['obd','trip','media','maintenance','prayer','weather'],cards:{obd:true},sizes:{obd:'medium'}},
  hybrid:{order:['obd','trip','media','maintenance','prayer','weather'],cards:{obd:true,trip:true,media:true},sizes:{obd:'medium',trip:'compact',media:'compact'}},
  focus:{order:[],cards:{},sizes:{}},'on-the-road':{order:[],cards:{},sizes:{}}
 };
 const toneIds=['navigation','speed','guidance','vehicle','companion',...cardIds];
 function cardColors(raw){return Object.fromEntries(toneIds.flatMap(id=>typeof raw?.[id]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[id])?[[id,raw[id].toLowerCase()]]:[]));}
 const gauges=Object.freeze(['theme','classic','hybrid','digital','sport-bar','track-sport','pit-lane','apex-gt','light-arc','road-sport','blue-hud','pro-classic','pro-digital','pro-sport','pro-minimal','titanium','neon-pulse','crystal','egyptian-gt']);
 const sizes=Object.freeze(['compact','medium','wide']),slots=Object.freeze(['auto','start','end']);
 function preset(layout='navigation'){
  if(!Object.hasOwn(profiles,layout))layout='navigation';
  const p=presets[layout];
  return {layout,side:layout==='obsidian'?'end':'start',order:[...p.order],cards:{trip:false,media:false,obd:false,maintenance:false,prayer:false,weather:false,...p.cards},
   sizes:{trip:'medium',media:'medium',obd:'medium',maintenance:'medium',prayer:'medium',weather:'medium',...p.sizes},slots:{trip:'auto',media:'auto',obd:'auto',maintenance:'auto',prayer:'auto',weather:'auto'},gauge:layout==='digital'?'pro-digital':layout==='focus'?'pro-minimal':null};
 }
 function normalize(value){
  const state=preset(value?.layout),allowed=profiles[state.layout].optional;
  if(['start','end'].includes(value?.side))state.side=value.side;
  if(Array.isArray(value?.order))state.order=[...new Set([...value.order.slice(0,12),...state.order].filter(id=>allowed.includes(id)))];
  for(const id of allowed){
   if(typeof value?.cards?.[id]==='boolean')state.cards[id]=value.cards[id];
   if(sizes.includes(value?.sizes?.[id]))state.sizes[id]=value.sizes[id];
   if(slots.includes(value?.slots?.[id]))state.slots[id]=value.slots[id];
  }
  if(value?.gauge===null||gauges.includes(value?.gauge))state.gauge=value.gauge;
  const colors=cardColors(value?.colors);
  if(Object.keys(colors).length)state.colors=colors;
  if(['map','speed'].includes(value?.emphasis))state.emphasis=value.emphasis;
  if(profiles[state.layout].optional.includes('trip')&&value?.vehicle){
   if(sizes.includes(value.vehicle.size)&&slots.includes(value.vehicle.slot))state.vehicle={size:value.vehicle.size,slot:value.vehicle.slot};
  }
  return state;
 }
 function visibility(value){
  const s=normalize(value),map=['legacy','navigation','hybrid','obsidian','silver-light','titanium-metal'].includes(s.layout);
  if(s.layout==='on-the-road')return ['navigation','speed','trip','guidance'];
  return ['speed',map?'navigation':'guidance',...s.order.filter(id=>s.cards[id])];
 }
 function roadPlan(state,{wide=false,available,guide=true,tiny=false}={}){
  const rows=[],heights=[],isWide=wide&&!tiny,withTrip=available?.includes('trip');
  if(isWide){
   rows.push(state.side==='end'?'"companion navigation"':'"navigation companion"','"rail rail"');
   heights.push('minmax(250px,1fr)','minmax(54px,auto)');
   if(guide){rows.push('"guidance guidance"');heights.push('auto');}
   if(withTrip){rows.push('"trip trip"');heights.push('auto');}
   const width=state.emphasis==='map'?24:state.emphasis==='speed'?32:29;
   const panel='minmax(138px,'+width+'%)',map='minmax(0,1fr)';
   return {columns:state.side==='end'?panel+' '+map:map+' '+panel,areas:rows.join(' '),tracks:heights.join(' ')};
  }
  rows.push('"navigation"','"companion"','"rail"');heights.push('minmax(max(320px,70svh),1fr)','minmax(52px,auto)','minmax(50px,auto)');
  if(guide){rows.push('"guidance"');heights.push('auto');}
  // Keep the trip's 44px actions intact below the map, even on a short phone.
  // The existing stage scrolls independently of the permanent dock.
  if(withTrip){rows.push('"trip"');heights.push('minmax(48px,auto)');}
  return {columns:'minmax(0,1fr)',areas:rows.join(' '),tracks:heights.join(' ')};
 }
 const fill=(name,n)=>Array(n).fill(name);
 function plan(value,{wide=false,available,guide=true,tiny=false,referenceVehicle=false,short=false,narrow=false,mirrored=false}={}){
  const s=normalize(value);
  if(s.layout==='on-the-road')return roadPlan(s,{wide,available,guide,tiny});
  const columns=s.layout==='navigation'||s.layout==='digital'?5:4;
  const rows=[],tracks=[];
  const entire=id=>fill(id,columns);
  const push=(row,height)=>{rows.push(row);tracks.push(height)};
  const pair=(a,n,b)=>s.side==='start'?[...fill(a,n),...fill(b,columns-n)]:[...fill(b,columns-n),...fill(a,n)];
  const map=['navigation','hybrid','obsidian','silver-light','titanium-metal'].includes(s.layout);
  const first=s.layout==='navigation'?(s.emphasis==='map'?4:3):s.layout==='digital'?3:s.emphasis==='map'?3:2;
  if(wide&&s.layout==='titanium-metal'){
   const enabled=s.order.filter(id=>s.cards[id]&&(!available||available.includes(id)));
   const main=enabled.slice(0,2),extra=enabled.slice(2);
   const cards=main.length===2?[main[0],'cluster',main[1]]:main.length===1?['cluster',main[0]]:['cluster'];
   if(s.side==='end')cards.reverse();
   for(const id of main){
    const at=cards.indexOf(id);
    if(s.slots[id]==='start'&&at>0){cards.splice(at,1);cards.unshift(id)}
    else if(s.slots[id]==='end'&&at<cards.length-1){cards.splice(at,1);cards.push(id)}
   }
   const count=cards.length,areas=['"'+fill('navigation',count).join(' ')+'"','"'+cards.join(' ')+'"'];
   const height=s.emphasis==='speed'?164:s.emphasis==='map'?120:138;
   const heights=['minmax(0,'+(s.emphasis==='speed'?1.08:1.35)+'fr)','minmax(0,'+(height/138)+'fr)'];
   for(const id of extra){areas.push('"'+fill(id,count).join(' ')+'"');heights.push('minmax(0,'+({compact:.34,medium:.46,wide:.58}[s.sizes[id]])+'fr)')}
   const widths=cards.map(id=>'minmax(0,'+(id==='cluster'?(s.emphasis==='speed'?1.35:1):{compact:.82,medium:1.15,wide:1.55}[s.sizes[id]])+'fr)');
   return {columns:widths.join(' '),areas:areas.join(' '),tracks:heights.join(' ')};
  }
  if(wide&&['obsidian','silver-light'].includes(s.layout)){
   const r=(side,cell)=>side==='start'?'"navigation '+cell+'"':'"'+cell+' navigation"';
   const mapWidth=s.layout==='silver-light'?(s.emphasis==='map'?77:s.emphasis==='speed'?61:72):(s.emphasis==='map'?73:s.emphasis==='speed'?58:66);
   const weight='minmax(0,'+mapWidth+'fr)',rail='repeat(2,minmax(76px,'+((100-mapWidth)/2)+'fr))';
   const side=mirrored?(s.side==='start'?'end':'start'):s.side;
   const areas=[r(side,'cluster cluster')],heights=['minmax(130px,1fr)'];
   for(const id of s.order){
    if(!s.cards[id]||(available&&!available.includes(id)))continue;
    const act=Math.max(id==='media'?88:68,{compact:68,medium:102,wide:128}[s.sizes[id]]);
    const slot=s.sizes[id]!=='compact'||id==='trip'?id+' '+id:s.slots[id]==='end'?'. '+id:id+' .';
    areas.push(r(side,slot));heights.push('minmax('+act+'px,auto)');
   }
   return {columns:side==='start'?weight+' '+rail:rail+' '+weight,areas:areas.join(' '),tracks:heights.join(' ')};
  }
  if(wide&&s.layout==='navigation'){
   // The map spans the stack instead of getting one short row above media.
   push(pair('navigation',first,'cluster'),s.emphasis==='speed'?'minmax(160px,1.35fr)':'minmax(100px,1fr)');
   for(const id of s.order){
    if(!s.cards[id]||(available&&!available.includes(id)))continue;
    const zone=columns-first;
    const span=id==='trip'||s.sizes[id]!=='compact'?zone:Math.max(1,zone-1);
    const pad=zone-span;
    const tile=s.slots[id]==='end'?[...fill('.',pad),...fill(id,span)]:[...fill(id,span),...fill('.',pad)];
    push(s.side==='start'?[...fill('navigation',first),...tile]:[...tile,...fill('navigation',first)],
      'minmax('+ (id==='trip'?'44px':s.sizes[id]==='wide'?'120px':id==='media'?'88px':'104px') +',auto)');

   }
   return {columns:'repeat('+columns+',minmax(0,1fr))',areas:rows.map(r=>'"'+r.join(' ')+'"').join(' '),tracks:tracks.join(' ')};
  }
  const fullVehicle=referenceVehicle&&s.layout==='digital'&&s.cards.trip&&available?.includes('vehicle');
  if(wide){
   push(map?pair('navigation',first,'cluster'):guide?pair('cluster',first,'guidance'):entire('cluster'),
    s.layout==='focus'?'minmax(140px,1fr)':fullVehicle?(short?'minmax(145px,1fr)':'minmax(254px,1fr)'):'minmax(112px,1fr)');
  }else{
   if(map)push(entire('navigation'),s.layout==='titanium-metal'?(s.emphasis==='speed'?'minmax(0,1.75fr)':'minmax(0,2.8fr)'):['obsidian','silver-light'].includes(s.layout)?(s.emphasis==='speed'?'minmax(200px,1fr)':'minmax(max(230px,54svh),1fr)'):s.emphasis==='map'?'minmax(220px,2fr)':'minmax(170px,1.45fr)');
   push(entire('cluster'),s.layout==='titanium-metal'?(s.emphasis==='speed'?'minmax(0,1.6fr)':'minmax(0,1fr)'):s.emphasis==='speed'?'minmax(150px,1fr)':s.layout==='navigation'?'minmax(96px,.55fr)':s.layout==='hybrid'?'minmax(112px,.8fr)':fullVehicle?(narrow?'minmax(238px,1.4fr)':'minmax(320px,1.4fr)'):'minmax(170px,1.4fr)');
   if(fullVehicle)push(entire('vehicle'),'minmax(88px,auto)');
   if(!map&&guide)push(entire('guidance'),fullVehicle?'minmax(48px,auto)':'minmax(72px,.65fr)');
  }
  if(wide&&fullVehicle)push(entire('vehicle'),'minmax(78px,auto)');
  let row=entire('.'),capacity=0;
  const flush=()=>{if(capacity)push(row,s.layout==='titanium-metal'?(row.includes('trip')?'minmax(44px,.45fr)':'minmax(0,.48fr)'):'minmax(max-content,auto)');row=entire('.');capacity=0};
  const secondary=wide&&!fullVehicle&&available?.includes('vehicle')&&['digital','hybrid'].includes(s.layout)
   ?s.order.flatMap(id=>id==='trip'?['trip','vehicle']:[id]):s.order;
  for(const id of secondary){
   const setting=id==='vehicle'?'trip':id;
   if(!s.cards[setting]||(available&&!available.includes(id)))continue;
   const size=id==='vehicle'?s.vehicle?.size:s.sizes[id];
   let span=id==='vehicle'&&!size?Math.floor(columns/2):size==='wide'?columns:size==='medium'?Math.ceil(columns/2):1;
   // Keep touch targets readable on a narrow phone. The trip bar contains three controls.
   if(!wide&&id==='trip')span=columns;
   if(!wide&&['obd','media','maintenance','prayer','weather'].includes(id))span=tiny?columns:Math.max(span,Math.ceil(columns/2));
   const pref=id==='vehicle'?(s.vehicle?.slot||'auto'):s.slots[id],edge=pref==='start'?0:pref==='end'?columns-span:null;
   const empty=i=>row.slice(i,i+span).every(name=>name==='.');
   const find=()=>{for(let i=0;i<=columns-span;i++)if(empty(i))return i;return -1;};
   let at=edge??find();
   if(at<0||!empty(at)){flush();at=edge??0;}
   row.fill(id,at,at+span);capacity+=span;
   if(capacity===columns)flush();
  }
  flush();
  return {columns:'repeat('+columns+',minmax(0,1fr))',areas:rows.map(r=>'"'+r.join(' ')+'"').join(' '),tracks:tracks.join(' ')};
 }
 // Keep the same grid areas, but fit their tracks to the dashboard viewport.
 function fitDashboardTracks(template,{wide=false,emphasis=null}={}){
  const rows=template.areas.match(/"[^"]+"/g)||[];
  const tracks=template.tracks.match(/minmax\((?:[^()]|\([^()]*\))*\)|[^\s]+/g)||[];
  return rows.map((row,i)=>{
   const roles=row.slice(1,-1).trim().split(/\s+/);
   const track=tracks[i]||'';
   const base=Number(track.match(/([\d.]+)fr/)?.[1])||null;
   const pixels=Number(track.match(/(\d+)px/)?.[1])||0;
   if(roles.every(id=>id==='navigation'))
    return 'minmax(0,'+(wide?Math.max(1.15,base||0):emphasis==='speed'?2.05:Math.max(2.8,base||0))+'fr)';
   if(roles.includes('cluster'))return 'minmax('+(roles.includes('trip')?'min(44px,13dvh)':'0')+','+(emphasis==='speed'?1.6:wide?Math.max(1,base||0):1.0)+'fr)';
   if(roles.includes('rail')||roles.includes('trip')||roles.includes('companion')||roles.includes('guidance'))
    return 'minmax(min(44px,13dvh),'+Math.min(.75,Math.max(.38,pixels/160))+'fr)';
   return 'minmax(0,'+Math.min(.82,Math.max(.35,base||pixels/160||.48))+'fr)';
  }).join(' ');
 }
 function editingAllowed({hidden=false,safety=false,active=false,unresolvedMotion=false,readings={}}={},now=Date.now()){
  if(hidden||safety)return false;
  const fresh=Object.values(readings).filter(r=>Number.isFinite(r?.timestamp)&&r.timestamp<=now&&now-r.timestamp<=(r.source==='obd'?3500:5000)&&
   Number.isFinite(r.kmh)&&r.kmh>=0&&r.kmh<=360);
  if(fresh.some(v=>v.kmh>0))return false;
  return fresh.some(v=>v.kmh===0)||(!active&&!unresolvedMotion);
 }
 if(typeof module==='object'&&module.exports)module.exports={profiles,preset,normalize,visibility,plan,fitDashboardTracks,editingAllowed,cardColors};
 const doc=root.document;
 if(!doc)return;
 let stage=null,selected='legacy',saved={},identitySaved={},oriented={},navActive=false,tripActive=false,unresolvedMotion=false;
 let lastGuard=null,lastBoardGuard=null,refreshQueued=false,childrenObserver,slotObserver;
 const readings=Object.create(null);
 try{
  const raw=JSON.parse(root.localStorage.getItem(KEY)||'null');
  for(const id of Object.keys(profiles))if(raw?.profiles?.[id])saved[id]=normalize({...raw.profiles[id],layout:id});
  for(const theme of identityThemes)for(const id of Object.keys(profiles))if(raw?.identities?.[theme]?.[id])(identitySaved[theme]??={})[id]=normalize({...raw.identities[theme][id],layout:id});
  for(const scope of ['legacy',...identityThemes])for(const id of Object.keys(profiles))for(const orientation of orientations){
   const value=raw?.oriented?.[scope]?.[id]?.[orientation];
   if(value&&typeof value==='object')((oriented[scope]??={})[id]??={})[orientation]=normalize({...value,layout:id});
  }
  if(Object.hasOwn(profiles,raw?.selected))selected=raw.selected;
 }catch{}
 const physicalOrientation=()=>root.matchMedia?.('(orientation: portrait)').matches?'portrait':'landscape';
 function getState(layout,orientation=physicalOrientation()){
  const pro=root.TablohAppearanceRuntime?.current('drive');
  const id=layout??(selected==='on-the-road'?selected:pro?.appearance.layout??selected);
  const theme=pro?.appearance.theme, scoped=identityThemes.has(theme)&&(id===pro?.appearance.layout||id==='on-the-road');
  const base=(scoped?identitySaved[theme]?.[id]:null)||(scoped&&['obsidian','silver-light','titanium-metal'].includes(id)?{layout:id}:saved[id])||{layout:id};
  const override=oriented[scoped?theme:'legacy']?.[id]?.[orientation];
  // Only card arrangement and map side vary by orientation. Gauge ownership stays unchanged.
  return normalize(override?{...base,order:override.order,cards:override.cards,sizes:override.sizes,slots:override.slots,side:override.side,colors:override.colors,emphasis:override.emphasis,vehicle:override.vehicle}:base);
 }
 function canEdit(){
  return doc.body?.dataset.runtime==='drive'&&editingAllowed({hidden:doc.hidden,safety:doc.body.dataset.drivingSafety==='active',active:navActive||tripActive,unresolvedMotion,readings});
 }
 function canEditBoard(){return canEdit()&&!navActive&&!tripActive;}
 function guardChanged(){
  const allowed=canEdit(),boardAllowed=allowed&&!navActive&&!tripActive;
  if(lastGuard===allowed&&lastBoardGuard===boardAllowed)return;
  lastGuard=allowed;lastBoardGuard=boardAllowed;
  doc.dispatchEvent(new root.CustomEvent(GUARD,{detail:{allowed,boardAllowed}}));
 }
 const by=(command)=>stage?.querySelector(command);
 function tone(node,color){
  if(!node)return;
  node.toggleAttribute('data-custom-card-tone',!!color);
  if(color)node.style?.setProperty('--custom-card-tone',color);else node.style?.removeProperty('--custom-card-tone');
 }
 function updateGeometry(){
  if(!stage)return;
  const state=getState();
  for(const el of stage.querySelectorAll?.('[data-custom-card-tone]:not(.on-road-card,.on-road-speed)')||[])tone(el,null);
  if(state.layout==='legacy'){
   root.TablohDriveDeck?.mount(stage,null,null,false);
   stage.removeAttribute('data-pro-layout-stage');
   stage.removeAttribute('data-pro-has-portrait-trip');
   stage.removeAttribute('data-pro-reference-vehicle');
   for(const child of stage.children){child.removeAttribute('data-pro-suppressed');child.removeAttribute('data-pro-card-size');}
   return;
  }
  const nodes={
   navigation:by('.auto-nav'),speed:by('.auto-cluster'),media:by('.auto-media'),
   obd:by('[data-pro-zone="obd"],[data-pro-slot="obd"]'),
   guidance:by('[data-pro-zone="guidance"],[data-pro-slot="guidance"]'),
   wideTrip:by('.precision-trip'),narrowTrip:by('.portrait-trip-bar'),
   vehicle:by('.auto-vehicle'),maintenance:by('[data-pro-zone=maintenance]'),prayer:by('[data-pro-zone=prayer]'),weather:by('[data-pro-zone=weather]')
  };
  for(const [id,node] of Object.entries(nodes))tone(node,state.colors?.[id==='wideTrip'||id==='narrowTrip'?'trip':id]);
  const visible=visibility(state);
  function suppress(node,hide){if(node)node.toggleAttribute('data-pro-suppressed',hide);}
  for(const k of ['navigation','speed','media','obd','guidance','maintenance','prayer','weather'])suppress(nodes[k],!visible.includes(k)||(k==='speed'&&state.layout==='on-the-road'));
  suppress(nodes.wideTrip,!visible.includes('trip'));suppress(nodes.narrowTrip,!visible.includes('trip'));
  suppress(nodes.vehicle,!state.cards.trip||!['digital','hybrid'].includes(state.layout));
  for(const [kind,node] of [['media',nodes.media],['obd',nodes.obd],['trip',nodes.wideTrip],['trip',nodes.narrowTrip]])
   if(node)node.dataset.proCardSize=state.sizes[kind];
  for(const id of ['maintenance','prayer','weather'])if(nodes[id])nodes[id].dataset.proCardSize=state.sizes[id];
  if(nodes.vehicle){if(state.vehicle)nodes.vehicle.dataset.proCardSize=state.vehicle.size;else nodes.vehicle.removeAttribute('data-pro-card-size');}
  stage.toggleAttribute('data-pro-has-portrait-trip',!!nodes.narrowTrip);
  const available=cardIds.filter(k=>k==='trip'?!!(nodes.wideTrip||nodes.narrowTrip):!!nodes[k]&&!nodes[k].hidden);
  if(nodes.vehicle&&!nodes.vehicle.hidden)available.push('vehicle');
  const theme=root.TablohAppearanceRuntime?.current('drive')?.appearance.theme;
  const referenceVehicle=state.layout==='digital'&&state.cards.trip&&referenceThemes.has(theme)&&available.includes('vehicle');
  stage.toggleAttribute('data-pro-reference-vehicle',referenceVehicle);
  for(const [name,wide] of [['wide',true],['narrow',false]]){
   const template=plan(state,{wide,available,referenceVehicle,mirrored:doc.documentElement?.lang?.startsWith('ar')===true,short:(doc.documentElement?.clientHeight||root.innerHeight)<=430,narrow:(doc.documentElement?.clientWidth||root.innerWidth)<=360,tiny:(doc.documentElement?.clientWidth||root.innerWidth)<440,guide:!!nodes.guidance&&!nodes.guidance.hidden});
   stage.style.setProperty('--pro-'+name+'-columns',template.columns);
   stage.style.setProperty('--pro-'+name+'-areas',template.areas);
   stage.style.setProperty('--pro-'+name+'-rows',template.tracks);
   stage.style.setProperty('--pro-'+name+'-fit-rows',fitDashboardTracks(template,{wide,emphasis:state.emphasis}));
  }
  const {colors:unusedColors,...geometry}=state;
  const defaultHybrid=state.layout==='hybrid'&&JSON.stringify(geometry)===JSON.stringify(preset('hybrid'));
  const autoGauge=root.TablohAppearanceRuntime?.current('drive')?.appearance.gauge==='theme';
  root.TablohDriveDeck?.mount(stage,nodes,theme,defaultHybrid&&!root.TablohDriveThemeBoard?.takesDeck?.(),autoGauge);
  if(slotObserver){
   slotObserver.disconnect();
   for(const n of [nodes.guidance,nodes.obd])if(n)slotObserver.observe(n,{attributes:true,attributeFilter:['hidden']});
  }
 }
 function scheduleGeometry(){
  if(refreshQueued)return;
  refreshQueued=true;root.queueMicrotask(()=>{refreshQueued=false;updateGeometry()});
 }
 function apply(){
  if(!stage)return false;
  const state=getState(),visible=visibility(state),mapVisible=visible.includes('navigation');
  doc.body.dataset.proProfile=state.layout;
  if(state.layout==='legacy')delete doc.body.dataset.proLayout;
  else doc.body.dataset.proLayout=state.layout;
  doc.body.dataset.proMapVisible=String(mapVisible);
  if(state.layout!=='legacy')stage.dataset.proLayoutStage='';
  updateGeometry();
  doc.dispatchEvent(new root.CustomEvent(CHANGE,{detail:{...state,visible,mapVisible}}));
  return true;
 }
 function persist(state,changeGauge=false,orientation=null,frameStates=null){
  if(!canEdit()||!stage)return false;
  const R=root.TablohAppearanceRuntime,active=R?.current('drive'),theme=active?.appearance.theme;
  const scoped=identityThemes.has(theme)&&(active.appearance.layout===state.layout||state.layout==='on-the-road');
  const scope=scoped?theme:'legacy',layout=state.layout;
  const base=orientation?normalize({...getState(layout,null),...(changeGauge?{gauge:state.gauge}:{})}):state;
  const next=scoped?saved:{...saved,[layout]:base},nextIdentities=scoped?{...identitySaved,[theme]:{...identitySaved[theme],[layout]:base}}:identitySaved;
  const nextOriented=orientation?{...oriented,[scope]:{...oriented[scope],[layout]:{...oriented[scope]?.[layout],...(frameStates||{[orientation]:state})}}}:oriented;
  const editActiveGauge=changeGauge&&state.gauge!==null&&active?.appearance.layout===state.layout;
  try{
   const previous=root.localStorage.getItem(KEY);
   root.localStorage.setItem(KEY,JSON.stringify({selected:state.layout,profiles:next,identities:nextIdentities,oriented:nextOriented}));
   if(editActiveGauge&&!R.changeDriveGauge(state.gauge)){
    if(previous===null)root.localStorage.removeItem(KEY);else root.localStorage.setItem(KEY,previous);
    return false;
   }
  }catch{return false;}
  saved=next;identitySaved=nextIdentities;oriented=nextOriented;selected=state.layout;
  if(editActiveGauge)doc.dispatchEvent(new root.CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'drive'}}));
  // The Road override changes only the arrangement, not the saved Studio palette.
  const studio=root.TablohAppearanceRuntime?.current('drive');
  if(studio&&state.layout!=='on-the-road'&&state.layout!==studio.appearance.layout){
   if(!root.TablohAppearanceRuntime.deactivate('drive'))return false;
   doc.dispatchEvent(new root.CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'drive'}}));
  }
  return apply();
 }
 function update(patch={},orientation=null){
  if(!patch||typeof patch!=='object'||(patch.layout!==undefined&&!Object.hasOwn(profiles,patch.layout)))return false;
  if(orientation!==null&&!orientations.has(orientation))return false;
  const previous=getState(patch.layout,orientation);
  return persist(normalize({...previous,...patch,cards:{...previous.cards,...patch.cards},sizes:{...previous.sizes,...patch.sizes},
   slots:{...previous.slots,...patch.slots},colors:patch.colors??previous.colors}),patch.gaugeEdited===true,orientation);
 }
 function updateOrientations(frames,current,gaugeEdited=false){
  if(!canEditBoard()||!orientations.has(current)||!frames?.[current]||!Object.hasOwn(profiles,frames[current].layout))return false;
  const layout=frames[current].layout,normalized={};
  for(const [key,value] of Object.entries(frames)){
   if(!orientations.has(key)||!value||value.layout!==layout)return false;
   normalized[key]=normalize(value);
  }
  return persist(normalized[current],gaugeEdited,current,normalized);
 }
 function reset(){return persist(preset(getState().layout));}
 root.TablohCockpitLayout=Object.freeze({profiles,gauges,sizes,slots,preset,getState,update,updateOrientations,reset,canEdit,refreshBoardGeometry:scheduleGeometry,canEditBoard,boardBusy:()=>navActive||tripActive,visibility,plan});
 root.addEventListener('tabloh-speed-reading',event=>{
  const r=event.detail,now=Date.now();
  if(!r||!['gps','obd'].includes(r.source))return;
  const producer=typeof r.producer==='string'?r.producer.slice(0,48):'default';
  const id=r.source+':'+producer;
  if(!Number.isFinite(r.kmh)||!Number.isFinite(r.timestamp)||r.timestamp>now||r.kmh<0||r.kmh>360)delete readings[id];
  else if(!readings[id]||r.timestamp>=readings[id].timestamp)readings[id]={source:r.source,kmh:r.kmh,timestamp:r.timestamp};
  if(!editingAllowed({active:true,readings},now)){
   if(Object.values(readings).some(v=>v.kmh>0&&now-v.timestamp<=(v.source==='obd'?3500:5000)))unresolvedMotion=true;
  }else unresolvedMotion=false;
  guardChanged();
 });
 root.addEventListener('tabloh-speed',guardChanged);
 root.addEventListener('resize',scheduleGeometry);
 root.addEventListener('tabloh-drive-navigation-summary',event=>{
  navActive=['guidance','waiting','rerouting'].includes(event.detail?.phase);guardChanged();
 });
 root.addEventListener('tabloh-trip-summary',event=>{
  if(event.detail?.phase){tripActive=['running','paused'].includes(event.detail.phase);guardChanged();}
 });
 doc.addEventListener('visibilitychange',()=>{
  if(doc.hidden)for(const k of Object.keys(readings))delete readings[k];
  guardChanged();
 });
 function mount(){
  if(stage||doc.body?.dataset.runtime!=='drive')return;
  stage=doc.querySelector('.auto-stage');if(!stage)return;
  if(typeof root.MutationObserver==='function'){
   childrenObserver=new root.MutationObserver(scheduleGeometry);
   childrenObserver.observe(stage,{childList:true});
   slotObserver=new root.MutationObserver(scheduleGeometry);
   // The legacy safety switch also participates in the gate and can close the editor.
   new root.MutationObserver(guardChanged).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']});
  }
  apply();guardChanged();
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>root.queueMicrotask(mount),{once:true});
 else root.queueMicrotask(mount);
 doc.addEventListener('tabloh-p7-appearance-changed',e=>{if(e.detail?.surface==='drive'&&(canEdit()||root.TablohAppearanceRuntime?.isRestoring?.()))apply()});
 doc.addEventListener('tabloh-cockpit-ready',mount);
 doc.addEventListener('tabloh-cockpit-visible',mount);
})(typeof globalThis!=='undefined'?globalThis:this);
