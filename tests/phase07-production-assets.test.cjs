'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const manifest=require('../design-studio/production-assets/manifest.json');
const C=require('../design-studio/core.js');
const root=path.join(__dirname,'../design-studio/production-assets');

test('local candidate inventory has distinct assets with exact bytes and matching hashes',()=>{
  assert.equal(manifest.releaseApproved,false);
  const paths=new Set();
  let bytes=0;
  for(const asset of manifest.assets){
    assert.match(asset.path,/^(vehicles|paint|gauge-frames|clock-faces|materials|trims|icons|wallpapers)\/[a-z0-9-]+\.webp$/);
    assert.ok(!paths.has(asset.path));
    paths.add(asset.path);
    const file=fs.readFileSync(path.join(root,asset.path));
    assert.equal(file.length,asset.bytes);
    assert.equal(createHash('sha256').update(file).digest('hex'),asset.sha256);
    assert.ok(asset.width*asset.height*4<=1024*1024);
    bytes+=file.length;
    if(asset.path.startsWith('paint/')){
      const vehicle=manifest.assets.find(row=>row.path===asset.path.replace(/^paint\//,'vehicles/'));
      assert.equal(asset.vehicleSha256,vehicle.sha256);
      assert.deepEqual([asset.width,asset.height,asset.alpha],[vehicle.width,vehicle.height,true]);
    }
  }
  assert.ok(bytes<=2500000);
});
test('three-quarter views are limited to supported candidate classes and reject unsupported asset angles',()=>{
  assert.equal(C.normalize({vehicle:'sedan',view:'three-quarter'}).view,'three-quarter');
  assert.equal(C.normalize({vehicle:'scooter',view:'three-quarter'}).view,'three-quarter');
  assert.equal(C.normalize({vehicle:'van',view:'three-quarter'}).view,'side');
  assert.equal(C.normalize({vehicle:'sedan',view:'top'}).view,'side');
  assert.equal(C.normalize({vehicle:'scooter',view:'top'}).view,'side');
  assert.equal(C.resolve({performance:'performance'}).artwork,false);
});
