'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const ui=readFileSync('assets/garaj-pro-ui.js','utf8');
const read=f=>readFileSync(f,'utf8');
const context=vm.createContext({});
vm.runInContext(ui,context);
const {semanticIcon,img}=context.TablohGarajProUI;
test('the app navigation and dashboard glyphs have distinct, consistent geometry',()=>{
 const keys=['home','cars','maintenance','reports','more','menu','bell','diagnostics','map','music','apps','phone','battery','usb','bluetooth','wifi','other'];
 const glyphs=keys.map(semanticIcon);
 assert.equal(new Set(glyphs.map(icon=>icon.slice(icon.indexOf('<g')))).size,keys.length);
 for(const icon of glyphs){
  assert.match(icon,/^<svg .*width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">/);
  assert.match(icon,/<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">/);
  assert.doesNotMatch(icon,/<(?:img|script|image)\b|https?:/);
 }
});
test('invalid or inherited lookup keys fall back without interpolating caller data',()=>{
 for(const input of ['<img src=x onerror=alert(1)>','constructor','toString','__proto__','missing'])assert.equal(semanticIcon(input),semanticIcon('other'));
});
test('navigation, drawer and document icons switch to the family while pump art stays raster',()=>{
 for(const key of ['bell','oil','tyres','maintenance'])assert.match(img(key),/^<svg /);
 assert.match(img('license','indicators'),/data-icon="license"/);
 assert.match(img('fuel'),/src="assets\/garaj-pro\/icons\/fuel\.png"/);
 assert.match(img('emptyfuel','illustrations','gpro-empty-art'),/illustrations\/emptyfuel\.png/);
 const shell=read('src/app/02-alerts-and-drawer.part'),header=read('src/app/01-foundation-routing.part');
 assert.match(shell,/function drawerIcon\(name\)\{return TablohGarajProUI.semanticIcon\(name\)\}/);
 assert.match(shell,/function navIcon\(name\).*semanticIcon\(name\)/);
 assert.match(header,/global-menu.+semanticIcon\('menu'\)/);
 assert.match(header,/src="assets\/studio\/header-logo\.webp"/);
 assert.match(read('assets/garaj-pro.css'),/\[dir=rtl\].*\[data-icon="back"\].*scaleX\(-1\)/);
});
test('standalone module navigation renders the same family without erasing its text labels',()=>{
 const slots=[{key:'home',innerHTML:''},{key:'cars',innerHTML:''},{key:'settings',innerHTML:''}];
 for(const slot of slots){slot.querySelector=()=>slot.innerHTML.includes('tabloh-line-icon');slot.firstElementChild={classList:{add:()=>{}}};}
 const anchors=slots.map(slot=>({getAttribute:()=> '../index.html#/'+slot.key,querySelector:()=>slot}));
 const labeled={dataset:{ar:'السيارات',en:'Cars'}};
 const doc={
  currentScript:{src:'https://example.test/assets/module-shell.js'},
  documentElement:{dataset:{},classList:{contains:()=>false}},
  querySelectorAll:()=>[labeled],querySelector:q=>q==='.unified-module-nav'?{querySelectorAll:()=>anchors,setAttribute:()=>{}}:null,
  addEventListener:()=>{},
 };
 const self={addEventListener:()=>{}};self.parent=self;
 const ctx=vm.createContext({document:doc,window:self,URL,matchMedia:()=>({matches:false,addEventListener:()=>{}}),localStorage:{getItem:()=> 'en'}});
 vm.runInContext(ui,ctx);vm.runInContext(read('assets/module-shell.js'),ctx);
 assert.deepEqual(slots.map(s=>s.innerHTML),[semanticIcon('home'),semanticIcon('cars'),semanticIcon('settings')]);
 assert.equal(labeled.textContent,'Cars');
});
test('home, onboarding and report glyphs do not render platform-dependent emoji',()=>{
 const onboarding=read('src/app/02-alerts-and-drawer.part'),home=read('src/app/03-access-and-vehicles.part'),profile=read('src/app/05-vehicle-profile.part');
 assert.match(onboarding,/x\.features\.map\(f=>.*semanticIcon\(f\[0\]\)/);
 assert.match(home,/homeIcon\(v\.vehicleKind==='scooter_electric'\?'lightning':'fuel'\)/);
 assert.match(profile,/report-icon blue.*semanticIcon\('fuel'\)/);
 for(const source of [onboarding,home,profile])assert.doesNotMatch(source,/\p{Emoji_Presentation}/u);
});
