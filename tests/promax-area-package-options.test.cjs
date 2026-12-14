'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {covers,packageOffers,selectPack,areaPackageChoices}=require('../cockpit/native-trip.js');
const manifest=require('../offline-data/cairo-suez-balanced-v1/manifest.json');
const route=[[31.2357,30.0444],[31.236,30.045]];
const rows=manifest.maps.balanced.coverageRows;
const p=(total,received=0,installed=false,coverageRows=rows)=>({total,received,installed,coverageRows});
const packages=[{id:'one',name:'One',profiles:{economy:p(300,100),balanced:p(400,0),extended:p(600,0,false,{})}},{id:'two',name:'Two',profiles:{extended:p(800,800,true),balanced:p(500,400)}},{id:'no',name:'No coverage',profiles:{economy:p(1,0,false,{})}}];
test('area lists all covering profiles and excludes missing tile coverage',()=>{
 const offers=packageOffers(packages,route,0);
 a.equal(offers.length,4);a.equal(offers[0].state,'installed');a.equal(offers[0].remaining,0);
 a.equal(offers.find(x=>x.region.id==='one'&&x.region.profile==='economy').remaining,200);
 a.equal(offers.some(x=>x.region.id==='no'||x.region.id==='one'&&x.region.profile==='extended'),false);
 a.deepEqual(selectPack(packages,route,0),offers[0]);
});
test('package and profile changes remain inside exact covering pairs',()=>{
 const offers=packageOffers(packages,route,0);
 a.deepEqual(areaPackageChoices(offers,'one','extended'),{ids:['two','one'],selected:'one',options:['economy','balanced'],profile:'economy'});
 a.deepEqual(areaPackageChoices(offers,'two','balanced'),{ids:['two','one'],selected:'two',options:['balanced','extended'],profile:'balanced'});
 a.deepEqual(areaPackageChoices(offers,'no','economy'),{ids:['two','one'],selected:'two',options:['balanced','extended'],profile:'extended'});
 a.deepEqual(areaPackageChoices([],'one','economy'),{ids:[],selected:'',options:[],profile:''});
});
test('invalid area or a coverage hole cannot become a downloadable offer',()=>{
 a.deepEqual(packageOffers(packages,[[31,30],[NaN,30]],0),[]);
 a.deepEqual(packageOffers(packages,route,-1),[]);
 a.deepEqual(packageOffers(packages,[[31.2357,30.0444],[32.5498,29.9668]],500),[]);
 const tile=Math.floor((1-Math.asinh(Math.tan(route[0][1]*Math.PI/180))/Math.PI)*(2**14)/2);
 const hole={...rows,[tile]:[]};
 a.equal(covers(hole,route,0),false);
 a.deepEqual(packageOffers([{id:'hole',profiles:{balanced:p(100,0,false,hole)}}],route,0),[]);
});
test('explicit missing component flags cannot advertise installed packages',()=>{
 const incomplete={id:'partial',roadsInstalled:false,profiles:{balanced:{...p(100,60,true),mapInstalled:true}}};
 const [offer]=packageOffers([incomplete],route,0);
 a.equal(offer.state,'available');a.equal(offer.remaining,40);
});
