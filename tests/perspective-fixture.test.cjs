const test=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs');
const js=readFileSync('cockpit/hybrid-navigation.js','utf8');
const java=readFileSync('src/native/android/TablohNavigationMap.java','utf8');
const css=readFileSync('cockpit/hybrid-navigation.css','utf8');
function element(){
 const x={options:[],attributes:{},append(o){this.options.push(o)},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,cb){this[k]=cb}};
 return x;
}
function harness({guiding=false,following=false,motionReduced=false}={}){
 const start=js.indexOf("   const perspective=doc.createElement('select');");
 const end=js.indexOf("   syncPerspective(false);",start)+"   syncPerspective(false);".length;
 assert(start>=0&&end>start);
 let resize=0;const tracking=[],camera=[],mapTools=element();
 const args={doc:{createElement:element},say:(_,en)=>en,mapTools,safe:()=>true,guiding,following,vehiclePoint:[30,31],latestHeading:41,zoom:17,stale:false,
  nativeMap:{follow:(...a)=>tracking.push(a)},resizeMap:()=>resize++,move:b=>camera.push(b),reducedMotion:()=>motionReduced};
 const selector=new Function(...Object.keys(args),`let perspectiveMode='flat',tilt=0;${js.slice(start,end)};return {perspective,syncPerspective,state:()=>({perspectiveMode,tilt})}`)(...Object.values(args));
 function choose(value){selector.perspective.value=value;selector.perspective.change();}
 return {...selector,choose,layoutCount:()=>resize,camera,tracking};
}
test('actual perspective selector keeps flat, tilt and extruded settings distinct',()=>{
 const h=harness({motionReduced:true});
 assert.deepEqual(h.perspective.options.map(o=>o.value),['flat','tilt','buildings']);
 assert.deepEqual(h.state(),{perspectiveMode:'flat',tilt:0});
 h.choose('tilt');assert.deepEqual(h.state(),{perspectiveMode:'tilt',tilt:52});
 h.choose('buildings');assert.deepEqual(h.state(),{perspectiveMode:'buildings',tilt:52});
 h.choose('flat');assert.deepEqual(h.state(),{perspectiveMode:'flat',tilt:0});
 assert.deepEqual(h.camera,[false,false,false]);assert.equal(h.layoutCount(),3);
});
test('offline disables unavailable 3D geometry without dropping live guidance',()=>{
 const h=harness({guiding:true,following:true});
 h.choose('buildings');assert.equal(h.tracking.length,1);assert.equal(h.camera.length,0);
 h.syncPerspective(true);assert(h.perspective.options[2].disabled);
 assert.deepEqual(h.state(),{perspectiveMode:'tilt',tilt:52});
 h.choose('buildings');assert.equal(h.perspective.value,'tilt');assert.equal(h.tracking.length,1);
 h.choose('flat');assert.deepEqual(h.state(),{perspectiveMode:'flat',tilt:0});assert.equal(h.tracking.length,2);
});
test('native contract: hosted building height, render toggle, screen-fixed icons',()=>{
 assert.match(js,/showBuildings:perspectiveMode==='buildings'/);
 assert.match(java,/showBuildings = !"offline".equals\(nextMode\) && bounds.optBoolean\("showBuildings"\)/);
 assert.match(java,/new FillExtrusionLayer\("tabloh-building-3d", "openmaptiles"\)/);
 assert.match(java,/fillExtrusionHeight\(Expression.get\("render_height"\)\).*fillExtrusionBase\(Expression.get\("render_min_height"\)\)/);
 assert.match(java,/iconPitchAlignment\(Property\.ICON_PITCH_ALIGNMENT_VIEWPORT\)/);
 assert.match(js,/iconSize:\[26,26\],iconAnchor:\[13,13\]/);
 assert.match(css,/tabloh-map-perspective \{[\s\S]*max-inline-size:100%[\s\S]*min-block-size:44px/);
});
