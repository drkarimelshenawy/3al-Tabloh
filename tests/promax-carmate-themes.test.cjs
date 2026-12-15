const test=require('node:test');const a=require('node:assert/strict');const c=require('../design-studio/core.js');
const lum=h=>h.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
function contrast(x,y){const l=[lum(x),lum(y)].sort((a,b)=>a-b);return (l[1]+.05)/(l[0]+.05)}
test('CarMate adapted themes are additive and persist as data',()=>{
 const ids=Object.keys(c.themes);for(const id of ['signature','luxury','motorsport','future','minimal','retro','titanium','neon-pulse','crystal','egyptian-gt'])a.ok(ids.includes(id),id+' must remain available');a.equal(ids.filter(id=>id.startsWith('cm-')).length,32);
 for(const id of ids.filter(id=>id.startsWith('cm-'))){
  const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},s=c.store(storage);
  s.begin();s.change({theme:id});s.save();a.equal(c.store(storage).get().theme,id);
  for(const surface of Object.keys(c.layouts)){
   const p=c.normalize({theme:id,surface});a.equal(p.theme,id);a.deepEqual(c.importPreset(c.exportPreset(p)),p);
   for(const display of c.modes)for(const dark of [false,true]){
    const t=c.resolve({...p,display},dark);a.equal(t.theme,id);a.ok(c.gauges.includes(t.gauge));a.ok(contrast(t.accent,t.surface)>=4.5,id);a.ok(contrast(t.ink,t.surface)>=4.5,id);
   }
  }
 }
});
test('each of the 32 palettes has non-overlapping positions for all seven cards in both orientations',()=>{
 const {referenceLayouts}=require('../cockpit/pro-autohome-layout.js');
 a.deepEqual(Object.keys(referenceLayouts).sort(),Object.keys(c.themes).filter(id=>id.startsWith('cm-')).sort());
 for(const [id,setup] of Object.entries(referenceLayouts))for(const direction of ['tall','wide']){
  const occupied=new Set();
  a.equal(setup[direction].length,7,id);
  for(const location of setup[direction]){
   const [top,left,bottom,right]=location.split('/').map(Number);
   a.ok(top>=1&&left>=1&&bottom<=13&&right<=13&&top<bottom&&left<right,id+location);
   for(let row=top;row<bottom;row++)for(let col=left;col<right;col++){
    const cell=row+':'+col;
    a.ok(!occupied.has(cell),id+' '+direction+' '+cell);
    occupied.add(cell);
   }
  }
 }
});
test('all source variants choose one static meter family without replacing the live reading',()=>{
 const {referenceLayouts,referenceMeter}=require('../cockpit/pro-autohome-layout.js');
 const counts={arc:0,bar:0,wing:0};
 for(const theme of Object.keys(referenceLayouts))counts[referenceMeter(theme)]++;
 a.deepEqual(counts,{arc:17,bar:8,wing:7});
 a.equal(referenceMeter('signature'),null);
 a.equal(referenceMeter('__proto__'),null);
});
