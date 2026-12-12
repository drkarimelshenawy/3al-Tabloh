'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const lib=require('../cockpit/media-library.js');
const at=Date.UTC(2026,11,10,9);
test('the library keeps its own key and never touches the smart-media key',()=>{
 assert.equal(lib.KEY,'3al-tabloh:media-library:v1');
 assert.equal(lib.LEGACY_KEY,'3al-tabloh:smart-media:v1');
 assert.deepEqual(lib.emptyLibrary(),{version:1,playlists:[],favourites:[],history:[]});
});
test('normalisation drops malformed rows and caps every list',()=>{
 const view=lib.normalizeLibrary({
  playlists:[{id:'p1',name:'Road',tracks:[{id:'t1',name:'Song'},{bad:1}]},{name:'no id'},null],
  favourites:['a','a','b',''],
  history:[{id:'h1',name:'Old',at},{id:'h2',name:'New',at:at+10},{id:'h3',name:'bad',at:0}]
 });
 assert.equal(view.playlists.length,1);
 assert.equal(view.playlists[0].tracks.length,1);
 assert.deepEqual(view.favourites,['a','b']);
 assert.deepEqual(view.history.map(row=>row.id),['h2','h1']);
 const many=lib.normalizeLibrary({history:Array.from({length:200},(_,index)=>({id:'h'+index,name:'n',at:at+index}))});
 assert.equal(many.history.length,lib.LIMITS.history);
 assert.equal(many.history[0].id,'h199');
});
test('legacy favourites migrate once and a populated library is left alone',()=>{
 const first=lib.migrate({favourites:['x','y'],mode:'auto'},null);
 assert.equal(first.migrated,2);
 assert.deepEqual(first.library.favourites,['x','y']);
 const again=lib.migrate({favourites:['x','y','z']},first.library);
 assert.equal(again.migrated,0);
 assert.deepEqual(again.library.favourites,['x','y']);
 assert.equal(lib.migrate(null,null).migrated,0);
});
test('favourites toggle, plays are recorded newest first, playlists hold tracks',()=>{
 let library=lib.emptyLibrary();
 library=lib.toggleFavourite(library,'t1');
 assert.deepEqual(library.favourites,['t1']);
 library=lib.toggleFavourite(library,'t1');
 assert.deepEqual(library.favourites,[]);
 library=lib.recordPlay(library,{id:'t1',name:'Song',at});
 library=lib.recordPlay(library,{id:'t2',name:'Other',at:at+5});
 assert.deepEqual(library.history.map(row=>row.id),['t2','t1']);
 library=lib.recordPlay(library,{id:'t1',name:'Song',at:at+9});
 assert.deepEqual(library.history.map(row=>row.id),['t1','t2']);
 library=lib.createPlaylist(library,'Night','p1');
 assert.equal(library.playlists.length,1);
 library=lib.addToPlaylist(library,'p1',{id:'t1',name:'Song'});
 library=lib.addToPlaylist(library,'p1',{id:'t1',name:'Song'});
 assert.equal(library.playlists[0].tracks.length,1);
 assert.equal(lib.createPlaylist(library,'Night','p1').playlists.length,1);
 assert.equal(lib.addToPlaylist(library,'missing',{id:'t9',name:'x'}).playlists.length,1);
});
test('bad input never creates a row',()=>{
 assert.deepEqual(lib.recordPlay(lib.emptyLibrary(),null).history,[]);
 assert.deepEqual(lib.toggleFavourite(lib.emptyLibrary(),'  ').favourites,[]);
 assert.equal(lib.createPlaylist(lib.emptyLibrary(),'  ','p1').playlists.length,0);
 assert.equal(lib.createPlaylist(lib.emptyLibrary(),'Name','').playlists.length,0);
});
