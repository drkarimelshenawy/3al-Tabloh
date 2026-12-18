'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync('cockpit/hybrid-navigation.js','utf8');
function part(from,to){
 const a=src.indexOf(from),b=src.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a,'production hooks preserved');
 return src.slice(a,b);
}
function setup({saved, supported=true, moving=false, guiding=false, requesting=false, storageBlocked=false, mapReady=true}={}){
 const pref='tabloh-driving-map-renderer-v1';
 const data=new Map(saved===undefined?[]:[[pref,saved]]);
 const writes=[],engines=[],buttons=[];
 data.set('fixture:garage','vehicle-1');data.set('fixture:trips','trip-1');data.set('fixture:theme','circuit');
 const node=()=>({children:[],style:{},append(...x){this.children.push(...x)},prepend(x){this.children.unshift(x)},setAttribute(k,v){this[k]=v},addEventListener(){}});
 const context={
  capMapPreview:{getPlatform:()=>supported?'android':'web',isPluginAvailable:()=>supported},
  root:{localStorage:{getItem:k=>data.get(k)??null,setItem(k,v){if(storageBlocked)throw Error('denied');writes.push([k,v]);data.set(k,v)}}},
  doc:{createElement:node},say:(_ar,en)=>en,settingsDialog:node(),parent:node(),safe:()=>!moving,
  button:(label,click,parent)=>{const b=node();b.click=click;b.label=label;buttons.push(b);parent.append(b);return b;},
  guiding,requesting,map:mapReady?{}:null,engines,
  // Only actual native map construction is instrumented; renderer selection and
  // the real settings handlers are extracted verbatim from the production file.
  showNativeMap:()=>{engines.push('maplibre');return {};},
  panel:{classList:{add(){}}},syncMapVisibility(){},
  L:{map:()=>({setView(){engines.push('leaflet');return {};},on(){}}),tileLayer:()=>({})},
  headingUI:null,mapBox:{addEventListener(){}},mapIsVisible:()=>false
 };
 vm.createContext(context);
 const selection=part("  const supportsNativeRenderer=","  function showLiveCard(on){");
 const choice=part("  function addRendererChoice(parent){","  function showNativeMap(view){");
 const creation=part("  function initMap(view){","   routeRenderer=L.canvas")+"\n  }\n";
 vm.runInContext(selection+choice+creation,context);
 vm.runInContext("function switchRenderer(){map=null;initMap()} addRendererChoice(parent); this.open=()=>{map=null;initMap()};",context);
 return {data,writes,engines,buttons,open:()=>context.open(),press:key=>buttons.find(b=>b.label.startsWith(key)).click()};
}
test('fresh and upgraded Android navigation defer native map creation',()=>{
 for(const saved of [undefined,'leaflet','maplibre','invalid']){
  const s=setup({saved});s.open();
  assert.deepEqual(s.engines,['leaflet']);assert.deepEqual(s.writes,[]);
  assert.equal(s.data.get('tabloh-driving-map-renderer-v1'),saved);
  assert.deepEqual([...s.data.values()].slice(-3),['vehicle-1','trip-1','circuit']);
 }
});
test('explicit MapLibre works even when already saved; returning to Leaflet works',()=>{
 const s=setup({saved:'maplibre'});s.open();s.press('MapLibre');
 assert.deepEqual(s.engines,['leaflet','maplibre']);
 s.press('Leaflet');assert.deepEqual(s.engines,['leaflet','maplibre','leaflet']);
 assert.equal(s.data.get('tabloh-driving-map-renderer-v1'),'leaflet');
 const reload=setup({saved:'maplibre'});reload.open();assert.deepEqual(reload.engines,['leaflet']);
});
test('manual selection before initializing a map applies only on explicit request',()=>{
 const s=setup({mapReady:false});s.press('MapLibre');assert.deepEqual(s.engines,[]);
 s.open();assert.deepEqual(s.engines,['maplibre']);
});
test('existing driving safety, route and storage guards prevent forced activation',()=>{
 for(const flags of [{moving:true},{guiding:true},{requesting:true},{storageBlocked:true}]){
  const s=setup(flags);s.open();s.press('MapLibre');
  assert.deepEqual(s.engines,['leaflet']);assert.deepEqual(s.writes,[]);
 }
});
test('web retains Leaflet and does not expose native renderer controls',()=>{
 const s=setup({saved:'maplibre',supported:false});s.open();
 assert.deepEqual(s.engines,['leaflet']);assert.deepEqual(s.buttons,[]);
});
