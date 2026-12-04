'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const nav=require('../cockpit/navigation.js');
const read=p=>fs.readFileSync(p,'utf8');
test('directions are generated only for explicit safe destination input',()=>{
 assert.equal(nav.buildDirectionsUrl('', 'driving'),null);
 assert.equal(nav.buildDirectionsUrl('  ', 'walking'),null);
 assert.equal(nav.buildDirectionsUrl('\nCairo','driving'),null);
 assert.equal(nav.buildDirectionsUrl('X'.repeat(161),'driving'),null);
 assert.equal(nav.buildDirectionsUrl(null,'driving'),null);
 const url=new URL(nav.buildDirectionsUrl('  سيدي بشر الإسكندرية  ','driving'));
 assert.equal(url.origin,'https://www.google.com');
 assert.equal(url.pathname,'/maps/dir/');
 assert.equal(url.searchParams.get('api'),'1');
 assert.equal(url.searchParams.get('destination'),'سيدي بشر الإسكندرية');
 assert.equal(url.searchParams.get('travelmode'),'driving');
 assert.equal(url.searchParams.get('dir_action'),'navigate');
 assert.equal(url.searchParams.has('origin'),false);
});
test('allowed travel modes are bounded and untrusted modes are rejected',()=>{
 assert.deepEqual([...nav.MODES],['driving','walking','transit']);
 for(const mode of nav.MODES)assert.equal(new URL(nav.buildDirectionsUrl('Cairo',mode)).searchParams.get('travelmode'),mode);
 assert.equal(new URL(nav.buildDirectionsUrl('Cairo','javascript:alert(1)')).searchParams.get('travelmode'),'driving');
});
test('cockpit exposes a usable safe directions link, built into Web/PWA and Android assets',()=>{
 const html=read('cockpit/index.html'),sw=read('sw.js'),pkg=read('package.json'),pages=read('scripts/build-pages.cjs');
 for(const needle of ['navigation.js?v=4','navigation.css?v=1','id="navigationPanel"','id="navDestination"','id="navMode"','id="navOpen"','rel="noopener noreferrer"','referrerpolicy="no-referrer"'])assert.ok(html.includes(needle),needle);
 for(const needle of ['cockpit/navigation.js?v=4','cockpit/navigation.css?v=1','assets/egypt-vehicle-bridge.js','cockpit/obd-transports.js'])assert.ok(sw.includes(needle),needle);
 assert.match(pkg,/node --check cockpit\/navigation.js/);
 assert.match(pages,/'cockpit'/);
 const code=read('cockpit/navigation.js');
 assert.doesNotMatch(code,/navigator\.geolocation|localStorage|indexedDB|XMLHttpRequest|fetch\s*\(/);
 assert.doesNotMatch(html,/<script[^>]+src=["']https?:/);
});

test('navigation rejects invisible Unicode direction and control injection',()=>{
 for(const mark of ['\u200b','\u200e','\u202e','\u2066','\u2069','\ufeff','\u0085','\u2028','\u2029']){
  assert.equal(nav.buildDirectionsUrl('Cairo'+mark+'Alexandria','driving'),null,JSON.stringify(mark));
 }
 assert.ok(nav.buildDirectionsUrl('الإسكندرية، مصر','driving'));
});

test('navigation link is revalidated on click to prevent stale autofilled destination',()=>{
 const code=read('cockpit/navigation.js');
 assert.match(code,/link\.addEventListener\('click',event=>\{[\s\S]*?const current=buildDirectionsUrl\(input\.value,select\.value,avoid\?\.checked===true,highways\?\.checked===true\)/);
 assert.match(code,/if\(!current\)\{event\.preventDefault\(\);refresh\(\);return;\}/);
 assert.match(code,/link\.href=current/);
});

test('copy directions is explicit, validated, and does not silently share destinations',()=>{
 const html=read('cockpit/index.html'),code=read('cockpit/navigation.js');
 assert.match(html,/<button id="navCopy"[^>]*disabled/);
 assert.match(code,/copy\.addEventListener\('click',async\(\)=>\{/);
 assert.match(code,/const current=buildDirectionsUrl\(input\.value,select\.value,avoid\?\.checked===true,highways\?\.checked===true\)/);
 assert.match(code,/navigator\.clipboard\.writeText\(current\)/);
 assert.doesNotMatch(code,/navigator\.share\(|fetch\s*\(/);
});

test('clipboard feedback is not stale when destination changes during asynchronous copy',()=>{
 const code=read('cockpit/navigation.js');
 assert.match(code,/await root\.navigator\.clipboard\.writeText\(current\);if\(buildDirectionsUrl\(input\.value,select\.value,avoid\?\.checked===true,highways\?\.checked===true\)!==current\)\{refresh\(\);return;\}/);
 assert.match(code,/catch\{if\(buildDirectionsUrl\(input\.value,select\.value,avoid\?\.checked===true,highways\?\.checked===true\)!==current\)\{refresh\(\);return;\}/);
});


test('copy requests are serialized and button state recovers without erasing feedback',()=>{
 const code=read('cockpit/navigation.js');
 assert.match(code,/let copying=false/);
 assert.match(code,/if\(copying\)return/);
 assert.match(code,/copying=true;copy.disabled=true/);
 assert.match(code,/finally\{copying=false;copy.disabled=!buildDirectionsUrl\(input.value,select.value,avoid\?\.checked===true,highways\?\.checked===true\);\}/);
});


test('toll avoidance is opt-in, only applies to driving, and is never stored',()=>{
 const driving=new URL(nav.buildDirectionsUrl('Cairo','driving',true));
 assert.equal(driving.searchParams.get('avoid'),'tolls');
 for(const mode of ['walking','transit'])assert.equal(new URL(nav.buildDirectionsUrl('Cairo',mode,true)).searchParams.has('avoid'),false);
 assert.equal(new URL(nav.buildDirectionsUrl('Cairo','driving',false)).searchParams.has('avoid'),false);
 const html=read('cockpit/index.html'),code=read('cockpit/navigation.js');
 assert.match(html,/id="navAvoidTolls" type="checkbox"/);
 assert.match(html,/data-en="Avoid toll roads"/);
 assert.match(code,/avoid\?\.addEventListener\('change',refresh\)/);
 assert.doesNotMatch(code,/localStorage|indexedDB|navigator\.geolocation/);
});


test('highway avoidance is opt-in and combined only for driving',()=>{
 const url=(tolls,highways,mode='driving')=>new URL(nav.buildDirectionsUrl('Cairo',mode,tolls,highways));
 assert.equal(url(false,true).searchParams.get('avoid'),'highways');
 assert.equal(url(true,true).searchParams.get('avoid'),'tolls,highways');
 assert.equal(url(false,false).searchParams.has('avoid'),false);
 for(const mode of ['walking','transit'])assert.equal(url(true,true,mode).searchParams.has('avoid'),false);
 const html=read('cockpit/index.html'),code=read('cockpit/navigation.js');
 assert.match(html,/id="navAvoidHighways" type="checkbox"/);
 assert.match(html,/data-en="Avoid highways"/);
 assert.match(code,/highways\?\.addEventListener\('change',refresh\)/);
 assert.doesNotMatch(code,/localStorage|indexedDB|navigator\.geolocation/);
});

test('Waze uses the documented HTTPS handoff and coordinates are not treated as text',()=>{
 const place=new URL(nav.buildWazeUrl('الإسكندرية، مصر'));
 assert.equal(place.origin,'https://waze.com');assert.equal(place.pathname,'/ul');
 assert.equal(place.searchParams.get('q'),'الإسكندرية، مصر');assert.equal(place.searchParams.get('navigate'),'yes');
 const point=new URL(nav.buildWazeUrl('30.04, 31.23'));
 assert.equal(point.searchParams.get('ll'),'30.04,31.23');assert.equal(point.searchParams.has('q'),false);
 assert.equal(nav.buildWazeUrl('91, 31.23'),null);assert.equal(nav.buildWazeUrl(''),null);
});
