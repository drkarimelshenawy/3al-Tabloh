'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validFix,mapFixValid,tilePermission,tripSummary,routeColor}=require('../cockpit/cockpit-v4.js');
const {locationFix,createSession}=require('../cockpit/gps-speed.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const now=100000,agent='Mozilla/5.0 3al-Tabloh (+https://github.com/drkarimelshenawy/3al-Tabloh)';
const f={lat:30.1,lon:31.1,accuracy:10,heading:90,timestamp:now};
test('fresh precise GPS coordinates are independent of unavailable speed; heading must be real',()=>{
 const p={timestamp:now,coords:{latitude:f.lat,longitude:f.lon,accuracy:10,speed:null,heading:90}};
 assert.deepEqual(locationFix(p,now),{...f,heading:null});
 assert.deepEqual(locationFix({...p,coords:{...p.coords,speed:2}},now),f);
 assert.equal(locationFix({...p,timestamp:now-16000},now),null);
 assert.equal(locationFix({...p,coords:{...p.coords,latitude:91}},now),null);
 assert.equal(locationFix({...p,coords:{...p.coords,accuracy:51}},now),null);
});
test('tile requests require explicit consent, visibility, fresh accurate position and identified app UA',()=>{
 assert.equal(tilePermission(true,true,f,agent,now),true);
 assert.equal(tilePermission(false,true,f,agent,now),false);
 assert.equal(tilePermission(true,false,f,agent,now),false);
 assert.equal(tilePermission(true,true,f,'generic',now),false);
 assert.equal(tilePermission(true,true,f,agent,now+15001),false);
 const approximate={...f,accuracy:100,heading:null};
 assert.equal(mapFixValid(approximate,now),true);
 assert.equal(tilePermission(true,true,approximate,agent,now),true);
 assert.equal(validFix(approximate,now),false,'never send moderate-accuracy fixes to route guidance');
 assert.equal(tilePermission(true,true,{...f,accuracy:151},agent,now),false);
 for(const bad of [{...f,lon:181},{...f,lat:90},{...f,accuracy:-1},{...f,accuracy:51},{...f,timestamp:now+2001}])assert.equal(validFix(bad,now),false);
});
test('existing GPS session delivers map fix with no second watch and ignores late callbacks',async()=>{
 let callback,watches=0,clears=0,events=[];
 const p={checkPermissions:async()=>({location:'granted'}),requestPermissions:async()=>({location:'granted'}),watchPosition:async(o,cb)=>{watches++;callback=cb;return 'only'},clearWatch:async()=>{clears++}};
 const session=createSession(p,e=>events.push(e),()=>now);
 await session.start();callback({timestamp:now,coords:{latitude:f.lat,longitude:f.lon,accuracy:10,speed:2,heading:90}});
 assert.equal(watches,1);assert.deepEqual(events.at(-1).fix,f);
 await session.stop();callback({timestamp:now,coords:{latitude:f.lat,longitude:f.lon,accuracy:10,speed:2,heading:90}});
 assert.equal(clears,1);assert.equal(events.at(-1).phase,'stopped');
});
test('trip summary is read only and respects statistics opt-out, pauses, missing or invalid values',()=>{
 const s={phase:'running',statistics:true,distanceM:1250,durationMs:130000};
 assert.deepEqual(tripSummary(s),{km:'1.3',minutes:2,paused:false});
 assert.deepEqual(tripSummary({...s,phase:'paused'}),{km:'1.3',minutes:2,paused:true});
 for(const x of [{...s,statistics:false},{...s,phase:'finished'},{...s,distanceM:-1},{...s,durationMs:null},{...s,error:true}])assert.equal(tripSummary(x),null);
});
test('map uses existing GPS and trip state, no additional watcher, raw coordinate upload or offline prefetch',()=>{
 const js=read('cockpit/cockpit-v4.js'),gps=read('cockpit/gps-speed.js'),trip=read('assets/trip-session.js');
 assert.ok(js.includes("canvas.addEventListener('click',event=>event.stopPropagation())"));assert.ok(js.includes("canvas.addEventListener('keydown',event=>event.stopPropagation())"));
 assert.ok(js.includes('gpsStart.click()'));assert.ok(js.includes("'tabloh-gps-fix'"));assert.ok(gps.includes("'tabloh-gps-fix'"));
 assert.ok(js.includes("'tabloh-trip-summary'"));assert.ok(trip.includes("'tabloh-trip-summary'"));
 assert.ok(js.includes("https://tile.openstreetmap.org/{z}/{x}/{y}.png"));
 assert.ok(js.includes('OpenStreetMap</a>'));assert.ok(js.includes('map.remove()'));assert.ok(js.includes('lastFix=null;setMapVisible(false)'));
 assert.ok(!/watchPosition|requestPermissions|fetch\s*\(|XMLHttpRequest|sendBeacon|indexedDB|prefetch\s*\(/.test(js));
 assert.ok(js.includes("root.localStorage.setItem(PREF,'yes')"));
});
test('existing layout HTML/CSS remain untouched; new card content has scoped selectors',()=>{
 const css=read('cockpit/cockpit-v4.css'),live=read('cockpit/integration-live.js'),nav=read('cockpit/hybrid-navigation.js'),media=read('cockpit/smart-media.js');
 assert.doesNotMatch(css,/\.auto-stage|\.auto-dock|\.auto-surface|\.precision-sidebar/);
 assert.ok(nav.includes('root.TablohCockpitV4?.addMapControls(mapSettings)'));assert.ok(live.includes(".cockpit-v4-map,.cockpit-v4-map-control"));
 assert.ok(media.includes('cockpit-v4-media-time'));assert.ok(media.includes("action:'open'"));assert.ok(media.includes("title.dir='auto'"));
});

test('Road mints the active Drive route without changing other layouts or AutoHome',()=>{
 assert.equal(routeColor('drive','day-sport','on-the-road'),'#73f1ac');
 assert.equal(routeColor('drive','day-sport','hybrid'),'#ee6209');
 assert.equal(routeColor('autohome','day-sport','on-the-road'),'#45dff6');
});
