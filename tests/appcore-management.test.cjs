'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const file=name=>fs.readFileSync(name,'utf8');
const valid={schemaVersion:1,revision:3,features:{assistant:'beta',drive:'on',autohome:'on'},fuel:{revision:1,publishedAt:1777171000000,effectiveAt:1777171000000,prices:{petrol80:20,petrol92:22,petrol95:24,diesel:20,cng:10}}};
const key='3al-tabloh:appcore-management:v1';
function boot(cached){
 const storage=new Map(cached?[[key,JSON.stringify(cached)]]:[]),requests=[],calls=[];
 const root=new EventTarget();
 root.document=new EventTarget();
 root.localStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
 root.fetch=(url,opts)=>{calls.push({url,opts});return new Promise(resolve=>requests.push(resolve))};
 vm.runInNewContext(file('assets/appcore-management.js'),{window:root,Event,AbortSignal});
 const finish=(payload,status=200)=>requests.shift()({ok:status===200,text:async()=>JSON.stringify(payload)});
 return {root,finish,calls};
}
test('defaults leave existing app usable offline, transport sends no credentials, controls transition independently',async()=>{
 const {root,calls,finish}=boot(),api=root.TablohManagement;
 assert.equal(api.get(),null);assert.equal(api.status('assistant'),'beta');assert.equal(api.allowed('autohome'),true);
 let changes=0;root.addEventListener('tabloh-management-change',()=>changes++);
 const pending=api.refresh();assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/management');
 assert.equal(calls[0].opts.credentials,'omit');
 finish({...valid,features:{assistant:'final',drive:'off',autohome:'hidden'}});await pending;
 assert.equal(changes,1);assert.equal(api.status('assistant'),'final');assert.equal(api.allowed('drive'),false);assert.equal(api.status('autohome'),'hidden');
});
test('cache survives unavailable API, rollback, invalid modes and rolled-back tariff',async()=>{
 const {root,finish}=boot(valid),api=root.TablohManagement;
 let pending=api.refresh();finish({},503);await pending;assert.equal(api.get().revision,3);
 pending=api.refresh({force:true});finish({...valid,revision:2,features:{assistant:'hidden',drive:'hidden',autohome:'hidden'}});await pending;
 assert.equal(api.status('assistant'),'beta');
 pending=api.refresh({force:true});finish({...valid,revision:4,fuel:null});await pending;
 assert.equal(api.get().revision,3);
 pending=api.refresh({force:true});finish({...valid,revision:4,features:{...valid.features,drive:'fake'}});await pending;
 assert.equal(api.get().revision,3);
 pending=api.refresh({force:true});finish({...valid,revision:4,features:{...valid.features,drive:'off'}});await pending;
 assert.equal(api.get().revision,4);assert.equal(api.status('drive'),'off');assert.equal(api.get().fuel.revision,1);
});
test('fuel marker wires only the dedicated subscribed Android channel and authority',()=>{
 assert.match(file('src/native/android/AppCoreNotificationTopics.java'),/FUEL_PRICES=PREFIX\+"fuel_prices_v1"/);
 const java=file('src/native/android/AppCoreFuelPriceNotice.java');
 for(const part of ['appcore_fuel_prices_v1','tabloh-fuel-prices-v1','#/settings/fuel','!published(revision)','AppCoreManagedNotifications.allowed(c)','last",revision'])assert.ok(java.includes(part),part);
 assert.match(file('src/native/android/AppCoreUpdateNotice.java'),/AppCoreFuelPriceNotice\.receive/);
 assert.match(file('src/native/android/TablohAppCorePlugin.java'),/drivers\|notifications\|about\|fuel/);
});
