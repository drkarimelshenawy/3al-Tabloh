'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const src=fs.readFileSync(path.join(__dirname,'../cockpit/hybrid-navigation.js'),'utf8');
const start=src.indexOf('  const capMapPreview=root.Capacitor;');
const end=src.indexOf('  function showTrial(',start);
assert.ok(start>=0&&end>start,'native map preview entry point exists');
const entry=src.slice(start,end);

function scene({platform='android',plugin=true,safe=true,guiding=false,online=true,offlineMode=false,consent=true,reject=false}={}){
 const calls=[],buttons=[];
 const root={navigator:{onLine:online},confirm:()=>consent,Capacitor:{getPlatform:()=>platform,isPluginAvailable:()=>plugin,
  registerPlugin:()=>({openNativeMapPreview:async input=>{calls.push(JSON.parse(JSON.stringify(input)));if(reject)throw Error('bridge')}})}};
 const status={textContent:''};
 vm.runInNewContext(entry,{root,status,settingsTools:{},safe:()=>safe,guiding,offlineMode,enable:()=>true,
  map:{getCenter:()=>({lat:30.0444,lng:391.2357}),getZoom:()=>21},trialTheme:()=>'dark',
  button:(_,run)=>buttons.push(run),say:(_,en)=>en});
 return {calls,buttons,status};
}

test('browser, iOS, and earlier Android builds do not offer the experiment',()=>{
 for(const config of [{platform:'web'},{platform:'ios'},{plugin:false}])assert.equal(scene(config).buttons.length,0);
});
test('Android preview opens with the current viewport, clamped and wrapped',async()=>{
 const x=scene();assert.equal(x.buttons.length,1);await x.buttons[0]();
 assert.equal(x.calls.length,1);assert.equal(x.calls[0].lat,30.0444);
 assert.ok(Math.abs(x.calls[0].lon-31.2357)<1e-8);
 assert.equal(x.calls[0].zoom,19);assert.equal(x.calls[0].dark,true);
});
test('active guidance, safety lock, offline and declined confirmation preserve the existing map',async()=>{
 for(const config of [{guiding:true},{safe:false},{online:false},{offlineMode:true},{consent:false}]){
  const x=scene(config);await x.buttons[0]();assert.equal(x.calls.length,0);
 }
});
test('concurrent taps do not launch two activities',async()=>{
 const x=scene();await Promise.all([x.buttons[0](),x.buttons[0]()]);assert.equal(x.calls.length,1);
});
test('launch failure leaves a recovery message and permits another attempt',async()=>{
 const x=scene({reject:true});await x.buttons[0]();assert.match(x.status.textContent,/current map/);
 await x.buttons[0]();assert.equal(x.calls.length,2);
});
