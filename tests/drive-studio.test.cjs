'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const studio=require('../cockpit/drive-design-studio.js');
test('Eight original skins with complete tokens and eight unique layout scenes',()=>{
 assert.equal(studio.THEMES.length,8);
 assert.equal(studio.SCENES.length,8);
 assert.equal(new Set(studio.THEMES.map(t=>t.id)).size,8);
 assert.equal(new Set(studio.SCENES.map(t=>t.id)).size,8);
 for(const t of studio.THEMES){
  assert.match(t.base,/^#[0-9A-F]{6}$/i);
  assert.match(t.tile,/^#[0-9A-F]{6}$/i);
  assert.match(t.accent,/^#[0-9A-F]{6}$/i);
  for(const key of ['ar','en','descAr','descEn'])assert.ok(t[key].length>3,key+' '+t.id);
 }
});
test('Missing, unknown and invalid preferences cannot alter prior cockpit settings',()=>{
 assert.deepEqual(studio.normalize(null),{skin:'original',scene:'original'});
 assert.deepEqual(studio.normalize({skin:'unknown',scene:'bad'}),{skin:'original',scene:'original'});
 assert.deepEqual(studio.normalize([]),{skin:'original',scene:'original'});
 assert.deepEqual(studio.normalize({skin:'oled',scene:'ultrawide'}),{skin:'oled',scene:'ultrawide'});
 assert.equal(studio.KEY,'3al-tabloh:drive:design:v1');
});
test('Preference save and read touch only one scoped key',()=>{
 const kv=new Map([['garage:vehicle','important'],['3al-tabloh:cockpit:preferences:v1','legacy']]);
 const storage={setItem:(k,v)=>kv.set(k,v),getItem:k=>kv.get(k)||null};
 assert.equal(studio.save(storage,{skin:'sovereign',scene:'navigator'}),true);
 assert.deepEqual(studio.read(storage),{skin:'sovereign',scene:'navigator'});
 assert.equal(kv.get('garage:vehicle'),'important');
 assert.equal(kv.get('3al-tabloh:cockpit:preferences:v1'),'legacy');
 assert.deepEqual(studio.read({getItem(){throw Error('blocked')}}),{skin:'original',scene:'original'});
 assert.equal(studio.save({setItem(){throw Error('blocked')}},{skin:'rally',scene:'pilot'}),false);
});
test('Retired theme previews stay in source but do not ship in the cockpit interface',()=>{
 const css=read('cockpit/drive-design-studio.css');
 const html=read('cockpit/index.html');
 for(const t of studio.THEMES)assert.ok(css.includes('data-drive-skin="'+t.id+'"'),t.id);
 for(const t of studio.SCENES)assert.ok(css.includes('data-drive-scene="'+t.id+'"'),t.id);
 for(const token of ['driveStudioSkins','driveStudioScenes','driveStudioCurrent','driveStudioReset','driveStudioStatus','drive-design-studio.js?v=2','drive-design-studio.css?v=2'])assert.ok(!html.includes(token),token);
 const sw=read('sw.js');
 for(const token of ['drive-design-studio.js?v=2','drive-design-studio.css?v=2'])assert.ok(!sw.includes(token),token);
 assert.match(css,/prefers-reduced-motion/);
 assert.match(css,/@media\(max-width:600px\)/);
});
test('UI preview never manufactures live sensor readings',()=>{
 const script=read('cockpit/drive-design-studio.js');
 assert.doesNotMatch(script,/watchPosition|readObd|fetch\(|requestPermissions|indexedDB|localStorage\.clear/);
 assert.match(script,/textContent/);
 assert.match(script,/aria-pressed/);
});
