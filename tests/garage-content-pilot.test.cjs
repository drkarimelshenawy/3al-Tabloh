'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const manager=require('../assets/tabloh-asset-manager.js');
const asset=fs.readFileSync(require.resolve('../content/downloads/garage-sedan-blue-v1.png'));
const code=fs.readFileSync(require.resolve('../assets/tabloh-garage-content.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 const origin='https://tabloh.example',scope=origin+'/preview',settings=new Map(),rows=new Map();
 let count=0, fail=false, car={id:'a',vehicleKind:'car'};
 const fallback='/assets/car-sedan-generic.jpg', revoked=[];
 function card(id){
  const image={isConnected:true,src:fallback,alt:'Car',dataset:{},getAttribute:()=>image.src,setAttribute:(_,v)=>{image.src=v}};
  return {image,querySelector:s=>s.includes('button')?{dataset:{view:id}}:image};
 }
 const cards=[card('a'),card('b')];
 function load(at=origin){
  const events=new Map();
  const root={document:{currentScript:{src:scope+'/assets/tabloh-garage-content.js'},documentElement:{lang:'en'},querySelectorAll:()=>cards},location:{origin:at},
   addEventListener:(n,f)=>events.set(n,f),URL:{createObjectURL:()=> 'blob:verified-'+Math.random(),revokeObjectURL:u=>revoked.push(u)},
   Image:class{async decode(){}},localStorage:{getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v),removeItem:k=>settings.delete(k)},
   TablohActiveVehicle:{open:async()=>({close(){}}),list:async()=>({active:car})},
   TablohAssetManager:{EMPTY_MANIFEST:manager.EMPTY_MANIFEST,open:opts=>manager.open({...opts,
    store:{get:async id=>rows.get(id),put:async(id,v)=>rows.set(id,v),delete:async id=>rows.delete(id)},
    availableBytes:async()=>10_000_000,subtle:crypto.subtle,decoder:async()=>({width:384,height:192,close(){}}),
    fetcher:async url=>{
     count++;if(fail)throw Error('offline');
     assert.equal(url,scope+'/content/downloads/garage-sedan-blue-v1.png');
     const r=new Response(asset,{headers:{'content-type':'image/png','content-length':String(asset.length)}});
     Object.defineProperty(r,'url',{value:url});return r;
    }
   })}
  };
  vm.runInNewContext(code,{window:root,URL,Blob});return {api:root.TablohGarageContent,events};
 }
 return {load,cards,fallback,revoked,count:()=>count,fail:v=>{fail=v},car:v=>{car=v}};
}
test('the pilot is opt-in, origin-scoped and verified before the Garage uses it',async()=>{
 const f=fixture(),{api}=f.load(),m=api.open('1.1.7');
 assert.equal((await f.load('http://tabloh.example').api.open().list()).length,0);
 assert.equal((await m.list()).length,1);assert.equal(f.count(),0);
 await assert.rejects(api.select(m,'a'),/unavailable/);
 f.fail(true);await assert.rejects(m.download(api.ID));api.renderGarage();
 assert.equal(f.cards[0].image.src,f.fallback);
 f.fail(false);await m.download(api.ID);assert.equal((await m.info(api.ID)).status,'installed');
 f.car({id:'b',vehicleKind:'car'});await assert.rejects(api.select(m,'a'),/vehicle-changed/);
 f.car({id:'a',vehicleKind:'car',photoData:'existing'});assert.equal(await api.activeCar(),null);
 f.car({id:'a',vehicleKind:'car'});await api.select(m,'a');
 await assert.rejects(m.remove(api.ID),/asset-in-use/);
 const networkCount=f.count();f.fail(true);
 const {api:offlineApi,events}=f.load();offlineApi.renderGarage();await flush();
 assert.match(f.cards[0].image.src,/^blob:verified-/);assert.equal(f.cards[1].image.src,f.fallback);
 assert.equal(f.count(),networkCount);
 offlineApi.clear();events.get('storage')({key:null});
 assert.equal(f.cards[0].image.src,f.fallback);assert.equal(f.revoked.length,1);
 await m.remove(api.ID);
});
