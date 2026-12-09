'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {covers}=require('../cockpit/native-trip.js');
const dir=path.join(__dirname,'../offline-data/cairo-suez-balanced-v1');
const manifest=require(path.join(dir,'manifest.json'));
test('each set of trip chunks reproduces the fingerprint of the engineering package',()=>{
 for(const file of [manifest.map,manifest.graph]){
  const chunks=manifest.chunks.filter(chunk=>chunk.source===file.name);
  const hash=crypto.createHash('sha256');
  let bytes=0;
  for(const [index,chunk] of chunks.entries()){
   assert.equal(chunk.file,file.name+'.'+String(index).padStart(2,'0'));
   const data=fs.readFileSync(path.join(dir,chunk.file));
   assert.equal(data.length,chunk.bytes);
   assert.equal(crypto.createHash('sha256').update(data).digest('hex'),chunk.sha256);
   bytes+=data.length;hash.update(data);
  }
  assert.equal(bytes,file.bytes);
  assert.equal(hash.digest('hex'),file.sha256);
 }
});
test('trip coverage rejects a detour through missing vector tiles inside the bounding rectangle',()=>{
 const r=manifest.coverageRows;
 assert.ok(covers(r,[[31.2357,30.0444],[31.236,30.045]],500));
 assert.equal(covers(r,[[31.2357,30.0444],[32.5498,29.9668]],500),false);
 assert.equal(covers(r,[[31.2357,30.0444],[31.8,29.97],[32.5498,29.9668]],0),false);
 assert.equal(covers(r,[[31,30],[NaN,30]],0),false);
});
