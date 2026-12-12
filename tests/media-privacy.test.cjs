'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const privacy=require('../cockpit/media-privacy.js');
test('the privacy statement says nothing is uploaded and other sessions are only read',()=>{
 const text=privacy.statements('en').join(' ');
 assert.match(text,/Nothing from your media is uploaded/);
 assert.match(text,/only read/);
 assert.equal(privacy.KEYS.length,4);
});
test('media data can be exported and deleted',()=>{
 const store=new Map([['3al-tabloh:media-library:v1','{"a":1}'],['3al-tabloh:media-session:v1','{"b":2}'],['other','keep']]);
 const fake={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
 assert.deepEqual(privacy.inventory(fake).filter(row=>row.stored).map(row=>row.key),['3al-tabloh:media-library:v1','3al-tabloh:media-session:v1']);
 const dump=JSON.parse(privacy.exportData(fake));
 assert.equal(dump.keys['3al-tabloh:media-session:v1'],'{"b":2}');
 const removed=privacy.removeAll(fake);
 assert.deepEqual(removed.removed.sort(),['3al-tabloh:media-library:v1','3al-tabloh:media-session:v1']);
 assert.equal(store.has('other'),true);
 assert.deepEqual(privacy.inventory(fake).filter(row=>row.stored),[]);
});
