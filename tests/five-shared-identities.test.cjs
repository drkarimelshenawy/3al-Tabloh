const test=require('node:test'),a=require('node:assert/strict');
const C=require('../design-studio/core.js'),H=require('../cockpit/pro-autohome-layout.js'),D=require('../cockpit/pro-layout.js');
const identities=['obsidian','silver-light','titanium-metal','crystal','egyptian-gt'];
test('five shared identities have complete presets in both independent surfaces',()=>{
 a.deepEqual(C.featured,identities);
 for(const id of identities){
  for(const surface of ['drive','autohome']){
   const composition=C.composition(surface,id);a.ok(composition,id+surface);
   const p=C.normalize({surface,theme:id,...composition});
   a.equal(p.theme,id);a.equal(p.layout,composition.layout);
   for(const display of C.modes)for(const dark of [true,false]){
    const t=C.resolve({...p,display},dark);
    for(const key of ['background','surface','ink','accent'])a.match(t[key],/^#[0-9a-f]{6}$/i);
   }
   if(surface==='drive')a.ok(D.visibility({layout:p.layout}).includes('navigation'),id);
  }
 }
});
test('all five AutoHome grids fill the stage without collisions and keep a large full-width portrait map',()=>{
 const distinct=new Set();
 for(const id of identities){
  const config=H.originalGrids[id];a.ok(config);distinct.add(JSON.stringify(config));
  for(const dir of ['wide','tall']){
   const occupied=new Set();a.equal(config[dir].length,7);
   for(const loc of config[dir]){
    const [t,l,b,r]=loc.split('/').map(Number);a.ok(t>=1&&l>=1&&b<=13&&r<=13&&b>t&&r>l);
    for(let y=t;y<b;y++)for(let x=l;x<r;x++){const key=y+':'+x;a.ok(!occupied.has(key),id+dir+key);occupied.add(key)}
   }
   a.equal(occupied.size,144);
  }
  const [top,left,bottom,right]=config.tall[4].split('/').map(Number);
  a.equal(right-left,12);a.ok(bottom-top>=4);
 }
 a.equal(distinct.size,5);
});
test('old saved profiles still round trip without rewriting their identity',()=>{
 const p=C.normalize({theme:'cm-aurora',surface:'autohome',layout:'carmate'});
 a.deepEqual(C.importPreset(C.exportPreset(p)),p);
 a.ok(!C.featured.includes(p.theme));
});

test('identity grid permits independent edits but protects the portrait map and rejects overlaps',()=>{
 const {originalGrids,validGrid,identityGrid,swapGrid,resizeGrid}=require('../cockpit/pro-autohome-layout.js');
 for(const theme of Object.keys(originalGrids))for(const mode of ['wide','tall']){
  const hidden=originalGrids[theme].hidden?.[mode]||[];
  const original=identityGrid(theme,mode);a.ok(validGrid(original,mode,hidden));
  const swap=swapGrid(original,mode,'weather','prayer',hidden);a.ok(validGrid(swap,mode,hidden));a.equal(swap[1],original[2]);a.notEqual(swap,original);
  a.equal(swapGrid(original,mode,'map','clock',hidden),null);
  a.equal(resizeGrid(original,mode,'weather',original[4],hidden),null);
  a.equal(resizeGrid(original,mode,'map','1/1/2/2',hidden),null);
  a.deepEqual(identityGrid(theme,mode,['1/1/2/2']),original);
  a.deepEqual(identityGrid(theme,mode),originalGrids[theme][mode]);
 }
 const g=identityGrid('titanium','tall');a.ok(resizeGrid(g,'tall','clock','1/1/2/13'));
});

test('AutoHome hidden cards free grid cells, with validated movement and a protected map',()=>{
 const grid=H.identityGrid('obsidian','wide');
 a.deepEqual(H.hiddenSlots(['weather','map','weather','bad']),['weather']);
 a.equal(H.dragGrid(grid,'wide','clock',1,0,[],true),null);
 const moved=H.dragGrid(grid,'wide','clock',1,0,['weather'],true);
 a.equal(moved[0],'1/2/6/5');
 a.equal(H.validGrid(moved,'wide',['weather']),true);
 a.equal(H.validGrid(moved,'wide',[]),false,'cannot restore a card into an occupied space');
 a.equal(H.dragGrid(H.identityGrid('obsidian','tall'),'tall','map',1,0,['map'],true),null);
 a.deepEqual(H.identityGrid('obsidian','wide',moved,['weather']),moved,'valid hidden layout survives reload');
});
