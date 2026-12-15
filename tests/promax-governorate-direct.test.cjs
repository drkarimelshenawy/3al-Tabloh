'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../offline-data');
test('all 27 original governorate maps are pinned to direct downloads, not routable graphs',()=>{
 const ids=fs.readdirSync(root).filter(id=>/^eg-[a-z0-9]{1,4}-map-20261215$/.test(id));
 assert.equal(ids.length,27);
 let bytes=0;const names=new Set();
 for(const id of ids){
  const m=JSON.parse(fs.readFileSync(path.join(root,id,'manifest.json'),'utf8')),p=m.maps.balanced;
  assert.equal(m.id,id);assert.equal(m.mapOnly,true);assert.equal(m.graph,undefined);assert.deepEqual(m.chunks,[]);
  assert.deepEqual(Object.keys(m.maps),['balanced']);assert.equal(p.name,'map.pmtiles');
  assert.equal(p.directFile,id.replace('-map-20261215','.pmtiles'));assert.ok(/^[a-f0-9]{64}$/.test(p.sha256));
  assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=127&&p.bytes<=25*1024*1024);assert.equal(m.license,'ODbL-1.0');
  assert.equal(m.sourceSha256,'3888aee79d0890d9dfad5c89ec2f1e59e2fcb580cfa319f40b86db3218ca0e6f');assert.match(m.name,/[\u0600-\u06ff]/);names.add(p.directFile);bytes+=p.bytes;
 }
 assert.equal(names.size,27);assert.equal(bytes,176811161);
 const corridor=JSON.parse(fs.readFileSync(path.join(root,'cairo-suez-balanced-v1','manifest.json'),'utf8'));
 assert.ok(corridor.graph&&corridor.chunks.length>0);assert.equal(corridor.mapOnly,undefined);
});
