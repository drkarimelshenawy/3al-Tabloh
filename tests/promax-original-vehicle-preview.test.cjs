'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const catalog=fs.readFileSync(require.resolve('../assets/vehicle-intake.js'),'utf8');
const library=fs.readFileSync(require.resolve('../assets/vehicle-library.js'),'utf8');
test('original artwork, personal preference and per-vehicle paint',async()=>{
const values=new Map(),events=[];
const window={localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},dispatchEvent:e=>events.push(e)};
class CustomEvent{constructor(type,options){this.type=type;this.detail=options.detail}}
const document={currentScript:{src:'https://example.test/assets/vehicle-library.js'}};
new Function('window',catalog)(window);
new Function('window','document','URL','CustomEvent',library)(window,document,URL,CustomEvent);
const a=window.TablohModels;
const car={id:'a',make:'شيفروليه',model:'لانوس',year:2019},other={...car,id:'b'};
assert.equal(window.TablohIntake.art.length,400);
assert.equal(a.artwork(car).id,'chevrolet-lanos-t150-eg2019');
assert.notEqual(a.artwork({...car,year:1900})?.year,2019);
assert.equal(a.artwork({...car,vehicleKind:'motorcycle'}),null);
assert.equal(a.artwork({...car,make:'Unknown'})??null,null);
assert.equal(a.paintColor(car),null);
assert.equal(a.setPaint(car,'#b41d28'),true);
assert.equal(a.paintColor(car),'#b41d28');
assert.equal(a.paintColor(other),null);
assert.equal(a.paintColor({...car,year:2020}),null);
assert.equal(a.setPaint(car,'url(foo)'),false);
assert.equal(a.paintColor(car),'#b41d28');
assert.equal(a.setPaint({...car,vehicleKind:'motorcycle'},'#ffffff'),false);
assert.equal(a.setPaint(car,null),true);
assert.equal(a.paintColor(car),null);
assert.deepEqual(events.map(e=>[e.type,e.detail.vehicleId]),[['tabloh-vehicle-paint','a'],['tabloh-vehicle-paint','a']]);
const p=await a.preview({...car,photoData:'data:image/png;base64,abc'});
assert.equal(p.source,'personal');
assert.equal(p.src,'data:image/png;base64,abc');
assert.equal(await a.preview({id:'z',make:'Unknown',model:'Unknown'}),null);
assert.equal(await a.preview({...car,id:''}),null);
assert.equal(a.personal({photoData:'data:image/svg+xml;base64,abc'}),null);
assert.ok(a.description(car,{my:true,year:null}).includes('year unspecified'));
assert.ok(a.description(car,a.artwork(car),true).includes('2019'));

});
