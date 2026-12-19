'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {themes,define}=require('../cockpit/theme-board-definition.js');
const {candidate,place,show,drop}=require('../cockpit/theme-board.js');
test('registered themes specify a backdrop, known defaults and two presets per surface',()=>{
 assert.equal(themes.obsidian.geometry.columns,12);
 assert.equal(themes.obsidian.background.provider,'appearance-runtime');
 assert.ok(themes.obsidian.surfaces.autohome.cards.find(x=>x.id==='weather'));
 assert.ok(themes.obsidian.surfaces.drive.cards.find(x=>x.id==='speed'));
 assert.throws(()=>define({id:'demo',background:{kind:'remote',provider:'bad'},surfaces:{}}));
 assert.throws(()=>define({id:'demo',background:{kind:'solid',provider:'local'},surfaces:{
  autohome:{cards:[{id:'speed',variant:'theme'}],presets:{landscape:'test',portrait:'demo'}}
 }}));
});
test('move and four-corner resize preserve empty space, previous state and bounds',()=>{
 const frame={cells:['3/3/7/7','3/7/7/10'],hidden:[],tones:{}};
 const valid=f=>f.cells[0]!=='3/4/7/8';
 assert.equal(candidate(frame.cells[0],'nw',-1,-1),'2/2/7/7');
 assert.equal(candidate(frame.cells[0],'ne',1,-2),'1/3/7/8');
 assert.equal(candidate(frame.cells[0],'sw',-1,1),'3/2/8/7');
 assert.equal(candidate(frame.cells[0],'se',2,1),'3/3/8/9');
 assert.equal(place(frame,0,'move',1,0,valid),null);
 assert.equal(place(frame,0,'move',-3,0,valid),null);
 assert.equal(place(frame,0,'move',1,2,valid).cells[0],'5/4/9/8');
 assert.deepEqual(frame.cells,['3/3/7/7','3/7/7/10']);
});
test('hidden card can be added into a valid free position without changing neighbors',()=>{
 const frame={cells:['1/1/5/5','1/1/3/3'],hidden:['media'],tones:{}};
 const next=show(frame,['clock','media'],'media',f=>Number(f.cells[1].split('/')[1])>=5);
 assert.deepEqual(next.cells,['1/1/5/5','1/5/3/7']);
 assert.deepEqual(next.hidden,[]);
 assert.deepEqual(frame.hidden,['media']);
});

test('Obsidian authored cells match the live grid adapter in both directions',()=>{
 const {originalGrids}=require('../cockpit/pro-autohome-layout.js');
 const home=themes.obsidian.surfaces.autohome.presets;
 assert.equal(home.portrait,originalGrids.obsidian.tall);
 assert.equal(home.landscape,originalGrids.obsidian.wide);
 assert.throws(()=>define({id:'invalid-grid',background:{kind:'solid',provider:'local'},surfaces:{
  autohome:{cards:[{id:'map',variant:'theme'}],presets:{portrait:['1/1/14/13'],landscape:['1/1/13/13']}}
 }}));
});

test('one reusable format can declare a theme for only one mode',()=>{
 const solo=define({id:'solo',title:{ar:'سولو',en:'Solo'},background:{kind:'solid',provider:'appearance-runtime'},surfaces:{autohome:{
  cards:[{id:'map',variant:'soft'}],presets:{portrait:['1/1/13/13'],landscape:['1/1/13/13']}
 }}});
 assert.deepEqual(solo.modes,['autohome']);
 assert.equal(solo.title.ar,'سولو');
 assert.equal(solo.surfaces.autohome.cards[0].variant,'soft');
 assert.equal(solo.surfaces.drive,undefined);
});

test('the five featured definitions follow the existing appearance layouts and home grids',()=>{
 const core=require('../design-studio/core.js');
 const {originalGrids}=require('../cockpit/pro-autohome-layout.js');
 assert.deepEqual(Object.keys(themes).filter(id=>!core.experimental.includes(id)&&!core.autohomeThemes.includes(id)),core.featured);
 for(const id of core.featured){
  const theme=themes[id];
  for(const mode of ['drive','autohome'])assert.equal(theme.surfaces[mode].layout,core.composition(mode,id).layout);
  assert.deepEqual(theme.surfaces.autohome.presets.portrait,originalGrids[id].tall);
  assert.deepEqual(theme.surfaces.autohome.presets.landscape,originalGrids[id].wide);
 }
});

test('dragging over another optional card exchanges locations without changing card settings',()=>{
 const frame={cells:['1/1/5/5','1/5/7/10','7/1/13/13','5/1/7/5'],hidden:['weather'],tones:{media:'#aabbcc'},variants:{prayer:'soft'}};
 const slots=['media','prayer','map','weather'];
 const moved=drop(frame,slots,0,'move',4,0,1,['map'],()=>true);
 assert.deepEqual(moved,{...frame,cells:['1/5/7/10','1/1/5/5','7/1/13/13','5/1/7/5']});
 assert.deepEqual(frame.cells,['1/1/5/5','1/5/7/10','7/1/13/13','5/1/7/5']);
});
test('drag swap cannot move protected or hidden cards or bypass board validation',()=>{
 const frame={cells:['1/1/5/5','1/5/7/10','7/1/13/13','5/1/7/5','2/2/5/5'],hidden:['weather'],tones:{},variants:{}};
 const slots=['media','prayer','map','weather','speed'], pinned=['map','speed'];
 assert.equal(drop(frame,slots,0,'move',0,0,2,pinned,()=>true),null);
 assert.equal(drop(frame,slots,0,'move',0,0,4,pinned,()=>true),null);
 assert.equal(drop(frame,slots,2,'move',0,0,0,pinned,()=>true),null);
 assert.equal(drop(frame,slots,0,'move',0,0,3,pinned,()=>true),null);
 assert.equal(drop(frame,slots,0,'move',0,0,1,pinned,()=>false),null);
 assert.equal(drop(frame,slots,0,'move',0,3,-1,pinned,()=>true).cells[0],'4/1/8/5');
 assert.equal(drop(frame,slots,0,'se',0,1,1,pinned,()=>true).cells[0],'1/1/6/5');
});

test('experimental Sirocco is not featured, and its default vehicle and safety-critical cards are visible',()=>{
 const core=require('../design-studio/core.js'),{originalGrids,validGrid}=require('../cockpit/pro-autohome-layout.js');
 assert.equal(core.featured.length,5);
 assert.ok(core.experimental.includes('sirocco'));
 for(const mode of ['drive','autohome']){
  const def=themes.sirocco.surfaces[mode],settings=core.composition(mode,'sirocco');
  assert.equal(def.layout,settings.layout);
  assert.equal(settings.view,'three-quarter');
  assert.equal(settings.vehicleArt,'generic');
  for(const orientation of ['portrait','landscape']){
   const preset=def.presets[orientation];
   assert.equal(preset.source,'authored');
   for(const id of mode==='drive'?['vehicle','speed','map']:['vehicle','map'])assert.ok(def.cards.some(c=>c.id===id)&&!preset.hidden.includes(id));
   if(mode==='autohome'){
    const key=orientation==='portrait'?'tall':'wide';
    assert.ok(validGrid(originalGrids.sirocco[key],key,preset.hidden));
   }
  }
 }
});

test('geometry-only layouts start without optional cards and keep independent shapes',()=>{
 const {layoutPlan,catalogue,layouts}=require('../cockpit/theme-board-definition.js');
 const {fromTemplate,fillSpace,moveSpace,validSpaces}=require('../cockpit/theme-board.js');
 for(const mode of ['autohome','drive'])for(const orientation of ['portrait','landscape'])for(const id of Object.keys(layouts)){
  const slots=catalogue(themes.sirocco.surfaces[mode],mode).map(c=>c.id),required=mode==='drive'?['map','speed']:[];
  const plan=layoutPlan(id,mode,orientation),frame={cells:slots.map(()=> '2/2/5/5'),hidden:slots.slice(),tones:{},variants:{}};
  const initial=fromTemplate(frame,slots,plan,required,()=>true);
  assert.equal(initial.spaces.length,plan.length-required.length);
  assert.deepEqual(slots.filter(x=>!initial.hidden.includes(x)),required);
  assert.equal(validSpaces(initial,slots),true);
  assert.equal(validSpaces({...initial,spaces:[initial.spaces[0],initial.spaces[0]]},slots),false);
  const filled=fillSpace(initial,slots,'vehicle',0,()=>true);
  assert.equal(filled.cells[slots.indexOf('vehicle')],initial.spaces[0]);
  assert.equal(filled.spaces.length,initial.spaces.length-1);
  assert.equal(fillSpace(filled,slots,'vehicle',0,()=>true),null);
  assert.equal(moveSpace(initial,slots,0,'move',20,0,()=>true),null);
  assert.deepEqual(frame.hidden,slots);
 }
});

test('The Circuit declares a shared optional identity and only map and speed in guidance',()=>{
 const core=require('../design-studio/core.js');
 const {originalGrids,validGrid}=require('../cockpit/pro-autohome-layout.js');
 const circuit=themes.circuit;
 assert.ok(core.experimental.includes('circuit'));
 assert.ok(!core.featured.includes('circuit'));
 for(const mode of circuit.modes){
  const surface=circuit.surfaces[mode],composition=core.composition(mode,'circuit');
  assert.equal(surface.layout,composition.layout);
  assert.notEqual(composition.vehicleArt,'generic','Garage vehicle by default');
  for(const orientation of ['portrait','landscape']){
   if(mode==='drive'){
    const frame=surface.guidance[orientation];
    assert.deepEqual(surface.cards.map(c=>c.id).filter(id=>!frame.hidden.includes(id)),['map','speed']);
    assert.ok(!surface.presets[orientation].hidden.includes('vehicle'));
   }else{
    const grid=orientation==='portrait'?'tall':'wide';
    assert.ok(validGrid(originalGrids.circuit[grid],grid,originalGrids.circuit.hidden[grid]));
    assert.deepEqual(Object.keys(originalGrids.circuit.extras[grid]),['speed','trip']);
   }
  }
 }
});


test('Add can use free grid space on a filled template without dropping into a reserved outline',()=>{
 const {show,validSpaces}=require('../cockpit/theme-board.js');
 const slots=['vehicle','clock','weather'];
 const frame={cells:['1/1/13/10','1/1/7/7','2/2/5/5'],hidden:['clock','weather'],spaces:[],tones:{},variants:{}};
 const valid=next=>{
  const occupied=next.cells.filter((_,i)=>!next.hidden.includes(slots[i])).map(x=>x.split('/').map(Number));
  return occupied.every(([a,b,c,d],i)=>occupied.slice(0,i).every(([w,x,y,z])=>a>=y||c<=w||b>=z||d<=x));
 };
 const added=show(frame,slots,'clock',valid);
 assert.ok(added,'a narrow free strip can still fit a clock');
 assert.equal(added.cells[1],'1/10/7/13');
 assert.deepEqual(frame.hidden,['clock','weather']);
 const reserved={...frame,spaces:['1/10/4/13']};
 const preferred=show(reserved,slots,'clock',valid);
 assert.equal(preferred.cells[1],'1/10/4/13');
 assert.deepEqual(preferred.spaces,[]);
 assert.ok(validSpaces(preferred,slots));
});
test('sizing snaps to actual unequal CSS tracks and their gaps',()=>{
 const {gridAxis,gridDelta}=require('../cockpit/theme-board.js');
 const axis=gridAxis('18px 18px 18px 44px 44px 44px 44px 60px 60px 60px 60px 60px',600,6,3);
 assert.deepEqual(axis.lines.slice(0,5),[6,27,48,69,116]);
 assert.equal(gridDelta(axis,1,13),1);
 assert.equal(gridDelta(axis,4,13),0);
 assert.equal(gridDelta(axis,4,-13,true),-1,'edge respects the end of the preceding track');
 assert.equal(gridDelta(axis,4,26),1);
 const equal=gridAxis('none',131,5,1);
 assert.deepEqual(equal.lines.slice(0,3),[5,16,27]);
});
test('a diagonal resize keeps the free axis instead of snapping all the way back',()=>{
 const {drop}=require('../cockpit/theme-board.js');
 const frame={cells:['1/1/4/4','1/4/4/7'],hidden:[],tones:{},variants:{}};
 const valid=({cells})=>{const [r,c,b,e]=cells[0].split('/').map(Number);return e<=4;};
 const next=drop(frame,['vehicle','trip'],0,'se',2,3,-1,[],valid);
 assert.equal(next.cells[0],'1/1/7/4');
 assert.equal(next.cells[1],frame.cells[1]);
});

test('Masar is independently optional on AutoHome and keeps each authored orientation valid',()=>{
 const core=require('../design-studio/core.js');
 const shelf=require('../cockpit/appearance-shelves.js');
 const {normalizeMasarDock}=require('../cockpit/unified-chrome.js');
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 assert.deepEqual(core.autohomeThemes,['masar']);
 assert.ok(!core.featured.includes('masar'));
 assert.equal(themes.masar.surfaces.drive,undefined);
 assert.equal(core.normalize({surface:'drive',theme:'masar'}).theme,'signature');
 const home=shelf.defaults('autohome','masar');
 assert.equal(home.layout,'carmate');assert.equal(home.theme,'masar');
 assert.throws(()=>shelf.defaults('drive','masar'));
 const custom={...home,masarRoad:false,masarHeader:'compact',masarBackdrop:'#405060'};
 assert.ok(shelf.save(storage,custom));assert.deepEqual(shelf.load(storage,'autohome','masar'),custom);
 assert.equal(core.normalize({...custom,masarBackdrop:'url(evil)'}).masarBackdrop,undefined);
 const dirs=themes.masar.surfaces.autohome.presets;
 assert.notDeepEqual(dirs.landscape.cells,dirs.portrait.cells);
 assert.ok(dirs.landscape.hidden.includes('map')&&dirs.portrait.hidden.includes('vehicle'));
 assert.deepEqual(normalizeMasarDock({order:['radio','radio','wrong'],hidden:['map','bad']}),{version:1,order:['drive','radio','map','phone','apps','music'],hidden:['map','music'],apps:[]});
});


test("Masar's configured shortcut catalog caps visible actions without altering other profiles",()=>{
 const {normalizeMasarDock}=require('../cockpit/unified-chrome.js');
 const d=normalizeMasarDock(null);
 assert.deepEqual(d.order.filter(id=>!d.hidden.includes(id)),['drive','map','phone','radio','apps']);
 const a={packageName:'com.example.demo',label:'Demo'},id='app:'+a.packageName;
 const fit=normalizeMasarDock({...d,apps:[a,a],order:[id,...d.order],hidden:['music','radio'],position:'left'});
 assert.equal(fit.apps.length,1);assert.equal(fit.position,'left');
 assert.deepEqual(fit.order.filter(id=>!fit.hidden.includes(id)),[id,'drive','map','phone','apps']);
 assert.equal(themes.masar.surfaces.autohome.cards.some(c=>c.id==='drive-mode'),false);
 assert.ok(themes.masar.modes.includes('autohome'));
});


test('automatic native placement can grow beyond its placeholder with no other card moved',()=>{
 const {show,fillSpace,validSpaces}=require('../cockpit/theme-board.js');
 const slots=['map','app-widget-1'];
 const frame={cells:['1/1/3/13','2/2/6/8'],hidden:['app-widget-1'],tones:{},variants:{},spaces:[]};
 const fit=next=>{
  const [r,c,b,e]=next.cells[1].split('/').map(Number);
  return r>=3&&b-r>=3&&e-c>=8;
 };
 assert.equal(show(frame,slots,'app-widget-1',fit),null);
 const withWidget=show(frame,slots,'app-widget-1',f=>fit(f)&&validSpaces(f,slots),{expand:true});
 assert.ok(withWidget);
 assert.equal(withWidget.cells[0],frame.cells[0]);
 assert.equal(withWidget.cells[1].split('/').map(Number)[3]-withWidget.cells[1].split('/').map(Number)[1],8);
 assert.deepEqual(frame.hidden,['app-widget-1']);
 assert.equal(fillSpace({...frame,spaces:['3/1/6/7']},slots,'app-widget-1',0,fit),null);
});

test('explicit swap honors protected cards; replace drops a hidden provider reference but leaves the source immutable',()=>{
 const {swap,replaceCard}=require('../cockpit/theme-board.js');
 const slots=['map','app-widget-1','weather','trip'],provider={id:12};
 const frame={cells:['1/1/6/8','1/8/6/13','6/1/13/8','1/8/6/13'],hidden:['trip'],tones:{weather:'#fdc699'},variants:{weather:'square'},widgets:{'app-widget-1':provider}};
 assert.equal(swap(frame,slots,0,1,['map'],()=>true),null);
 const swapped=swap(frame,slots,1,2,['map'],()=>true);
 assert.deepEqual(swapped.cells,['1/1/6/8','6/1/13/8','1/8/6/13','1/8/6/13']);
 assert.deepEqual(swapped.variants,frame.variants);
 const replaced=replaceCard(frame,slots,'app-widget-1','trip',['map'],()=>true);
 assert.deepEqual(replaced.hidden,['app-widget-1']);assert.equal(replaced.widgets['app-widget-1'],undefined);
 assert.deepEqual(frame.widgets['app-widget-1'],provider);
});
