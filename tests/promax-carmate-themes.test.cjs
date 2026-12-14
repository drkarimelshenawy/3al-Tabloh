const test=require('node:test');const a=require('node:assert/strict');const c=require('../design-studio/core.js');
const lum=h=>h.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
function contrast(x,y){const l=[lum(x),lum(y)].sort((a,b)=>a-b);return (l[1]+.05)/(l[0]+.05)}
test('CarMate adapted themes are additive and persist as data',()=>{
 const ids=Object.keys(c.themes);a.deepEqual(ids.slice(0,6),['signature','luxury','motorsport','future','minimal','retro']);a.equal(ids.filter(id=>id.startsWith('cm-')).length,32);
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
