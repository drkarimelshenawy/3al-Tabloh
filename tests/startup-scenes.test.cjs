'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');
const source=read('assets/startup-scenes.js');
function mounted({kind='app',search='',hash='',framed=false,reduced=false,hidden=false,seen=false}={}){
 const w={addEventListener(){}},events=[];
 const context={URL,URLSearchParams,window:w,location:{search,hash},sessionStorage:{getItem:()=>seen?'1':null},
  matchMedia:()=>({matches:reduced}),document:{currentScript:{dataset:{startup:kind},src:'https://app.invalid/assets/startup-scenes.js?v=1'},hidden,documentElement:{dataset:{}},readyState:'loading',addEventListener:n=>events.push(n)}};
 w.top=framed?{}:w;
 vm.runInNewContext(source,context);
 return events.includes('DOMContentLoaded');
}
test('only normal application entry is animated, once per browsing session',()=>{
 assert(mounted());assert(mounted({hash:'#/home'}));
 for(const opt of [{seen:true},{hash:'#/settings/about'},{search:'?action=update'},{reduced:true},{hidden:true},{framed:true}])assert(!mounted(opt));
});
test('direct standalone cockpit routes get distinct Drive and AutoHome intros',()=>{
 assert(mounted({kind:'cockpit',search:'?mode=drive'}));
 assert(mounted({kind:'cockpit',search:'?mode=autohome'}));
 assert(!mounted({kind:'cockpit',search:'?mode=drive&nearby=hospital'}));
 assert(!mounted({kind:'cockpit',search:'?mode=autohome&panel=launcher'}));
 assert(mounted({kind:'drive',search:'?mode=drive'}));
 for(const opt of [{search:''},{search:'?mode=autohome'},{search:'?mode=drive',framed:true},{search:'?mode=drive',reduced:true}])assert(!mounted({kind:'drive',...opt}));
});
test('production entry points include the shared startup assets in the offline shell',()=>{
 const root=read('index.html'),drive=read('cockpit/index.html'),sw=read('sw.js');
 assert.match(root,/<body><script src="assets\/startup-scenes\.js\?v=3" data-startup="app"/);
 assert.match(drive,/<body[^>]*>\s*<script src="\.\.\/assets\/startup-scenes\.js\?v=6" data-startup="cockpit"/);
 for(const ext of ['js','css'])for(const rev of [3,ext==='js'?6:5])assert(sw.includes('./assets/startup-scenes.'+ext+'?v='+rev));
 const css=read('assets/startup-scenes.css');assert.match(css,/pointer-events:none/);assert.match(css,/prefers-reduced-motion:reduce/);
});

test('Android launch and the app boot share a dark field without the old badge',()=>{
 const brand=read('scripts/brand-android.py'), native=JSON.parse(read('capacitor.config.json'));
 const boot=read('src/app/02-alerts-and-drawer.part').match(/function splash\(\)\{[^\n]*/)[0];
 assert.equal(native.backgroundColor,'#070D16');
 assert.match(brand,/"windowSplashScreenAnimatedIcon": "@drawable\/tabloh_startup_blank"/);
 assert.match(brand,/"android:windowBackground": "@color\/tabloh_startup_background"/);
 assert.match(boot,/tabloh-app-boot/);assert.doesNotMatch(boot,/logo-round|splash-mark/);
});
test('Drive intro uses inlined SVG assets and retains real error recovery',()=>{
 assert.match(source,/stage\.innerHTML=driveScene\(\)/);
 assert.match(source,/tabloh-drive-route/);
 assert.match(source,/driveEntry='recovery'/);
 assert.match(read('assets/startup-scenes.css'),/data-drive-entry=cinematic[^\n]+#cockpitEntry\{visibility:hidden/);
});

test('splash motion avoids per-frame JS layout and animates the vector without a remote image',()=>{
 const css=read('assets/startup-scenes.css');
 assert.doesNotMatch(source,/requestAnimationFrame|stage\.style\.(?:left|top|width|height)/);
 assert.doesNotMatch(source,/photo\.decode\(\)|fetch\(/);
 assert.match(source,/layer\.classList\.add\('is-playing'\)/);
 assert.match(css,/@keyframes boot-lights/);
 assert.match(css,/@keyframes boot-drive-needle/);
 assert.match(css,/@keyframes boot-drive-route/);
});
