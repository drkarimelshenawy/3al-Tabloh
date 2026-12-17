'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const {profiles,plan,preset,visibility,normalize,editingAllowed}=require('../cockpit/pro-layout.js');
test('invalid saved layout data cannot suppress critical cards or create unsupported optional slots',()=>{
 const valid=normalize({layout:'focus',order:['audio','trip'],cards:{speed:false,navigation:true},gauge:'random'});
 assert.deepEqual(visibility(valid),['speed','guidance']);
 assert.equal(valid.gauge,'pro-minimal');
 const medium=normalize({layout:'digital',order:['media','media','anything'],sizes:{media:'big'},slots:{obd:'end'}});
 assert.deepEqual(medium.order,['media','obd','trip','maintenance','prayer','weather']);
 assert.equal(medium.sizes.media,'medium');assert.equal(medium.slots.obd,'end');
 assert.equal(normalize({layout:'__proto__'}).layout,'navigation');
});
const rows=({areas})=>Array.from(areas.matchAll(/"([^"]+)"/g),x=>x[1].split(' '));
test('layouts contain only expected roles, with map and speed prioritized predictably',()=>{
 for(const id of Object.keys(profiles).filter(id=>id!=='legacy'))for(const wide of [false,true]){
  const actual=rows(plan(preset(id),{wide,available:['trip','media','obd','vehicle']})),cells=actual.flat();
  assert.equal(cells.includes('cluster'),id!=='on-the-road');
  if(id==='on-the-road'){assert.ok(cells.includes('rail'));assert.ok(cells.includes('companion'));assert.ok(visibility(preset(id)).includes('speed'));}
  assert.equal(cells.includes('navigation'),['navigation','hybrid','obsidian','silver-light','titanium-metal','on-the-road'].includes(id));
  assert.equal(cells.includes('guidance'),['digital','focus','on-the-road'].includes(id));
  assert.equal(cells.includes('obd'),['digital','hybrid','obsidian','silver-light','titanium-metal'].includes(id));
  assert.equal(cells.includes('trip'),!['focus','obsidian','silver-light'].includes(id));
  assert.ok(actual.every(row=>row.length===actual[0].length));
  for(const area of new Set(cells.filter(x=>x!=='.'))){
   const occupied=actual.flatMap((row,y)=>row.flatMap((cell,x)=>cell===area?[[x,y]]:[]));
   const xs=occupied.map(p=>p[0]),ys=occupied.map(p=>p[1]);
   assert.equal(occupied.length,(Math.max(...xs)-Math.min(...xs)+1)*(Math.max(...ys)-Math.min(...ys)+1),area+' stays rectangular');
  }
 }
 const mapFirst=rows(plan(preset('navigation'),{wide:true}))[0];
 assert.deepEqual(mapFirst,['navigation','navigation','navigation','cluster','cluster']);
 assert.deepEqual(rows(plan({...preset('navigation'),side:'end'},{wide:true}))[0],
  ['cluster','cluster','navigation','navigation','navigation']);
});
test('reorder, width and allowed slot choices do not duplicate cards or leave unavailable areas',()=>{
 const s={...preset('hybrid'),order:['media','trip','obd'],sizes:{media:'compact',trip:'wide',obd:'medium'},slots:{media:'end',obd:'start'}};
 const actual=rows(plan(s,{wide:true,available:['trip','media']}));
 assert.deepEqual(actual.slice(1),[['.','.','.','media'],['trip','trip','trip','trip']]);
 const phone=rows(plan(s,{wide:false,available:['trip','media']}));
 assert.deepEqual(phone.slice(2),[['.','.','media','media'],['trip','trip','trip','trip']]);
 assert.deepEqual(rows(plan(preset('focus'),{wide:true,guide:false})),[['cluster','cluster','cluster','cluster']]);
});
test('moving, stale or selected conflicting speed sources cannot unlock active-trip edits',()=>{
 const now=10000,gps={source:'gps',kmh:0,timestamp:9800},obd={source:'obd',kmh:0.1,timestamp:9900};
 assert.equal(editingAllowed({active:true},now),false);
 assert.equal(editingAllowed({active:true,readings:{gps}},now),true);
 assert.equal(editingAllowed({active:true,readings:{gps,obd}},now),false);
 assert.equal(editingAllowed({active:true,readings:{gps:{...gps,timestamp:2000}}},now),false);
 assert.equal(editingAllowed({active:true,readings:{gps:{...gps,timestamp:10001}}},now),false);
 assert.equal(editingAllowed({active:false,unresolvedMotion:true},now),false);
 assert.equal(editingAllowed({active:false},now),true);
 assert.equal(editingAllowed({hidden:true,readings:{gps}},now),false);
 assert.equal(editingAllowed({safety:true,readings:{gps}},now),false);
});
test('Drive Mode public API persists per-profile preferences without replacing card or service nodes',()=>{
 const data={},node=()=>({dataset:{},hidden:false,attrs:new Set(),removeAttribute(k){this.attrs.delete(k)},toggleAttribute(k,v){if(v)this.attrs.add(k);else this.attrs.delete(k)}});
 const map=node(),speed=node(),media=node(),trip=node(),guide=node(),obd=node(),vehicle=node(),saved=new Map(),events=[];
 const nodes={'.auto-nav':map,'.auto-cluster':speed,'.auto-media':media,'.auto-vehicle':vehicle,'.precision-trip':trip,
  '[data-pro-zone="guidance"],[data-pro-slot="guidance"]':guide,'[data-pro-zone="obd"],[data-pro-slot="obd"]':obd};
 const stage={...node(),children:Object.values(nodes),style:{setProperty(k,v){data[k]=v}},querySelector:s=>nodes[s]};
 const globals={},listeners={};
 const root={queueMicrotask(fn){fn()},CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail}},
  addEventListener(name,fn){globals[name]=fn},
  document:{body:{dataset:{runtime:'drive'}},readyState:'complete',querySelector:()=>stage,
   dispatchEvent(e){events.push(e)},addEventListener(name,fn){listeners[name]=fn}},
  localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../cockpit/pro-layout.js'),'utf8'),root);
 const api=root.TablohCockpitLayout;
 assert.equal(root.document.body.dataset.proProfile,'legacy');
 assert.equal(root.document.body.dataset.proLayout,undefined);
 assert.equal(guide.attrs.has('data-pro-suppressed'),false);
 assert.equal(api.update({layout:'digital',cards:{media:true},gauge:'blue-hud'}),true);
 assert.equal(root.document.body.dataset.proMapVisible,'false');
 assert.equal(nodes['.auto-nav'],map);
 assert.ok(map.attrs.has('data-pro-suppressed'));assert.ok(!guide.attrs.has('data-pro-suppressed'));
 assert.ok(!media.attrs.has('data-pro-suppressed'));assert.equal(guide.hidden,false);
 globals['tabloh-drive-navigation-summary']({detail:{phase:'guidance'}});
 assert.equal(api.update({layout:'focus'}),false);
 globals['tabloh-speed-reading']({detail:{source:'obd',kmh:0,timestamp:Date.now()}});
 assert.equal(api.update({layout:'focus'}),true);
 assert.equal(api.getState('digital').gauge,'blue-hud');
 assert.ok(obd.attrs.has('data-pro-suppressed'));
 assert.ok(events.some(e=>e.type==='tabloh-pro-layout-changed'&&e.detail.layout==='focus'));
 assert.match(data['--pro-wide-areas'],/guidance/);
 assert.equal(api.update({layout:'legacy'}),true);
 assert.equal(root.document.body.dataset.proLayout,undefined);
 assert.equal(root.document.body.dataset.proMapVisible,'true');
 assert.equal(map.attrs.has('data-pro-suppressed'),false);
 let theme='titanium';root.TablohAppearanceRuntime={current:()=>({appearance:{theme,layout:'hybrid'}})};
 assert.equal(api.update({cards:{media:false},sizes:{obd:'wide'}}),true);
 assert.equal(api.getState().cards.media,false);
 theme='crystal';assert.equal(api.getState().cards.media,true);
 assert.equal(api.update({cards:{trip:false}}),true);
 theme='titanium';assert.equal(api.getState().cards.trip,true);assert.equal(api.getState().sizes.obd,'wide');
 const storage=JSON.parse(saved.get('3al-tabloh:pro-layout:v1'));
 assert.equal(storage.identities.titanium.hybrid.cards.media,false);assert.equal(storage.identities.crystal.hybrid.cards.trip,false);
 assert.equal(api.reset(),true);assert.equal(api.getState().cards.media,true);
 theme='crystal';assert.equal(api.getState().cards.trip,false);
});

test('reference Digital composition places the existing vehicle once below the cluster at both widths',()=>{
 const state=preset('digital');
 for(const wide of [false,true]){
  const opts={wide,available:['vehicle','obd','trip'],referenceVehicle:true};
  const rows=plan(state,opts).areas.match(/"[^"]+"/g);
  assert.match(rows[0],/cluster/u);
  assert.equal(rows[1],'"vehicle vehicle vehicle vehicle vehicle"');
  assert.equal(rows.filter(row=>row.includes('vehicle')).length,1);
  assert.doesNotMatch(plan({...state,cards:{...state.cards,trip:false}},opts).areas,/vehicle/u);
  assert.doesNotMatch(plan(state,{...opts,available:['obd','trip']}).areas,/vehicle/u);
 }
});

