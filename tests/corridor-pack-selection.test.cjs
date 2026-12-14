'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {selectPack,connect,packagesOf,covers,coverageSummary,packageProfileChoice}=require('../cockpit/native-trip.js');
const cairo=require('../offline-data/cairo-suez-balanced-v1/manifest.json');
const route=[[31.2357,30.0444],[31.236,30.045]];
const rows=cairo.maps.balanced.coverageRows;
const pack=(id,profile,total,received=0,installed=false,coverageRows=rows)=>({id,name:id,profiles:{[profile]:{total,received,installed,coverageRows}}});
test('corridor offer has exact total and remaining bytes and requires every tile on the chosen road',()=>{
 const options=[pack('bad','balanced',2,0,false,{}),pack('b','balanced',1200000,200000),pack('a','balanced',1500000)];
 const result=selectPack(options,route,1500);
 assert.equal(result?.region.id,'b');
 assert.equal(result.total,1200000);
 assert.equal(result.remaining,1000000);
 assert.equal(result.state,'available');
 assert.equal(selectPack(options,[[31.2357,30.0444],[32.5498,29.9668]],500),null);
 assert.equal(covers(rows,[[179.99,31],[-179.99,31]],0),false);
});
test('a verified installed covering package takes priority over a download',()=>{
 const options=[pack('b','balanced',1200000,200000),pack('c','extended',3000000,3000000,true)];
 const result=selectPack(options,route,1500);
 assert.equal(result.region.id,'c');assert.equal(result.state,'installed');assert.equal(result.remaining,0);
});
test('routing consults a covering verified package, rejects route escapes, and returns no fake off-device result',async()=>{
 const calls=[];
 const bad=pack('other','balanced',1,1,true,{});
 const escape=pack('escape','balanced',1,1,true);
 const ok=pack('good','balanced',1,1,true);
 const plugin={async info(){return {packages:{other:bad,escape,good:ok}}},async route(q){
  calls.push(q.packageId);return {code:'Ok',routes:[{geometry:{coordinates:q.packageId==='escape'?[route[0],[32,29.5],route[1]]:route}}]};
 }};
 const core={route:r=>r,meters:()=>0};
 const bridge=await new Promise(resolve=>{
  const instance=connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>resolve(instance));
 });
 assert.equal(await bridge.route([30,31],route[1],false,core),null);
 assert.deepEqual(calls,[]);
 assert.equal((await bridge.route(...route,false,core))[0].area,'good');
 assert.deepEqual(calls,['escape','good']);
 assert.equal(packagesOf({packages:{'../escape':ok}}).length,0);
});
test('resume uses the same package id, forces Wi-Fi when requested, and only returns ready after confirmed installed state',async()=>{
 const calls=[],progress=[];
 let installed=false;
 const plugin={async info(){return {packages:{mine:pack('mine','balanced',300,installed?300:100,installed)}}},
  async download(opts){calls.push(opts);installed=true;},async pause(){}};
 const bridge=await new Promise(resolve=>{
  const instance=connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>resolve(instance));
 });
 assert.equal(await bridge.download(new AbortController().signal,p=>progress.push(p),'balanced',true,'mine'),true);
 assert.deepEqual(calls,[{packageId:'mine',wifiOnly:true,profile:'balanced'}]);
 assert.deepEqual(progress,[{received:100,total:300},{received:300,total:300}]);
});

test('coverage envelope uses real tiles without promising covered gaps',()=>{
 const bounds=coverageSummary(rows);
 assert.ok(bounds[0]<=route[0][0]&&bounds[2]>=route[0][0]);
 assert.ok(bounds[1]<=route[0][1]&&bounds[3]>=route[0][1]);
 const disjoint={8000:[[8100,8101],[8109,8110]],8002:[[8100,8110]]};
 const [west,south,east,north]=coverageSummary(disjoint);
 assert.ok(west<east&&south<north);
 assert.equal(covers(disjoint,[[west+.01,south+.01],[east-.01,north-.01]],0),false);
 assert.equal(coverageSummary({'-1':[[0,1]],8000:[[9,2],[0,16384],[0,'5']]}),null);
});

test('malformed manifest bands never throw or pretend to cover a route',()=>{
 const bad={...rows};
 const point=route[0];
 const tileRow=Math.floor((1-Math.asinh(Math.tan(point[1]*Math.PI/180))/Math.PI)*(2**14)/2);
 bad[tileRow]=[null,{},"000000",["0","16383"],[-1,16384],[0,16384]];
 assert.equal(covers(bad,route,0),false);
 assert.equal(selectPack([pack('invalid','balanced',500,0,false,bad)],route,0),null);
 const mixed={...rows,[tileRow]:[null,...rows[tileRow]]};
 assert.equal(covers(mixed,route,0),true,'valid bands in a mixed index still work');
});
test('non-boolean installation metadata cannot enable offline routing',async()=>{
 const invalid=pack('unsafe','balanced',800,0,'false');
 const good=pack('legit','balanced',900,100,false);
 const choice=selectPack([invalid,good],route,1500);
 assert.equal(choice.state,'available');
 let called=false;
 const plugin={async info(){return {packages:{unsafe:invalid}}},async route(){called=true;}};
 const bridge=await new Promise(resolve=>{
  const instance=connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>resolve(instance));
 });
 assert.equal(await bridge.route(...route,false,{}),null);
 assert.equal(called,false);
});


test('package metadata used by the settings UI is normalized before displaying readiness',()=>{
 const [only]=packagesOf({packages:{trusted:{
  name:'Test',downloading:'false',roadsInstalled:'false',installed:'true',
  profiles:{
   bad:{total:55,installed:true},
   economy:{total:-1,installed:true},
   balanced:{total:300,received:900,installed:'true',mapInstalled:'no'},
   extended:{total:800,received:200,installed:true}
  }
 }}});
 assert.deepEqual(Object.keys(only.profiles),['balanced','extended']);
 assert.equal(only.profiles.balanced.received,300);
 assert.equal(only.profiles.balanced.installed,false);
 assert.equal(only.profiles.balanced.mapInstalled,false);
 assert.equal(only.profiles.extended.installed,false);
 assert.equal(only.installed,false);
 assert.equal(only.roadsInstalled,false);
 assert.equal(only.downloading,false);
 assert.deepEqual(packagesOf({packages:{bad:{profiles:{balanced:{total:NaN}}}}}),[]);
});

test('a package without the preferred profile keeps only its real download choices',()=>{
 const onlyEconomy={economy:{total:200}};
 assert.deepEqual(packageProfileChoice(onlyEconomy,'balanced'),{options:['economy'],selected:'economy'});
 const all={...onlyEconomy,balanced:{total:300},extended:{total:400}};
 assert.equal(packageProfileChoice(all,'extended').selected,'extended');
 assert.equal(packageProfileChoice(all,'not-available').selected,'balanced');
 assert.deepEqual(packageProfileChoice({},'extended'),{options:[],selected:''});
});

test('explicit missing maps or shared roads override aggregate installed status and prevent routing',async()=>{
 const mk=(id,mapInstalled,roadsInstalled)=>{
  const row=pack(id,'balanced',300,300,true);
  row.installed=true;row.roadsInstalled=roadsInstalled;
  row.profiles.balanced.mapInstalled=mapInstalled;
  return row;
 };
 const rows={noMap:mk('noMap',false,true),noRoad:mk('noRoad',true,false),ready:mk('ready',true,true)};
 const raw={packages:{'no-map':rows.noMap,'no-road':rows.noRoad,ready:rows.ready}};
 const checked=packagesOf(raw);
 assert.deepEqual(checked.map(p=>[p.id,p.installed,p.profiles.balanced.installed]),[
  ['no-map',false,false],['no-road',false,false],['ready',true,true]
 ]);
 assert.equal(selectPack([rows.noMap,rows.noRoad],route,1500).state,'available');
 const calls=[];
 const plugin={async info(){return raw},async route({packageId}){
  calls.push(packageId);return {code:'Ok',routes:[{geometry:{coordinates:route}}]};
 }};
 const bridge=await new Promise(resolve=>{
  const instance=connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>resolve(instance));
 });
 assert.equal((await bridge.route(...route,false,{route:r=>r,meters:()=>0}))[0].area,'ready');
 assert.deepEqual(calls,['ready']);
});

test('same package ID can gain or lose real coverage without cached route offers leaking across refresh',async()=>{
 let index={},reads=0,received=0;
 const source=new Proxy(route,{get(target,key,receiver){
  if(key===Symbol.iterator)reads++;
  return Reflect.get(target,key,receiver);
 }});
 const plugin={
  async info(){return {packages:{corridor:pack('corridor','balanced',300,received,false,structuredClone(index))}};},
  async download(){},async pause(){}
 };
 const bridge=await new Promise(resolve=>{
  const instance=connect({getPlatform:()=> 'android',isPluginAvailable:()=>true,registerPlugin:()=>plugin},()=>resolve(instance));
 });
 const refresh=()=>bridge.download(new AbortController().signal,()=>{},'balanced',false,'corridor');
 assert.equal(bridge.plan(source,1500),null);
 index=rows;await refresh();
 assert.equal(bridge.plan(source,1500)?.bytes,300);
 const before=reads;
 received=100;await refresh();
 assert.equal(bridge.plan(source,1500)?.bytes,200);
 assert.equal(reads,before,'a progress-only refresh need not re-walk route coordinates');
 index={};await refresh();
 assert.equal(bridge.plan(source,1500),null,'same ID must not keep a stale positive offer');
});
