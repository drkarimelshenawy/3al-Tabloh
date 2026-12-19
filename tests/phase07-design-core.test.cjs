const test=require('node:test');const a=require('node:assert/strict');const c=require('../design-studio/core.js');
test('fifteen original and 32 retained adapted themes; independent display/layout',()=>{const stable=Object.keys(c.themes).filter(id=>!c.experimental.includes(id));a.equal(stable.length,47);a.deepEqual(stable.filter(x=>!x.startsWith('cm-')).sort(),['masar','obsidian','silver-light','titanium-metal','titanium','neon-pulse','crystal','egyptian-gt','horizon-touring','signature','luxury','motorsport','future','minimal','retro'].sort());a.deepEqual(c.featured,["obsidian","silver-light","titanium-metal","crystal","egyptian-gt"]);a.ok(c.featured.every(id=>Object.hasOwn(c.themes,id)));a.equal(Object.keys(c.themes).filter(x=>x.startsWith('cm-')).length,32);a.equal(c.resolve({theme:'retro',display:'amoled'}).background,'#000000');a.equal(c.resolve({display:'automatic'},true).mode,'dark-blue');a.equal(c.normalize({surface:'drive',layout:'apps'}).layout,'legacy');a.equal(c.normalize({theme:'__proto__'}).theme,'signature')});
test('draft, cancellation, save and reload',()=>{const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)},s=c.store(storage);s.begin();s.change({theme:'retro'});a.equal(s.get().theme,'signature');a.equal(s.preview().theme,'retro');s.cancel();a.equal(s.preview().theme,'signature');s.begin();s.change({theme:'luxury'});s.save();a.equal(c.store(storage).get().theme,'luxury')});
test('failed save retains previous state and draft',()=>{const s=c.store({getItem:()=>null,setItem:()=>{throw Error('quota')}});s.begin();s.change({theme:'retro'});a.throws(()=>s.save());a.equal(s.get().theme,'signature');a.equal(s.preview().theme,'retro')});
test('preset is data only and preserves independent choices',()=>{const p=c.applyPackage({display:'light'},'motorcycle');a.equal(p.vehicle,'motorcycle');a.equal(p.display,'light');const raw=c.exportPreset({...p,VIN:'secret'});a.ok(!raw.includes('secret'));a.deepEqual(c.importPreset(raw),p);a.throws(()=>c.importPreset('{"version":2}'));a.throws(()=>c.importPreset('x'.repeat(8193)))});
test('semantic status colors independent of visual theme',()=>{a.equal(c.resolve({theme:'retro',display:'light'}).danger,c.resolve({theme:'motorsport',display:'light'}).danger);a.equal(c.resolve({performance:'performance'}).motion,0)});

test('light instrument accents contrast with the preview panel', () => {
  const luminance = hex => hex.slice(1).match(/../g)
    .map(channel => parseInt(channel, 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, i) => total + channel * [0.2126, 0.7152, 0.0722][i], 0);
  for (const theme of Object.keys(c.themes)) {
    for (const variant of ['default', ...Object.keys(c.variants)]) {
      const {accent,surface} = c.resolve({theme,variant,display:'light'});
      a.ok((luminance(surface)+0.05)/(luminance(accent)+0.05) >= 3, theme + ':' + variant);
    }
  }
});


test('retired presets remain import-compatible but no public legacy catalogue survives',()=>{
 a.equal(c.layouts,undefined);
 for(const [surface,ids] of [['drive',['legacy','navigation','hybrid','obsidian','silver-light','titanium-metal','roadside','cinema']],['autohome',['original','classic','smart','apps','carmate','minimal']]]){
  for(const layout of ids.filter(id=>c.acceptsLayout(surface,id))){
   a.equal(c.importPreset(c.exportPreset({surface,layout})).layout,layout);
  }
 }
 a.equal(c.acceptsLayout('autohome','smart'),true);
 a.equal(c.acceptsLayout('drive','navigation'),true);
 a.equal(c.acceptsLayout('drive','apps'),false);
 a.equal(c.acceptsLayout('__proto__','apps'),false);
});
