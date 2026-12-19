const test=require('node:test');
const assert=require('node:assert/strict');
const widget=require('../cockpit/maquette-widget.js');

function fixture(){
 let updates=0;
 const make=tag=>({tag,children:[],attrs:{},dataset:{},
  classList:{add(){}},append(n){this.children.push(n);},
  replaceChildren(...nodes){this.children=nodes;updates++;},
  setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,cb){this[k]=cb;}});
 const doc={createElement:make,createElementNS:(_,tag)=>make(tag)};
 return {doc,node:{...make('div'),ownerDocument:doc},updates:()=>updates};
}
test('picker exposes only implemented shape and angle combinations',()=>{
 const {doc}=fixture(),select=widget.picker(doc,true);
 assert.equal(select.hidden,true);
 assert.match(select.attrs['aria-label'],/زاوية/);
 assert.equal(select.children.length,8);
 const options=select.children.flatMap(g=>g.children.map(o=>o.value));
 assert.deepEqual(options,widget.variants.filter(v=>v!=='theme'));
 assert.ok(options.includes('suv-rear'));
 assert.ok(!options.includes('scooter-top'));
});
test('uses existing renderer, changes only widget appearance, and memoizes repeat renders',()=>{
 const {node,updates}=fixture(), calls=[];
 global.TablohStudioRender={vectorVehicle:(node,preset)=>calls.push([node.tag,preset])};
 try{
  widget.render(node,'pickup-rear');
  widget.render(node,'pickup-rear');
  assert.equal(updates(),1);
  assert.deepEqual(calls.pop(),['svg',{vehicle:'pickup',color:'silver',view:'rear'}]);
  assert.equal(node.children.length,1);
  assert.equal(node.children[0].tag,'svg');
  assert.equal(node.attrs['aria-hidden'],'true');
  widget.render(node,'__proto__');
  assert.equal(node.dataset.maquetteVariant,widget.defaultVariant);
  assert.equal(calls.pop()[1].view,'side');
 }finally{delete global.TablohStudioRender;}
});
test('late local asset result cannot replace a newer angle or another widget',async()=>{
 const {node}=fixture(), calls=[];
 let resolve;
 global.TablohCompactGaraj={url:file=>{calls.push(file);return new Promise(r=>{resolve=r});}};
 try{
  widget.render(node,'crossover-side');
  await Promise.resolve();
  assert.equal(calls[0],'assets/garaj/previews/crossover-f2f2f0.webp');
  widget.render(node,'suv-front');
  resolve('data:image/png;base64,AAAA');await Promise.resolve();await Promise.resolve();
  assert.equal(node.children[0].tag,'svg');
  assert.equal(node.dataset.maquetteVariant,'suv-front');
 }finally{delete global.TablohCompactGaraj;}
});
