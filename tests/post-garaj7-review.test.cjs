'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('standalone appearance actually renders preview, three samples and four selected accents',()=>{
 const ctx={};ctx.globalThis=ctx;vm.runInNewContext(read('assets/garaj-pro-core.js'),ctx);vm.runInNewContext(read('assets/garaj-pro-ui.js'),ctx);
 for(const ar of [true,false])for(const accent of ['orange','teal','blue','purple']){
  const html=ctx.TablohGarajProUI.settings(ar,'dark',accent,'glow');
  assert.match(html,/class="panel pg7-preview"/);
  assert.equal((html.match(/data-pg7-background=/g)||[]).length,3);
  assert.equal((html.match(/data-gpro-accent=/g)||[]).length,4);
  assert.ok(html.includes('data-gpro-accent="'+accent+'" aria-pressed="true"'));
  assert.ok(html.includes('data-pg7-background="glow" aria-pressed="true"'));
  assert.match(html,/<details class="panel clean-disclosure app-appearance-advanced">/);
  assert.ok(html.indexOf('id="gproMode"')<html.indexOf('class="panel pg7-preview"'));
  assert.equal((html.match(/name="appAppearanceMode"/g)||[]).length,3);
 }
 const settings=read('src/app/05-vehicle-profile.part'),routes=read('src/app/01-foundation-routing.part');
 assert.match(routes,/sub==='appearance'\)return settingsAppearance/);
 assert.match(settings,/row\('appearance','sun',T\('المظهر','Appearance'\)/);
 assert.match(settings,/data-settings="\$\{key\}"/);
});
test('smart maintenance inactive hides count and settings, active shows them, source notices remain accessible',()=>{
 const ctx={};ctx.globalThis=ctx;vm.runInNewContext(read('assets/smart-maintenance.js'),ctx);vm.runInNewContext(read('assets/smart-maintenance-ui.js'),ctx);
 const off=ctx.TablohSmartUI.panel({enabled:false},0,true,{}),on=ctx.TablohSmartUI.panel({enabled:true},3,true,{});
 for(const html of [off,on]){assert.match(html,/id="smartInfo"/);assert.match(html,/<template id="smartInfoContent">/);assert.match(html,/غير معتمد رسميًا/)}
 assert.doesNotMatch(off,/id="smartSettings"/);
 assert.doesNotMatch(off.slice(0,off.indexOf('<template')),/اقتراحات/);
 assert.match(on,/id="smartSettings"/);assert.match(on,/3 اقتراحات/);assert.match(on,/id="smartToggle"[^>]*checked/);
});
test('garage view, edit and activation are independent; OBD removed only from the cards',async()=>{
 const src=read('src/app/04-maintenance-ui.part'),body=src.slice(src.indexOf('async function showCars(){'),src.indexOf('async function editVehicle('));
 let html='',opened=[],edits=[],activated=[];
 const nodes={view:{dataset:{view:'old'}},edit:{dataset:{edit:'old'}},activate:{dataset:{activate:'old'}},add:{}};
 const ctx={currentLang:'en',location:{hash:'#/cars'},app:{querySelector:()=>({})},garageVehicleMark:()=>'',all:async()=>[{id:'old',make:'Peugeot',model:'301',year:2026,status:'inactive'},{id:'now',make:'Toyota',model:'Yaris',year:2025,status:'active'}],shell:s=>{html=s},appHeader:()=>'',moduleHeader:()=>'',T:(a,b)=>b,TablohGarajProUI:{semanticIcon:()=>'',empty:()=>''},TablohGarajUI:{brandLogoHtml:()=>''},TablohBrand:{html:()=>''},vehiclePhoto:()=>'',esc:String,num:String,document:{querySelectorAll:q=>q==='[data-view]'?[nodes.view]:q==='[data-edit]'?[nodes.edit]:q==='[data-activate]'?[nodes.activate]:[],getElementById:()=>nodes.add},routePath:x=>opened.push(x),editVehicle:x=>edits.push(x),setActiveVehicle:async x=>activated.push(x),addAnotherCar(){},toast(){}};
 vm.runInNewContext(body,ctx);await ctx.showCars();
 assert.ok(html.indexOf('data-view="now"')<html.indexOf('data-view="old"'));
 assert.doesNotMatch(html,/data-gj-obd|>OBD</);
 nodes.view.onclick();nodes.edit.onclick();
 assert.deepEqual(opened,['#/cars/old']);assert.deepEqual(edits,['old']);assert.deepEqual(activated,[]);
 await nodes.activate.onclick();assert.deepEqual(activated,['old']);
});
test('native notifications use branded icons and channels and reject foreign routes',async()=>{
 const sent=[],plugin={checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),schedule:async x=>sent.push(...x.notifications),cancel:async()=>{},getPending:async()=>({notifications:[]})};
 const ctx={Date,window:{Capacitor:{isNativePlatform:()=>true,Plugins:{LocalNotifications:plugin}}},document:{querySelector:()=>null,addEventListener(){}},setTimeout:()=>0,console};
 vm.runInNewContext(read('src/native/native-platform.js'),ctx);
 const api=ctx.window.TablohPlatform.localNotifications;
 for(const [route,category] of [['#/maintenance','maintenance'],['#/settings/drivers','reminders'],['#/cars/v1?tab=docs','reminders'],['#/settings/about','alerts'],['https://evil.invalid','alerts']]){
  assert.equal(await api.notify({key:route,title:'Test',body:'a'.repeat(100),route}),true);
  const item=sent.at(-1);assert.equal(item.smallIcon,'tabloh_notification_small');assert.equal(item.largeIcon,'brand_splash_logo');assert.equal(item.channelId,'tabloh-'+category+'-v1');assert.equal(item.largeBody.length,100);
  assert.equal(item.extra.route,route.startsWith('#/')?route:'#/home');
 }
 const config=JSON.parse(read('capacitor.config.json'));
 assert.equal(config.plugins.LocalNotifications.smallIcon,'tabloh_notification_small');
 const worker=read('src/native/android/TablohReminderWorker.java'),native=read('src/native/android/TablohAppCorePlugin.java');
 assert.match(worker,/setSmallIcon\(R.drawable.tabloh_notification_small\)/);assert.match(worker,/tabloh_notification_route/);
 assert.match(native,/consumeNotificationRoute/);assert.match(native,/tabloh-updates-v1/);
 assert.match(read('scripts/configure-android.cjs'),/com.google.firebase.messaging.default_notification_icon/);
});
test('dark-mode art lifted without inversion, scoped to navigation and settings',()=>{
 const css=read('assets/garaj-pro.css'),pg=css.slice(css.indexOf('/* PG7 visual refinements'));
 assert.match(pg,/filter:brightness\(1.24\) contrast\(1.07\)/);
 assert.doesNotMatch(pg,/filter:invert/);
 assert.doesNotMatch(pg,/\.rf-machine|\.rf-display|\.rf-results|\.rf-entry/);
});
test('foreground Web Push routes only its own marked notification click',()=>{const sw=read('assets/appcore-push/sw.js'),client=read('assets/appcore-web-push.mjs');assert.match(sw,/tablohLocalPush!==true/);assert.match(sw,/\/settings\/notifications/);assert.match(client,/tablohLocalPush:true/);});
