'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../cockpit/navigation-core.js');
const point=(i,j=0)=>[31+i*.001,30+j*.001],coords=[point(0),point(1),point(2),point(2,1),point(3,1)];
const scenario={distance:450,duration:160,geometry:{type:'LineString',coordinates:coords},legs:[{steps:[
 {name:'Start Road',distance:190,maneuver:{type:'depart',location:coords[0]}},
 {name:'First Turn',distance:110,maneuver:{type:'turn',modifier:'left',location:coords[2]}},
 {name:'Last Turn',distance:100,maneuver:{type:'turn',modifier:'right',location:coords[3]}},
 {name:'',distance:0,maneuver:{type:'arrive',location:coords.at(-1)}}
]}]};
test('next instruction uses remaining road distance and a sparse fix cannot strand the old maneuver',()=>{
 const r=core.route(scenario);const p=core.upcoming(r,point(1));
 assert.equal(p.step.name,'First Turn');assert.ok(p.metersToTurn>90);assert.equal(p.stage,'advance');
 const now=core.upcoming(r,[31.0019,30],{along:p.along,lastPoint:point(1),stepIndex:p.index});
 assert.equal(now.stage,'now');assert.equal(now.step.name,'First Turn');
 const passed=core.upcoming(r,[31.002,30.0003],{along:now.along,lastPoint:[31.0019,30],stepIndex:now.index});
 assert.equal(passed.step.name,'Last Turn');assert.equal(passed.stage,'advance');
 const passBoth=core.upcoming(r,[31.0024,30.001]);assert.equal(passBoth.step.maneuver.type,'arrive');assert.equal(passBoth.arrived,false);
});
test('a later crossing does not advance past the expected turn or announce arrival early',()=>{
 const triangle=[point(0),point(3),point(3,2),point(0,2),point(0)];
 const actual=core.route({distance:1000,duration:180,geometry:{type:'LineString',coordinates:triangle},legs:[{steps:[
  {maneuver:{type:'depart',location:triangle[0]}}, {maneuver:{type:'turn',modifier:'left',location:triangle[1]}},
  {maneuver:{type:'arrive',location:triangle.at(-1)}}
 ]}]});
 const begin=core.upcoming(actual,trapezoidPoint(0.01),{along:0,lastPoint:triangle[0]});
 assert.equal(begin.step.maneuver.type,'turn');assert.equal(begin.arrived,false);
 const end=core.upcoming(actual,triangle[0],{along:actual.length-30,lastPoint:[31,30.00027],stepIndex:2});
 assert.equal(end.arrived,true);
 function trapezoidPoint(x){return [31,30+x*.001]}
});
test('deviation suspends live instructions instead of commanding a misleading turn',()=>{
 const r=core.route(scenario),initial=core.upcoming(r,point(1));const deviation=core.upcoming(r,point(2,3),{along:initial.along,lastPoint:point(1),stepIndex:initial.index});
 assert.equal(deviation.offRoute,true);assert.equal(deviation.stage,undefined);
});
// A small DOM fixture for the same navigation handlers used by the browser.
// Keep reparenting and document-fragment behavior so settings moves are observable.
class Element{
 constructor(tag='div',nodeType=1){
  this.tagName=tag.toUpperCase();this.nodeType=nodeType;this.parentNode=null;
  this.children=[];this.handlers=new Map();this.dataset={};this.style={setProperty(k,v){this[k]=v}};this.attributes={};
  this.value='';this.checked=false;this.textContent='';
  const classes=new Set();
  this.classList={add:(...x)=>x.forEach(y=>classes.add(y)),remove:(...x)=>x.forEach(y=>classes.delete(y)),contains:x=>classes.has(x),toggle:(x,force)=>{const next=force??!classes.has(x);next?classes.add(x):classes.delete(x);return next}};
 }
 setAttribute(key,value){this.attributes[key]=String(value);if(key==='hidden')this.hidden=true}
 getAttribute(key){return this.attributes[key]??null}
 hasAttribute(key){return Object.hasOwn(this.attributes,key)}
 removeAttribute(key){delete this.attributes[key];if(key==='hidden')this.hidden=false}
 append(...children){for(const child of children)this.insertBefore(child,null)}
 prepend(...children){for(const child of children)this.insertBefore(child,this.children[0]??null)}
 insertBefore(child,ref){
  if(child===ref)return child;
  if(child?.nodeType===11){for(const nested of [...child.children])this.insertBefore(nested,ref);return child}
  if(child instanceof Element){child.remove();child.parentNode=this}
  const index=ref===null?this.children.length:this.children.indexOf(ref);
  if(index<0)throw Error('Reference not in fixture parent');
  this.children.splice(index,0,child);return child;
 }
 before(...nodes){for(const node of nodes)this.parentNode?.insertBefore(node,this)}
 remove(){if(this.parentNode){const p=this.parentNode;p.children.splice(p.children.indexOf(this),1);this.parentNode=null}}
 replaceChildren(...children){for(const child of [...this.children])if(child instanceof Element)child.remove();this.children=[];this.append(...children)}
 addEventListener(event,fn){this.handlers.set(event,fn)}
 dispatchEvent(event){this.handlers.get(event.type)?.(event)}
 cloneNode(deep=false){const result=new Element(this.tagName);result.value=this.value;result.textContent=this.textContent;if(deep)result.append(...this.children.map(x=>x instanceof Element?x.cloneNode(true):x));return result}
 querySelector(selector){
  const direct=selector.startsWith(':scope>'),spec=direct?selector.slice(7):selector;
  const tag=spec.replace(':not([hidden])','').toUpperCase();
  for(const child of this.children){
   if(!(child instanceof Element))continue;
   if(child.tagName===tag&&(!spec.includes(':not([hidden])')||!child.hidden))return child;
   if(!direct){const nested=child.querySelector(selector);if(nested)return nested}
  }
  return null;
 }
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent({type:'close'})}
 focus(){}
 closest(selector){
  for(let n=this;n;n=n.parentNode){
   if(selector.split(',').some(s=>s.startsWith('[')&&n.hasAttribute?.(s.slice(1,-1))))return n;
  }
  return null;
 }
 getClientRects(){return this.closest('[hidden]')?[]:[this.getBoundingClientRect()]}
 getBoundingClientRect(){
  if(this.className==='tabloh-route-plan')return {left:568,top:62,right:796,bottom:396,width:228,height:334};
  if(this.className==='tabloh-nav-picker')return {left:568,top:20,right:796,bottom:360,width:228,height:340};
  return {left:0,top:0,right:800,bottom:480,width:800,height:480};
 }
 get childElementCount(){return this.children.filter(x=>x instanceof Element).length}
 get options(){return this.children.filter(x=>x.tagName==='OPTION')}
}
async function ui(localPack=null, shared=false,options={}){
 const elements=Object.fromEntries(['navigationPanel','navJourney','navSettings','navDestination','navMode','navAvoidTolls','navAvoidHighways'].map(k=>[k,new Element()]));elements.navMode.value='driving';
 const document=new Element(),body=new Element('body');
 elements.navSettings.append(new Element('summary'));
 elements.navigationPanel.append(elements.navDestination,elements.navJourney,elements.navSettings);
 body.append(elements.navigationPanel);
 Object.assign(document,{createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('#document-fragment',11),
  getElementById:id=>elements[id],documentElement:{lang:'en',dataset:{}},body,activeElement:null,querySelector:()=>null,querySelectorAll:()=>[],hidden:false});
 if(options.compact){
  const slot=new Element(),toolbar=new Element(),instruction=new Element();
  slot.getBoundingClientRect=()=>({left:20,top:60,right:520,bottom:450,width:500,height:390});
  toolbar.getBoundingClientRect=()=>({left:300,top:64,right:510,bottom:108,width:210,height:44});
  instruction.getBoundingClientRect=()=>({left:70,top:375,right:400,bottom:438,width:330,height:63});
  const card=new Element();card.getBoundingClientRect=()=>slot.getBoundingClientRect();
  card.querySelector=selector=>selector==='.navigation-tools'?toolbar:null;
  slot.closest=selector=>selector==='.auto-nav'?card:null;
  slot.querySelector=selector=>selector==='.drive-next-turn'?instruction:null;
  document.querySelector=selector=>selector==='.precision-ui .nav-compass'?slot:null;
 }
 let fix,failedFix,mapClick,latest,requests=0,clearWatches=0,time=options.time??Date.now(),pending,hold=false,fail=false;
 const places=options.preferences||new Map([['3al-tabloh:online-map-consent:v2','accepted']]),timers=new Map(),listeners=new Map(),session=options.session||new Map(),downloads=[];
 let acquired=0,requestingPermission=false;
 const gps=shared?{locate(){acquired++},acquireNavigation(){acquired++},releaseNavigation(){},isRequestingPermission:()=>requestingPermission}:null;
 const summary=[],lines=[],bridgeCalls=[],requestUrls=[],nativeListeners=new Map(),audioEvents=[];
 let utterance;
 const handle={addTo(){return this},remove(){},setLatLng(){},getBounds(){return []}};
 const L={map(){let center={lat:30,lng:31};return {setView([lat,lng]){center={lat,lng};return this},panTo([lat,lng]){center={lat,lng}},getCenter(){return center},distance({lat,lng},[y,x]){return Math.hypot(y-lat,x-lng)*111000},getZoom(){return 16},fitBounds(){},invalidateSize(){},on(type,handler){if(type==='click')mapClick=handler}}},tileLayer:()=>handle,circleMarker:()=>handle,geoJSON:()=>handle};
 const root={document,getComputedStyle:node=>({visibility:node.style?.visibility||'visible',display:node.hidden?'none':node.style?.display||'block'}),confirm:()=>true,localStorage:{getItem:key=>places.get(key),setItem:(key,value)=>places.set(key,value),removeItem:key=>places.delete(key)},TablohNavigationCore:core,L,navigator:{geolocation:{watchPosition(success,failure){fix=success;failedFix=failure;return 0},clearWatch(){clearWatches++}}},speechSynthesis:{cancel(){},speak(msg){utterance=msg;lines.push(msg.text);msg.onstart?.();if(!options.holdSpeech)msg.onend?.()}},TablohMediaStreams:{beginGuidance(){audioEvents.push('duck');return ()=>audioEvents.push('restore')}},addEventListener(type,handler){const list=listeners.get(type)||[];list.push(handler);listeners.set(type,list)},dispatchEvent(e){if(e.type==='tabloh-drive-navigation-summary'){latest=e.detail;summary.push(e.detail.phase)}for(const fn of listeners.get(e.type)||[])fn(e);}};
 if(options.renderer){
  root.innerWidth=800;root.innerHeight=480;
  root.requestAnimationFrame=setImmediate;root.cancelAnimationFrame=clearImmediate;
  root.requestAnimationFrame=setImmediate;root.cancelAnimationFrame=clearImmediate;
  root.MutationObserver=class{observe(){} disconnect(){}};
  const plugin={
   async openNativeMapPreview(){bridgeCalls.push({operation:'standalone-preview'})},
   async routingProviders(){return options.routing||{}},
   async updateMap(args){bridgeCalls.push(args)},
   async addListener(name,handler){nativeListeners.set(name,handler);return {remove(){nativeListeners.delete(name)}}}
  };
  root.Capacitor={getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohNavigation',registerPlugin:()=>plugin};
  document.body.dataset.runtime='drive';
 }
 root.sessionStorage={getItem:key=>session.get(key),setItem:(key,value)=>session.set(key,value),removeItem:key=>session.delete(key)};
 root.navigator.onLine=options.online!==false;
 if(options.nativeCatalog){
  root.Capacitor={getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohOfflineTrip',registerPlugin:()=>options.nativeCatalog};
 }
 if(options.native){
  let installed=false;
  const profiles=Object.fromEntries(['economy','balanced','extended'].map(p=>[p,{total:2000000,received:0,installed:false}]));
  root.TablohOfflineTrip=require('../cockpit/offline-trip.js');
  let received=0;
  root.TablohNativeTrip={areaPackageChoices:require('../cockpit/native-trip.js').areaPackageChoices,connect(cap,onChange){return {
   get info(){return {packages:{}}},get packages(){return [{id:'test',name:'Test corridor',profiles,installed,installedBytes:installed?2000000:0}]},setWifiOnly(){},
   plan(points,margin){if(options.coverage===false||(margin===0&&options.checkArea&&!options.checkArea(points)))return null;return {state:installed?'installed':'available',bytes:2000000-received,total:2000000,received,remaining:2000000-received,region:{id:'test',nativeTrip:true,profile:'balanced'}}},
   async checkAvailability(){return options.published!==false;},
   async download(signal,report,profile,requireWifi){
    downloads.push({profile,requireWifi});
    if(options.pauseDownload&&downloads.length===1){
     received=1000000;for(const profile of Object.values(profiles))profile.received=received;report({received,total:2000000});
     await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    }
    installed=true;received=2000000;for(const profile of Object.values(profiles)){profile.installed=true;profile.received=received}return true;
   },
   async route(){return null}
  }}};
 }
 if(gps)root.TablohGpsScreen=gps;
 if(localPack){
  root.TablohOfflineRouting=require('../cockpit/offline-routing.js');
  root.TablohActiveVehicle={open:async()=>({close(){},transaction(){const tx={objectStore(){return {getAll(){setImmediate(()=>tx.oncomplete());return {result:[{id:'offlineRoads:'+localPack.id,value:localPack}]}}}}};return tx}})};
 }
 const fetch=async (url,{signal})=>{
  if(url.startsWith('../assets/'))return {ok:true,json:async()=>({schema:'tabloh-offline-catalog/1',regions:[]})};
  if(url.startsWith('https://photon.komoot.io/api/'))return {ok:true,json:async()=>({features:[{geometry:{type:'Point',coordinates:coords.at(-1)},properties:{name:'Train station',street:'El Geish Street',housenumber:'12',city:'Damanhur',country:'Egypt'}}]})};
  requestUrls.push(url);requests++;if(fail){fail=false;throw Object.assign(Error('timeout'),{name:'AbortError'})};if(hold){await new Promise((resolve,reject)=>{pending={resolve,reject};signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'})));})}
  return {ok:true,json:async()=>({code:'Ok',routes:[scenario]})}
 };
 class FakeDate extends Date{static now(){return time}}
 const cell=vm.createContext({...root,fetch,CustomEvent:class{constructor(type,{detail}){Object.assign(this,{type,detail})}},Event:class{constructor(type){this.type=type}},Date:FakeDate,AbortController,URL,URLSearchParams,DOMException,setTimeout:(fn,ms)=>{
  const id=setTimeout(fn,ms);id.unref();timers.set(ms,{id,fn});return id;
 },clearTimeout:id=>{for(const [ms,t] of timers)if(t.id===id)timers.delete(ms);clearTimeout(id)},setInterval:()=>0,clearInterval:()=>{},SpeechSynthesisUtterance:class{constructor(text){this.text=text}}});
 vm.runInContext(fs.readFileSync(require.resolve('../cockpit/routing-service.js'),'utf8'),cell);
 vm.runInContext(fs.readFileSync(require.resolve('../cockpit/guidance-audio.js'),'utf8'),cell);
 if(options.nativeCatalog)vm.runInContext(fs.readFileSync(require.resolve('../cockpit/native-trip.js'),'utf8'),cell);
 const implementation=process.env.TABLOH_TEST_PACKAGED_NAV==='1'
  ?require('node:path').resolve(__dirname,'../dist-android/cockpit/hybrid-navigation.js'):require.resolve('../cockpit/hybrid-navigation.js');
 vm.runInContext(fs.readFileSync(implementation,'utf8'),cell);
 document.dispatchEvent({type:'DOMContentLoaded'});
 const children=node=>node?.children?.flatMap(x=>typeof x==='string'?[]:[x,...children(x)])||[];
 const button=label=>[...children(elements.navJourney),...children(elements.navSettings)].find(x=>x.textContent===label||x.attributes['aria-label']===label);
 const flush=()=>new Promise(r=>setImmediate(r));
 return {audioEvents,finishSpeech:()=>utterance?.onend?.(),bridgeCalls,requestUrls,preferences:places,nativeEvent:(type,value)=>nativeListeners.get(type)?.(value),latest:()=>latest,summary,lines,requests:()=>requests,clearWatches:()=>clearWatches,time:()=>time,session,downloads,
  network:async value=>{root.navigator.onLine=value;root.dispatchEvent({type:value?'online':'offline'});await flush()},
  toggleLiveCard:async()=>{document.dispatchEvent({type:'tabloh-drive-live-card-toggle'});await flush()},
  navPanel:elements.navigationPanel,nativeDashboard:cell.TablohDriveNativeNavigation,
  flush, setSafety:value=>{document.body.dataset.drivingSafety=value},
  acquireCount:()=>acquired,setPermissionPending:value=>{requestingPermission=value},hasLocationDeadline:()=>timers.has(12000),
  sharedFix:async p=>{time+=1000;root.dispatchEvent({type:'tabloh-gps-fix',detail:{phase:'located',fix:{lat:p[1],lon:p[0],accuracy:4,timestamp:time}}});await flush()},

  openFromCard:async()=>{document.dispatchEvent({type:'tabloh-open-navigation-map',detail:{center:[30,31],zoom:16,following:true}});await flush()},
  deadline:async ms=>{const t=timers.get(ms);assert.ok(t,'location deadline was installed');clearTimeout(t.id);timers.delete(ms);t.fn();await flush()},
  typeDestination:value=>{elements.navDestination.value=value},
  catalogStatus:()=>children(elements.navSettings).find(x=>x.dataset.offlineCatalog==='status'),
  offlineStatus:()=>children(elements.navSettings).find(x=>x.getAttribute('role')==='status'&&/Test corridor/.test(x.textContent))?.textContent,
  status:()=>children(elements.navJourney).find(x=>x.className==='tabloh-nav-status')?.textContent,
  button,press:async label=>{button(label).onclick();await flush()},fix:async (p,at,accuracy=4,speed=10,heading)=>{time+=1000;fix({timestamp:at??time,coords:{longitude:p[0],latitude:p[1],accuracy,speed,heading}});await flush()},
  failedFix:async code=>{failedFix(Object.assign(new Error('unavailable'),{code}));await flush()},
  visibility:async hidden=>{document.hidden=hidden;document.dispatchEvent({type:'visibilitychange'});await flush()},
  choose:p=>mapClick?mapClick({latlng:{lat:p[1],lng:p[0]}}):nativeListeners.get('mapPick')?.({lat:p[1],lon:p[0]}),
  hold(){hold=true},pending:()=>pending,failNext(){fail=true},stepClock(ms){time+=ms},places:()=>JSON.parse(places.get('3al-tabloh:nav-places:v1')||'{}')
 };
}
test('real navigation controls preview silently, then emit live written and spoken instructions after Start',async()=>{
 const a=await ui(null,false,{holdSpeech:true});
 assert.equal(a.button('Start guidance').hidden,true);
 await a.press('Choose on map');
 a.choose(coords.at(-1));await a.press('Preview route');
 assert.equal(a.requests(),0);assert.equal(a.lines.length,0);assert.equal(a.button('Start guidance').hidden,true);
 await a.fix(point(0));
 assert.equal(a.latest().phase,'preview');assert.equal(a.requests(),1);assert.equal(a.lines.length,0);assert.equal(a.latest().points.length,5);assert.equal(a.button('Start guidance').hidden,false);
 await a.fix(point(1));assert.equal(a.latest().phase,'preview');assert.equal(a.lines.length,0);
 await a.press('Start guidance');assert.equal(a.latest().phase,'guidance');assert.match(a.latest().instruction,/Turn left.*First Turn/);assert.match(a.latest().distanceLabel,/m/);
 assert.match(a.lines[0],/^In .* Turn left/);
 assert.deepEqual(a.audioEvents,['duck']);
 a.finishSpeech();assert.deepEqual(a.audioEvents,['duck','restore']);
 await a.fix([31.0019,30]);assert.ok(a.latest().routeIndex>1,'traveled route is separated from remaining line');assert.match(a.lines[1],/^Now, Turn left/);
 await a.fix([31.00195,30]);assert.equal(a.lines.length,2);
 await a.fix([31.002,30.0004]);assert.match(a.latest().instruction,/Turn right.*Last Turn/);
 await a.press('Stop guidance');assert.equal(a.latest().phase,'preview');assert.equal(a.clearWatches(),1);assert.equal(a.button('Start guidance').disabled,true);
 assert.equal(a.audioEvents.at(-1),'restore');
});
test('GPS failure invalidates displayed guidance, and stale fixes cannot restore it',async()=>{
 const a=await ui();
 await a.press('Choose on map');await a.press('My location');await a.fix(point(0));
 a.choose(coords.at(-1));await a.press('Preview route');await a.press('Start guidance');
 const old=a.time();
 await a.failedFix();assert.equal(a.latest().phase,'waiting');assert.equal(a.latest().distanceLabel,'');
 await a.fix(point(1),old);assert.equal(a.latest().phase,'waiting');
 await a.fix(point(1));assert.equal(a.latest().phase,'guidance');
});
test('active reroute hides the old cue and cancel aborts its request without resurrecting guidance',async()=>{
 const a=await ui();
 await a.press('Choose on map');await a.press('My location');await a.fix(point(0));
 a.choose(coords.at(-1));await a.press('Preview route');await a.press('Start guidance');
 a.hold();await a.fix(point(0,3));await a.fix(point(0,3));await a.fix(point(0,3));
 assert.equal(a.requests(),2);assert.equal(a.latest().phase,'rerouting');assert.equal(a.latest().distanceLabel,'');
 await a.press('Stop guidance');assert.ok(a.pending());assert.equal(a.latest().phase,'preview');assert.equal(a.clearWatches(),1);
});

test('saved places are opt-in, local, and selecting Home does not request a route',async()=>{
 const a=await ui();
 assert.deepEqual(a.places(),{});
 await a.press('Choose on map');a.choose(coords.at(-1));
 await a.press('Save destination as Home');
 assert.deepEqual(a.places(),{home:coords.at(-1)});
 await a.press('Home');assert.equal(a.requests(),0);
 await a.press('Remove Home');assert.deepEqual(a.places(),{});
});
test('route retry keeps guidance off, applies the attempt limit, and previews the result',async()=>{
 const a=await ui();
 await a.press('Choose on map');await a.press('My location');await a.fix(point(0));
 a.choose(coords.at(-1));a.failNext();await a.press('Preview route');assert.equal(a.button('Try again').hidden,false);
 await a.press('Try again');assert.equal(a.requests(),1);
 a.stepClock(6000);await a.press('Try again');assert.equal(a.requests(),2);
 assert.equal(a.latest().phase,'preview');assert.equal(a.lines.length,0);
});
test('speed zoom has hysteresis and saved-place parsing bounds coordinates',()=>{
 const {zoomForSpeed,parsePlaces,crossedHoldRadius}=require('../cockpit/hybrid-navigation.js');
 assert.equal(zoomForSpeed(29,16),17);assert.equal(zoomForSpeed(34,17),17);assert.equal(zoomForSpeed(41,17),16);
 assert.equal(zoomForSpeed(85,16),15);assert.equal(zoomForSpeed(75,15),15);assert.equal(zoomForSpeed(67,15),16);assert.equal(zoomForSpeed(null,17),17);
 assert.deepEqual(parsePlaces('{"home":[31.1,30.2],"work":[19,99],"random":[0,1]}'),{home:[31.1,30.2]});
 assert.deepEqual(parsePlaces('not json'),{});assert.equal(crossedHoldRadius(10,10,13,14),false);assert.equal(crossedHoldRadius(10,10,22,10),true);
});

test('favorites are validated, bounded, local and do not pollute home/work slots',()=>{
 const {parseFavorites,parsePlaces}=require('../cockpit/hybrid-navigation.js');
 const value=JSON.stringify([{name:' محطة ',point:coords[0]},{name:'محطة',point:coords[1]},{name:'Invalid',point:[36,999]},...Array.from({length:22},(_,i)=>({name:'Place '+i,point:[31,30+i*.0001]}))]);
 const favorites=parseFavorites(value);
 assert.deepEqual(favorites[0],{name:'محطة',point:coords[0]});
 assert.equal(favorites.length,16);
 assert.deepEqual(parseFavorites('{'),[]);
 assert.deepEqual(parsePlaces(JSON.stringify({home:coords[0],favorite:coords[1]})),{home:coords[0]});
});
test('nearby lookup shares a rounded location and filters invalid, distant, duplicate or mismatched results',()=>{
 const {nearbyUrl,nearbyPlaces}=require('../cockpit/hybrid-navigation.js');
 const p=[31.234567,30.045678],url=new URL(nearbyUrl('fuel',p));
 assert.equal(url.origin,'https://photon.komoot.io');
 assert.equal(url.searchParams.get('lon'),'31.23');assert.equal(url.searchParams.get('lat'),'30.05');
 assert.equal(url.searchParams.get('osm_tag'),'amenity:fuel');
 assert.equal(nearbyUrl('__proto__',p),null);
 const item=(name,value,coords,extra)=>({geometry:{type:'Point',coordinates:coords},properties:{name,osm_key:'amenity',osm_value:value,extra}});
 const f=item('Fuel A','fuel',[p[0]+.005,p[1]]),n=item('Fuel B','fuel',p);
 const data={features:[f,n,n,item('Fake','hospital',p),item('Far','fuel',[33,30]),item('Bad','fuel',[null,30])]};
 assert.deepEqual(nearbyPlaces(data,'fuel',p,core.meters).map(x=>x.name),['Fuel B','Fuel A']);
 const mosque={features:[item('مسجد المدينة','place_of_worship',p),item('Church','place_of_worship',[p[0]+.01,p[1]],{religion:'christian'})]};
 assert.equal(nearbyPlaces(mosque,'mosque',p,core.meters).length,1);
});
test('marker interpolation follows short GPS steps, clamps time and handles the antimeridian',()=>{
 const {interpolatePoint}=require('../cockpit/hybrid-navigation.js');
 const mid=interpolatePoint([31,30],[31.002,30.002],.5);
 assert.ok(Math.abs(mid[0]-31.001)<1e-8&&Math.abs(mid[1]-30.001)<1e-8);
 assert.deepEqual(interpolatePoint([179.8,0],[-179.8,1],.5),[-180,.5]);
 assert.equal(interpolatePoint([0,0],[10,20],-1)[1],0);
 assert.equal(interpolatePoint([0,0],[10,20],2)[1],20);
});

test('a known temporary fix failure and returning to the foreground do not erase the active trip',async()=>{
 const a=await ui();await a.press('Choose on map');await a.press('My location');await a.fix(point(0));
 a.choose(coords.at(-1));await a.press('Preview route');await a.press('Start guidance');await a.fix(point(1));
 const voice=a.lines.length;await a.failedFix(2);assert.equal(a.latest().phase,'guidance');
 await a.visibility(true);assert.equal(a.latest().phase,'waiting');assert.equal(a.latest().distanceLabel,'');assert.equal(a.clearWatches(),1);
 await a.visibility(false);assert.equal(a.latest().phase,'waiting');await a.fix(point(1));
 assert.equal(a.latest().phase,'guidance');assert.equal(a.lines.length,voice);assert.equal(a.requests(),1);
});
test('arrival waits for an accurate fix and rejects drive-by GPS fixes',()=>{
 const r=core.route(scenario),end=coords.at(-1);
 assert.equal(core.upcoming(r,end,{accuracy:40,speed:0}).arrived,false);
 assert.equal(core.upcoming(r,end,{accuracy:5,speed:18}).arrived,false);
 assert.equal(core.upcoming(r,end,{accuracy:5,speed:2}).arrived,true);
});
test('indexed projection is equivalent to a full scan and skips distant route geometry',()=>{
 const points=Array.from({length:10001},(_,i)=>[31+i*.00005,30+Math.sin(i/20)*.00008]);
 const raw={distance:50000,duration:3000,geometry:{type:'LineString',coordinates:points},legs:[{steps:[{maneuver:{type:'depart',location:points[0]}},{maneuver:{type:'arrive',location:points.at(-1)}}]}]};
 const base=fs.readFileSync(require.resolve('../cockpit/navigation-core.js'),'utf8'),m=Object.create(Math);let calls=0;m.atan2=(a,b)=>{calls++;return Math.atan2(a,b)};
 const instrumented=vm.createContext({Math:m,module:{exports:{}}});vm.runInContext(base,instrumented);const api=instrumented.module.exports,r=api.route(raw);
 const all={...r,matchBlocks:[{from:0,to:points.length-1,west:-180,east:180,south:-90,north:90,cos:0}]};
 const position=[31.055,30.00015],hint={along:r.cumulative[1100],forward:140};
 calls=0;const exact=api.progress(all,position,hint),scan=calls;calls=0;const fast=api.progress(r,position,hint),indexed=calls;
 assert.deepEqual(fast,exact);assert.ok(indexed<scan/5,`evaluated ${indexed} vs ${scan} segments`);
 const probes=[[31.053,29.999],[31.071,30.0002],[31.2,30.01],[31.48,30.0003]];
 for(const point of probes){const reference=api.progress(all,point);calls=0;assert.deepEqual(api.progress(r,point),reference);assert.ok(calls<scan/4);}
});

test('a covering installed road graph wins without transmitting coordinates, and out-of-area guidance is not invented',async()=>{
 const pack={schema:'tabloh-offline-roads/1',profile:'motorcar-directed-turn-aware',id:'fixture-roads',name:'QA local area',source:'https://example.test/roads',license:'test',attribution:'Test data',updated:'2026-11-30',bounds:[30.99,29.99,31.01,30.01],nodes:coords,edges:coords.slice(1).map((_,i)=>[i,i+1,100,10,'Road'])};
 const a=await ui(pack);await a.press('Choose on map');await a.press('My location');await a.fix(coords[0]);
 a.choose(coords.at(-1));await a.press('Preview route');await new Promise(r=>setImmediate(r));
 assert.equal(a.latest().phase,'preview');assert.equal(a.latest().source,'downloaded');
 await a.press('Start guidance');assert.equal(a.latest().phase,'guidance');assert.equal(a.requests(),0);
 await a.press('Stop guidance');await a.press('My location');await a.fix(coords[0]);a.stepClock(6000);
 a.choose([32,31]);a.failNext();await a.press('Preview route');
 assert.equal(a.latest().phase,'idle');assert.equal(a.button('Try again').hidden,false);
 assert.equal(a.requests(),1,'only the uncovered request may reach online routing');
});


test('preview consults GPS after the compact card seeds a view without an active subscription',async()=>{
 const a=await ui(null,true);
 await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');
 assert.ok(a.acquireCount()>0);
});
test('silent location provider expires the preview request and leaves a working retry action',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.deadline(12000);
 assert.match(a.status(),/No recent location/);
 assert.equal(a.button('Try again').hidden,false);
 await a.fix(point(0));assert.equal(a.requests(),0,'a late fix does not run an expired preview');
 await a.press('Try again');await a.fix(point(0));assert.equal(a.requests(),1);
});
test('approximate fresh fix can preview while only a precise fix can enable guidance',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0),undefined,110);
 assert.equal(a.requests(),1);assert.equal(a.latest().phase,'preview');
 assert.match(a.status(),/Approximate location/);
 assert.equal(a.button('Start guidance').disabled,true);
 await a.fix(point(0));
 assert.equal(a.button('Start guidance').disabled,false);
});


test('the Android permission dialog suspends the preview deadline and resumes once foregrounded',async()=>{
 const a=await ui(null,true);
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 assert.equal(a.hasLocationDeadline(),true);
 a.setPermissionPending(true);await a.visibility(true);
 assert.equal(a.hasLocationDeadline(),false);
 a.stepClock(20000);a.setPermissionPending(false);await a.visibility(false);
 assert.equal(a.hasLocationDeadline(),true);
 await a.sharedFix(point(0));
 assert.equal(a.requests(),1);assert.equal(a.latest().phase,'preview');
});

test('driver marker uses course relative to the rendered orientation and reserves road ahead',()=>{
 const {screenHeading,followCenter,offscreen,remainingLine}=require('../cockpit/hybrid-navigation.js');
 assert.equal(screenHeading(180,0),180);
 assert.equal(screenHeading(180,180),0);
 assert.equal(screenHeading(271,90),1);
 assert.equal(screenHeading(null,180),null);
 const map={project:([lat,lng])=>({x:lng,y:lat}),unproject:([lng,lat])=>({lat,lng}),getSize:()=>({x:400,y:500}),getZoom:()=>16,latLngToContainerPoint:([x,y])=>({x,y})};
 assert.deepEqual(followCenter(map,[100,200],0,true),[25,200]);
 assert.deepEqual(followCenter(map,[100,200],0,false),[100,200]);
 assert.equal(offscreen(map,[100,490]),true);assert.equal(offscreen(map,[100,200]),false);
 assert.deepEqual(remainingLine([[0,0],[2,0],[2,2]],1.5),[[2,1],[2,2]]);
 assert.deepEqual(remainingLine([[0,0],[2,0]],1),[]);
});

test('internet loss keeps written turns and locally saved route; off-route never emits stale turns',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.press('Start guidance');
 assert.equal(a.session.size,1);
 await a.network(false);assert.equal(a.latest().phase,'guidance');assert.match(a.status(),/Offline.*current route/);
 await a.fix([31.0019,30]);assert.match(a.latest().instruction,/Turn left/);
 assert.equal(a.requests(),1);
 for(let i=0;i<4;i++)await a.fix([31.01+i*.0002,30.004]);
 assert.equal(a.latest().phase,'waiting');assert.match(a.latest().instruction,/recalculation needs internet/);
 assert.equal(a.latest().nextTurn,null);assert.equal(a.requests(),1);
 a.stepClock(14000); // Replay the real travel gap, not a one-second teleport back onto the route.
 await a.fix([31.002,30.0004]);assert.equal(a.latest().phase,'guidance');
 await a.press('Stop guidance');assert.equal(a.session.size,0);
});
test('a saved session route restores silently as a preview with no network route request',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.press('Start guidance');
 const [key,stored]=[...a.session][0], legacy=JSON.parse(stored);delete legacy.active;
 const b=await ui(null,true,{session:new Map([[key,JSON.stringify(legacy)]]),online:false,time:a.time()+10});
 await b.openFromCard();
 assert.equal(b.latest().phase,'preview');assert.match(b.status(),/Route restored/);
 assert.equal(b.requests(),0);assert.equal(b.lines.length,0);
 await b.sharedFix(point(0));await b.press('Start guidance');
 assert.equal(b.latest().phase,'guidance');assert.equal(b.requests(),0);
});
test('same-page background return keeps active route and waits for a fresh fix',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.press('Start guidance');await a.fix(point(1));
 await a.visibility(true);const [saved]=[...a.session.values()].map(JSON.parse);
 assert.equal(saved.active,true);assert.ok(saved.along>0);assert.equal(a.latest().phase,'waiting');
 await a.visibility(false);await a.fix([31.0019,30]);
 assert.equal(a.latest().phase,'guidance');assert.ok(a.latest().routeIndex>1);assert.equal(a.requests(),1);
});
test('a newly restored active trip resumes only after reliable nearby GPS without a new route request',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.press('Start guidance');await a.fix(point(1));await a.visibility(true);
 const restored=await ui(null,true,{session:new Map(a.session),online:false,time:a.time()+1000});
 await restored.openFromCard();assert.equal(restored.latest().phase,'preview');assert.equal(restored.lines.length,0);
 await restored.sharedFix([31.0019,30]);assert.equal(restored.latest().phase,'guidance');assert.ok(restored.latest().routeIndex>1);assert.equal(restored.requests(),0);
 const far=await ui(null,true,{session:new Map(a.session),online:false,time:a.time()+1000});
 await far.openFromCard();await far.sharedFix([31.02,30.02]);assert.equal(far.latest().phase,'preview');assert.equal(far.lines.length,0);assert.equal(far.requests(),0);
});
test('turn camera pulls wider for roundabouts and U-turns without changing straight stretches',()=>{
 const {turnZoom}=require('../cockpit/hybrid-navigation.js'),step=(type,modifier)=>({maneuver:{type,modifier}});
 assert.equal(turnZoom(step('turn','left'),70,25),16);
 assert.equal(turnZoom(step('turn','uturn'),80,20),15);
 assert.equal(turnZoom(step('roundabout'),160,55),15);
 assert.equal(turnZoom(step('roundabout'),350,55),null);
 assert.equal(turnZoom(step('continue','straight'),20,55),null);
 assert.equal(turnZoom(step('arrive'),5,20),null);
});
test('a covered route downloads in background only after Wi-Fi opt-in',async()=>{
 const a=await ui(null,false,{native:true});
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));await a.press('Start guidance');
 assert.equal(a.downloads.length,0);
 const toggle=a.button('Auto-download trip package over Wi-Fi only');
 toggle.checked=true;toggle.onchange();await new Promise(r=>setImmediate(r));
 assert.deepEqual(a.downloads,[{profile:'balanced',requireWifi:true}]);
 assert.match(a.status(),/rerouting possible within coverage/);
 await a.fix(point(1));assert.equal(a.downloads.length,1);
});

test('off-route without internet can reroute on a real local graph covering the detour',async()=>{
 const detour=[31.002,30.003];
 const pack={schema:'tabloh-offline-roads/1',profile:'motorcar-directed-turn-aware',id:'fixture-roads',name:'QA local area',source:'https://example.test/roads',license:'test',attribution:'Test data',updated:'2026-11-30',bounds:[30.99,29.99,31.01,30.01],nodes:[...coords,detour],edges:[...coords.slice(1).map((_,i)=>[i,i+1,100,10,'Road']),[5,3,220,22,'Detour']]};
 const a=await ui(pack);
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.press('Start guidance');assert.equal(a.latest().source,'downloaded');
 const previous=a.latest().routeRevision;
 await a.network(false);
 for(let i=0;i<4;i++)await a.fix(detour);
 assert.equal(a.latest().phase,'guidance');assert.equal(a.latest().source,'downloaded');
 assert.ok(a.latest().routeRevision>previous,'genuine local reroute');
 assert.equal(a.requests(),0,'no online routing or rerouting when the graph covers it');
});

test('renderer choice defaults to MapLibre, preserves a Leaflet choice, and shares configured Valhalla',async()=>{
 const config={renderer:true,routing:{valhallaEndpoint:'https://qa-routing.example.test/route'}};
 const initial=await ui(null,false,config);
 assert.equal(initial.button('MapLibre (vector rendering)').getAttribute('aria-pressed'),'true');
 await initial.press('Leaflet (raster tiles)');
 const leaflet=await ui(null,false,{...config,preferences:initial.preferences});
 assert.equal(leaflet.button('Leaflet (raster tiles)').getAttribute('aria-pressed'),'true');
 await leaflet.press('Choose on map');
 leaflet.choose(coords.at(-1));await leaflet.press('Preview route');await leaflet.fix(point(0));
 assert.equal(leaflet.latest().phase,'preview');await leaflet.press('Start guidance');
 assert.equal(leaflet.latest().phase,'guidance');
 assert.equal(leaflet.bridgeCalls.length,0);
 await leaflet.press('Stop guidance');
 const native=await ui(null,false,config);
 assert.equal(native.button('MapLibre (vector rendering)').getAttribute('aria-pressed'),'true');
 await native.openFromCard();
 native.typeDestination('12 El Geish Street Damanhur');await native.press('Search destination');
 await native.press('Train station · El Geish Street 12 · Damanhur · Egypt');
 await native.press('Preview route');await native.fix(point(0));
 assert.equal(native.latest().phase,'preview');
 assert.deepEqual(native.requestUrls,leaflet.requestUrls);
 assert.equal(native.requestUrls[0],'https://qa-routing.example.test/route');
 assert.ok(native.bridgeCalls.some(x=>x.operation==='draw'&&x.route?.length===coords.length));
 assert.ok(!native.bridgeCalls.some(x=>x.operation==='standalone-preview'));
 await native.press('Start guidance');assert.equal(native.latest().phase,'guidance');
 await native.press('Leaflet (raster tiles)');
 assert.equal(native.button('MapLibre (vector rendering)').getAttribute('aria-pressed'),'true','do not switch during guidance');
});
test('MapLibre live tracking sends frame interpolation, preserves manual zoom 21 and keeps real 3D mode separate',async()=>{
 const a=await ui(null,false,{renderer:true,routing:{osrmBase:'https://qa-routing.example.test'}});
 await a.press('MapLibre (vector rendering)');await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));await a.press('Start guidance');
 const perspective=a.button('Map perspective');
 perspective.value='buildings';perspective.dispatchEvent({type:'change'});
 await a.fix([31.0002,30]);
 assert.ok(a.bridgeCalls.some(x=>x.operation==='layout'&&x.showBuildings===true));
 assert.ok(a.bridgeCalls.some(x=>x.operation==='draw'&&x.tracking?.tilt===52&&x.duration>0));
 a.nativeEvent('mapGestureStart',{kind:'zoom'});
 a.nativeEvent('mapGesture',{lon:31.0002,lat:30,zoom:21,bearing:20,tilt:52});
 await a.fix([31.0004,30]);
 const update=a.bridgeCalls.filter(x=>x.operation==='draw'&&x.tracking).at(-1);
 assert.equal(update.tracking.zoom,21);assert.equal(update.tracking.zoomAllowed,false);assert.ok(update.duration>0);
 perspective.value='tilt';perspective.dispatchEvent({type:'change'});await a.fix([31.0006,30]);
 assert.equal(a.bridgeCalls.filter(x=>x.operation==='layout').at(-1).showBuildings,false);
 assert.equal(a.latest().phase,'guidance');assert.equal(a.requests(),1);
});
test('MapLibre without a configured online service explains why and keeps the error through a fresh GPS fix',async()=>{
 const a=await ui(null,false,{renderer:true});
 await a.press('MapLibre (vector rendering)');await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 assert.equal(a.requests(),0);
 assert.match(a.status(),/Online routing isn’t configured/);
 await a.fix(point(1));
 assert.match(a.status(),/Online routing isn’t configured/);
 assert.equal(a.button('Start guidance').hidden,true);
});

test('inline offline offer dismisses once per route and progress moves to settings without stopping guidance',async()=>{
 let a=await ui(null,false,{native:true,pauseDownload:true});
 await a.press('Choose on map');
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 assert.equal(a.button('Offline trip package').hidden,false);
 assert.ok(a.button('Offline package available'));
 assert.ok(a.button('2 MB'));
 await a.press('Dismiss');
 await a.fix(point(1));
 assert.equal(a.button('Offline trip package').hidden,true);
 a=await ui(null,false,{native:true,pauseDownload:true});
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 assert.equal(a.button('Offline trip package').hidden,false);
 await a.press('Download trip package');
 assert.equal(a.button('Offline trip package').hidden,true);
 assert.match(a.offlineStatus(),/1 MB \/ 2 MB · 50%/);
 await a.press('Start guidance');
 assert.equal(a.latest().phase,'guidance');
 await a.press('Pause');
 assert.equal(a.latest().phase,'guidance');
 assert.equal(a.button('Resume package').hidden,false);
 await a.press('Resume package');
 assert.match(a.offlineStatus(),/Stored on device/);
 assert.equal(a.button('Offline trip package').hidden,true);
 assert.equal(a.latest().phase,'guidance');
 assert.equal(a.downloads.length,2);
});
test('unpublished and uncovered routes do not show a dead download panel or block online guidance',async()=>{
 const pack={schema:'tabloh-offline-roads/1',id:'graph-only',bounds:[30.90,29.90,31.10,30.10]};
 for(const options of [{native:true,published:false},{native:true,coverage:false}]){
  const a=await ui(pack,false,options);
  await a.press('Choose on map');
  a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
  assert.equal(a.button('Offline trip package').hidden,true);
  assert.equal(a.button('Download trip roads').hidden,true);
  await a.fix(point(1));
  assert.deepEqual(a.downloads,[]);
  assert.equal(a.button('Start guidance').hidden,false);
  await a.press('Start guidance');
  assert.equal(a.latest().phase,'guidance');
 }
});

test('eye shows only the native card while guiding, reserves the real toolbar and never ends the route',async()=>{
 const a=await ui(null,false,{renderer:true,compact:true,routing:{osrmBase:'https://qa-routing.example.test'}});
 await a.press('MapLibre (vector rendering)');await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 await a.press('Start guidance');assert.equal(a.latest().phase,'guidance');
 // Simulate returning to the card with the pre-existing directions panel still expanded by a legacy button.
 a.navPanel.classList.remove('tabloh-map-expanded');a.navPanel.open=true;
 await a.toggleLiveCard();
 assert.equal(a.navPanel.open,false);
 const compact=a.bridgeCalls.findLast(x=>x.operation==='layout');
 assert.equal(compact.compact,true);
 assert.equal(compact.top,112);assert.equal(compact.bottom,371);
 await a.toggleLiveCard();
 assert.equal(a.navPanel.open,false);
 assert.equal(a.bridgeCalls.at(-1).operation,'hide');
 assert.equal(a.latest().phase,'guidance');
});

test('audio modes apply immediately, alerts suppress turns, and selection persists',async()=>{
 const a=await ui();
 const configure=async (state,choice)=>{
  await state.press('Navigation audio · '+choice[0]);
  assert.equal(state.button(choice[1]).parentNode.hidden,false);
  await state.press(choice[1]);
  assert.equal(state.button(choice[1]).parentNode.hidden,true);
 };
 await configure(a,['Full guidance','Alerts only']);
 assert.equal(a.preferences.get('tabloh.nav.voiceMode.v1'),'alerts');
 const reopened=await ui(null,false,{preferences:a.preferences});
 assert.ok(reopened.button('Navigation audio · Alerts only'));
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));await a.fix(point(1));await a.press('Start guidance');
 assert.match(a.latest().instruction,/Turn left/);assert.equal(a.lines.length,0);
 a.stepClock(45000);
 await a.fix(point(1,3),a.time()-30000);
 assert.equal(a.lines.length,0,'a rejected fix is not itself an alert');
 await a.visibility(true);await a.visibility(false);
 await a.fix(point(1,3));await a.fix(point(1,3));await a.fix(point(1,3));
 assert.ok(a.lines.some(line=>/Recalculating/.test(line)));
 await configure(a,['Alerts only','Mute']);
 assert.equal(a.preferences.get('tabloh.nav.voiceMode.v1'),'mute');
});
test('Leaflet tracker renders intermediate frames at zoom 21 and zoom stays vehicle anchored',()=>{
 const frames=new Map();let next=0,bearing=0,zoom=21,xPan=0,yPan=0,lastZoomAnchor=null;
 const win=vm.createContext({localStorage:{getItem:()=>null},addEventListener(){},removeEventListener(){},
  requestAnimationFrame(fn){frames.set(++next,fn);return next},cancelAnimationFrame(id){frames.delete(id)}});
 vm.runInContext(fs.readFileSync(require.resolve('../cockpit/map-heading.js'),'utf8'),win);
 const outer=new Element();outer.ownerDocument={createElement:tag=>new Element(tag)};
 const map={
  options:{zoomDelta:1},on(){},off(){},fire(){},stopHeadingUp(){},setHeading(){},setBearing(n){bearing=n},getBearing(){return bearing},
  getSize(){return {x:640,y:480}},getZoom(){return zoom},
  setZoomAround(at,value){lastZoomAnchor=Array.from(at);zoom=value;return this},
  distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])*111000},
  latLngToContainerPoint([lat,lon]){
   const x=(lon-31)*4000000-xPan, y=(lat-30)*4000000-yPan;
   return {x,y,subtract([a,b]){return {round(){return {x:Math.round(x-a),y:Math.round(y-b)}}}}};
  },
  _rawPanBy(d){xPan+=d.x;yPan+=d.y}
 };
 const tracking=win.TablohMapHeading.mount(map,outer,(a,b)=>b,()=>true);
 const rendered=[];
 const frame=ms=>{const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(ms)};
 tracking.setGuidance(true);
 const paint=(p,h)=>{
  const v=map.latLngToContainerPoint(p);
  assert.ok(Math.abs(v.x-320)<1);assert.ok(Math.abs(v.y-312)<1);
  rendered.push([p[1],h]);
 };
 tracking.track([30,31],350,1000,paint,true);
 tracking.track([30,31.0001],5,2000,paint);
 frame(2000);frame(2265);frame(2530);frame(2795);frame(3059);frame(3060);
 assert.equal(rendered[0][0],31);
 assert.ok(rendered.slice(2,-1).every((r,i,a)=>r[0]>31&&r[0]<31.0001&&(!i||r[0]>a[i-1][0])));
 assert.ok(rendered.every(([,h])=>h>=350||h<=5),'bearing should cross north by the shortest arc');
 assert.equal(rendered.at(-1)[0],31.0001);
 map.zoomOut();assert.deepEqual(lastZoomAnchor,[30,31.0001]);assert.equal(zoom,20);
 tracking.destroy();
});

test('custom area uses two map corners, preserves the trip, and refuses uncovered rectangles',async()=>{
 const {covers}=require('../cockpit/native-trip.js');
 const checks=[];
 // Use the actual tile-coverage predicate with a small rectangular index.
 // Rechecking identical coordinates must give the same answer.
 const x=lon=>Math.floor((lon+180)*(2**14)/360);
 const y=lat=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*(2**14)/2);
 const rows={};
 for(let row=y(30.01);row<=y(30);row++)rows[row]=[[x(31),x(31.01)]];
 const a=await ui(null,false,{native:true,checkArea(points){checks.push(JSON.stringify(points));return covers(rows,points,0)}});
 await a.press('Choose on map');
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 const originalRequests=a.requests();
 await a.press('Choose an area on the map');
 a.choose([31,30]);assert.match(a.status(),/opposite corner/);
 a.choose([31.01,30.01]);
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(a.button('Options covering the entire selected area according to package indexes: 1 · Download size is for the full package; availability is checked separately.'));
 assert.equal(a.button('Download package').hidden,false);
 assert.equal(a.requests(),originalRequests);
 await a.press('Choose an area on the map');
 a.choose([31,30]);a.choose([31.10,30.10]);
 assert.ok(a.button('No single map and road package covers the entire selected area.'));
 assert.ok(a.button('Download package').hidden);
 assert.equal(a.requests(),originalRequests);
 assert.deepEqual([...new Set(checks)].map(value=>JSON.parse(value)),[[[31,30],[31.01,30.01]],[[31,30],[31.1,30.1]]]);
 assert.equal(a.downloads.length,0,'selecting an area never starts a download');
});

test('recent destinations store only confirmed guidance and can be cleared on the device',async()=>{
 const a=await ui(), key='3al-tabloh:nav-recents:v1';
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 assert.equal(a.preferences.has(key),false);
 await a.press('Start guidance');
 const [record]=JSON.parse(a.preferences.get(key));
 assert.deepEqual(record.point,coords.at(-1));assert.deepEqual(Object.keys(record).sort(),['at','name','point']);
 await a.press('Stop guidance');
 const b=await ui(null,false,{preferences:a.preferences,time:a.time()});
 assert.ok(b.button('Recent destinations'));
 await b.press(record.name);
 assert.equal(b.requests(),0,'recall does not send the place name to a search service');
 await b.press('Clear recent destinations');
 assert.equal(b.preferences.has(key),false);
});

test('coordinates are validated and Arabic digits/semicolons need no Photon request',async()=>{
 const a=await ui();
 await a.press('Choose on map');
 a.typeDestination('٩٨؛ ٣١');await a.press('Search destination');
 assert.equal(a.requests(),0);assert.ok(a.button('Coordinates are out of range. Enter latitude first, then longitude.'));
 a.typeDestination('٣٠٫٠٠١؛ ٣١٫٠٠٣');await a.press('Search destination');
 assert.ok(a.button('Destination selected. Choose Preview route.'));
});

test('navigation diagnostics show on-demand states and copy no route, coordinates or destination strings',async()=>{
 const a=await ui();
 await a.press('Choose on map');a.choose(coords.at(-1));await a.press('Preview route');
 await a.fix(point(0));
 await a.press('Copy report');
 const exportBox=a.button('Copyable navigation report');
 assert.ok(exportBox&&!exportBox.hidden,'clipboard fallback is selectable');
 const report=JSON.parse(exportBox.value);
 assert.equal(report.renderer,'leaflet');
 assert.equal(report.gps,'fresh');
 assert.equal(report.accuracyM,4);
 assert.equal(report.activity,'preview');
 assert.equal(typeof report.routeMs,'number');
 assert.doesNotMatch(exportBox.value,/31\.003|30\.001|First Turn|https:|destination|coordinates/);
 const {navigationDiagnostics}=require('../cockpit/hybrid-navigation.js');
 const malicious=navigationDiagnostics({gps:'my private address',routeEngine:'https://service',accuracyM:NaN,fixAgeSec:229999,plate:'private',destination:[31,30]});
 assert.equal(malicious.gps,'unknown');assert.equal(malicious.routeEngine,'unknown');assert.equal(malicious.accuracyM,null);assert.equal(malicious.fixAgeSec,86400);
 assert.equal(Object.hasOwn(malicious,'plate'),false);assert.equal(Object.hasOwn(malicious,'destination'),false);
});

test('failed online reroute keeps visible verified geometry and resumes without recomputation when back on route',async()=>{
 const a=await ui(null,false,{renderer:true,routing:{osrmBase:'https://qa-routing.example.test'}});
 await a.press('MapLibre (vector rendering)');await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));await a.press('Start guidance');
 const before=a.bridgeCalls.length;
 a.failNext();
 for(let i=0;i<3;i++)await a.fix(point(1,3+i*.2));
 assert.equal(a.requests(),2);
 assert.equal(a.latest().phase,'waiting');
 assert.deepEqual(Array.from(a.latest().points,p=>[p.lon,p.lat]),coords);
 assert.equal(a.bridgeCalls.slice(before).some(call=>Array.isArray(call.route)&&!call.route.length),false);
 await a.fix(point(1));
 assert.equal(a.latest().phase,'guidance');assert.equal(a.requests(),2);
});

test('MapLibre tracking holds at rest, ignores a GPS teleport and a coarse fix, then moves on verified input',async()=>{
 const a=await ui(null,false,{renderer:true,routing:{osrmBase:'https://qa-routing.example.test'}});
 await a.press('MapLibre (vector rendering)');await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0),undefined,4,10,359);await a.press('Start guidance');
 const latestVehicle=()=>a.bridgeCalls.filter(x=>x.operation==='draw'&&x.vehicle).at(-1).vehicle;
 await a.fix([31.000025,30],undefined,4,0,180);
 assert.equal(latestVehicle().lon,31);
 assert.equal(latestVehicle().heading,359);
 await a.fix([31.04,30]);
 assert.equal(latestVehicle().lon,31);
 await a.fix([31.025,30],undefined,120);
 assert.equal(latestVehicle().lon,31);
 await a.fix([31.0002,30],undefined,4,8,1);
 assert.equal(latestVehicle().lon,31.0002);
 assert.equal(latestVehicle().heading,1);
 assert.equal(a.latest().phase,'guidance');
 assert.equal(a.requests(),1);
});
test('motion quality requires a separate fix to confirm jumps, and allows a clean acquisition after a gap',()=>{
 const {createMotionFixFilter}=require('../cockpit/hybrid-navigation.js');
 const g=createMotionFixFilter(core.meters),p=[31,30],other=[31.02,30];
 assert.equal(g.accept(p,1000,4),true);
 assert.equal(g.accept(other,2000,4),false);
 assert.equal(g.accept(other,2000,4),false);
 assert.equal(g.accept([31.02003,30],3000,4),true);
 assert.equal(g.accept(p,10000,4),true);
});


test('offline catalogue distinguishes loading, failed read, retry and verified empty inventory',async()=>{
 let calls=0,rejectFirst,resolveSecond;
 const screen=await ui(null,false,{nativeCatalog:{
  info(){calls++;return calls===1?new Promise((_,reject)=>{rejectFirst=reject}):new Promise(resolve=>{resolveSecond=resolve})}
 }});
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 assert.equal(screen.catalogStatus()?.textContent,'Reading available map and road packages…');
 assert.equal(screen.button('Retry package list').hidden,true);
 rejectFirst(Error('bridge temporarily unavailable'));await tick();
 assert.equal(screen.catalogStatus().textContent,'Could not read the map and road package list.');
 assert.equal(screen.button('Retry package list').hidden,false);
 const retry=screen.button('Retry package list');
 retry.onclick();retry.onclick();await tick();
 assert.equal(calls,2,'a duplicate tap must not start a second bridge call');
 assert.equal(screen.catalogStatus().textContent,'Reading available map and road packages…');
 assert.equal(retry.hidden,true);
 resolveSecond({packages:{}});await tick();
 assert.equal(screen.catalogStatus().textContent,'No map and road packages are available to download here.');
 assert.equal(retry.hidden,true);
});

test('invalid catalogue data retries to a real listed package without starting a download',async()=>{
 let calls=0,checks=0,downloads=0;
 const screen=await ui(null,false,{nativeCatalog:{
  async info(){
   if(++calls===1)return {packages:[]};
   return {packages:{'fixture-region':{name:'Fixture region',roadsInstalled:false,profiles:{balanced:{total:2000000,received:0,mapInstalled:false,installed:false}}}}};
  },
  async checkAvailability(){checks++;return {published:false}},
  async download(){downloads++}
 }});
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();
 assert.equal(screen.catalogStatus().textContent,'Could not read the map and road package list.');
 await screen.press('Retry package list');
 assert.equal(screen.catalogStatus().hidden,true);
 assert.equal(screen.button('Retry package list').hidden,true);
 const select=screen.button('Choose map and road package');
 assert.equal(select.value,'','recovery never auto-selects a package');
 assert.match(select.options[1].textContent,/^Fixture region/);
 assert.equal(checks,0,'opening a recovered catalogue never polls publication');
 select.value='fixture-region';select.onchange();
 assert.equal(checks,0,'selection still does not poll publication');
 await screen.press('Verify map availability');
 assert.equal(downloads,0);
 assert.equal(checks,1,'only the explicit verify action polls publication');
});

test('Geoapify route on the actual native navigation entry receives attribution and the preview continues when the network drops',async()=>{
 const a=await ui(null,false,{renderer:true,routing:{geoapifyEndpoint:'https://qa-routing.example.test/route'}});
 await a.openFromCard();
 a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 assert.equal(a.latest().phase,'preview');assert.equal(a.latest().provider,'geoapify');
 assert.deepEqual(a.requestUrls,['https://qa-routing.example.test/route']);
 assert.ok(a.bridgeCalls.some(x=>x.operation==='layout'&&x.geoapifyCredit===true));
 await a.network(false);
 await a.press('Start guidance');
 await a.fix(point(1));
 assert.equal(a.latest().phase,'guidance');assert.equal(a.latest().provider,'geoapify');assert.equal(a.requests(),1);
});

test('Native dashboard uses the existing MapLibre bridge and the same route session across entry and exit',async()=>{
 const a=await ui(null,false,{renderer:true,routing:{osrmBase:'https://qa-routing.example.test'}});
 await a.openFromCard();a.choose(coords.at(-1));await a.press('Preview route');await a.fix(point(0));
 const owner=a.nativeDashboard;assert.ok(owner);
 let state=owner.state();assert.equal(state.phase,'preview');assert.equal(state.canStart,true);
 assert.equal(owner.begin(),true);await a.flush();
 assert.ok(a.bridgeCalls.some(x=>x.operation==='layout'&&x.nativeDashboard===true));
 assert.ok(!a.bridgeCalls.some(x=>x.operation==='standalone-preview'));
 assert.equal(owner.state().mapReady,true);
 assert.equal(owner.appearance('titanium-metal:light'),true);await a.flush();
 assert.ok(a.bridgeCalls.some(x=>x.operation==='layout'&&x.nativeDashboard&&x.cockpitPalette==='titanium-metal'&&x.dark===false));
 assert.equal(owner.appearance('fake:dark'),false);
 assert.equal(owner.command('nav-start','stale-revision'),false);
 a.setSafety('active');assert.equal(owner.command('nav-start',state.revision),false);
 a.setSafety('parked');assert.equal(owner.command('nav-start',state.revision),true);
 state=owner.state();assert.equal(state.phase,'guidance');assert.equal(state.canStop,true);
 const count=a.requests();await a.fix(point(1));
 assert.match(owner.state().instruction,/Turn left/);
 assert.equal(a.requests(),count);
 owner.end();await a.flush();
 assert.equal(owner.state().mapReady,false);
 assert.equal(owner.state().phase,'guidance');assert.equal(a.session.size,1);
 assert.ok(a.bridgeCalls.some(x=>x.operation==='layout'&&!x.nativeDashboard));
 assert.equal(owner.begin(),true);
 assert.equal(owner.command('nav-stop',owner.state().revision),true);await a.flush();
 assert.equal(owner.state().phase,'preview');assert.equal(a.session.size,0);
});
test('Native dashboard does not start a second map renderer or online request without consent',async()=>{
 const a=await ui(null,false,{renderer:true,preferences:new Map()});
 assert.equal(a.nativeDashboard.begin(),false);
 assert.equal(a.nativeDashboard.state().mapReady,false);
 assert.equal(a.bridgeCalls.filter(x=>x.operation==='layout').length,0);
 assert.equal(a.requests(),0);
});
