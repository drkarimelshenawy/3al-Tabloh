'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const privacy=require('../cockpit/media-privacy.js');
test('the privacy statement says nothing is uploaded and other sessions have explicitly requested controls',()=>{
 const text=privacy.statements('en').join(' ');
 assert.match(text,/Nothing from your media is uploaded/);
 assert.match(text,/supported controls you request/);
 assert.match(text,/document URIs are not exported/);
 assert.equal(privacy.KEYS.length,5);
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
test('export writes a real file with a dated name',()=>{
 const store=new Map([['3al-tabloh:media-library:v1','{"a":1}']]);
 const fake={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,value),removeItem:key=>store.delete(key)};
 const file=privacy.exportFile(fake,Date.UTC(2026,11,12,14,5,6));
 assert.match(file.filename,/^tabloh-media-2026-12-12-14-05-06\.json$/);
 assert.equal(JSON.parse(file.json).keys['3al-tabloh:media-library:v1'],'{"a":1}');
});
test('the export button downloads the file instead of only announcing it',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const clicked=[];
 const link={href:'',download:'',rel:'',click(){clicked.push(this.download)},remove(){}};
 const doc={createElement:()=>link,body:{append(){}}};
 const store={getItem:()=>'{"a":1}',removeItem(){}};
 const result=privacy.download(store,doc,Date.UTC(2026,11,12,14,5,6));
 assert.equal(result.downloaded,true);
 assert.deepEqual(clicked,[result.filename]);
 const source=fs.readFileSync(path.join(__dirname,'..','cockpit','media-privacy.js'),'utf8');
 assert.match(source,/link\.download=file\.filename/);
 assert.match(source,/URL\.revokeObjectURL/);
});

test('radio settings are included in deliberate export and deleted with the other media data',()=>{
 const key='3al-tabloh:radio:v1',records=new Map([[key,'{}']]);
 const store={getItem:key=>records.get(key)??null,removeItem:key=>records.delete(key)};
 assert.equal(JSON.parse(privacy.exportData(store)).keys[key],'{}');
 assert.deepEqual(privacy.removeAll(store).removed,[key]);
});
