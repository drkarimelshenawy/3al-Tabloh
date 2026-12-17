'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),S=require('../cockpit/appearance-shelves.js');
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
test('separate built-in preferences by identity and cockpit mode',()=>{
 const store=storage(),drive=S.defaults('drive','titanium'),home=S.defaults('autohome','titanium');
 S.save(store,{...drive,variant:'red'});S.save(store,{...home,variant:'emerald'});
 S.save(store,{...S.defaults('drive','crystal'),variant:'ocean'});
 assert.equal(S.load(store,'drive','titanium').variant,'red');
 assert.equal(S.load(store,'autohome','titanium').variant,'emerald');
 assert.equal(S.load(store,'drive','crystal').variant,'ocean');
 assert.equal(S.load(store,'autohome','crystal'),null);
});
test('legacy profiles remain in their existing store and cannot become a sixth base identity',()=>{
 const store=storage();
 store.setItem('3al-tabloh:design-studio:presets:v1','[{"existing":true}]');
 assert.equal(S.save(store,{surface:'drive',theme:'signature'}),false);
 assert.equal(S.load(store,'drive','signature'),null);
 S.save(store,S.defaults('drive','titanium'));
 assert.equal(store.getItem('3al-tabloh:design-studio:presets:v1'),'[{"existing":true}]');
 store.setItem('3al-tabloh:appearance-identities:v1:drive','{"titanium":{"surface":"autohome","theme":"titanium","version":1}}');
 assert.equal(S.load(store,'drive','titanium'),null);
});

test('saving Obsidian does not discard an archived Horizon Touring profile',()=>{
 const local=storage();
 S.save(local,{...S.defaults('drive','horizon-touring'),variant:'amber'});
 S.save(local,S.defaults('drive','obsidian'));
 assert.equal(S.load(local,'drive','horizon-touring').variant,'amber');
 assert.equal(S.load(local,'drive','obsidian').gauge,'theme');
 assert.equal(S.load(local,'autohome','obsidian'),null);
});

test('new Titanium never relabels or drops saved legacy Titanium designs',()=>{
 const local=storage();
 S.save(local,{...S.defaults('drive','titanium'),variant:'emerald'});
 S.save(local,S.defaults('drive','titanium-metal'));
 assert.equal(S.load(local,'drive','titanium').variant,'emerald');
 assert.equal(S.load(local,'drive','titanium-metal').layout,'titanium-metal');
 assert.equal(S.load(local,'drive','titanium-metal').display,'light');
});
