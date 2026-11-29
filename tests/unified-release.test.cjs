'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {parity}=require('../scripts/release-manifest.cjs');
test('all shared web/native files match outside explicit platform adapters',{skip:!fs.existsSync('dist-android/index.html')},()=>{
 const result=parity('dist','dist-android');
 assert.ok(result.shared.length>100);
 for(const file of ['assets/app.js','assets/app.css','assets/data-services.js','assets/appcore-pair.mjs'])assert.ok(result.shared.some(x=>x.path===file),file);
});
