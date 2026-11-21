'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),{buildManifest}=require('../scripts/obd-apk-integrity.cjs');
test('APK provenance refuses non-zip and unsafe commit hashes',()=>{
 assert.throws(()=>buildManifest(Buffer.from('not-an-apk'),'local'),/invalid-apk-zip/);
 assert.throws(()=>buildManifest(Buffer.from('PKfake'),'none'),/commit-invalid/);
});
test('APK debug provenance is deterministic and clearly not production/hardware verified',()=>{
 const bytes=Buffer.from('PK synthetic local test bytes');
 const m=buildManifest(bytes,'a'.repeat(40));
 assert.equal(m.packageId,'eg.altabloh.obdpreview');
 assert.equal(m.hardwareVerified,false);
 assert.equal(m.signedForProduction,false);
 assert.equal(m.sourceCommit,'a'.repeat(40));
 assert.equal(m.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));
 assert.equal(m.sizeBytes,bytes.length);
 assert.equal(m.buildType,'debug');
});
test('CI uploads APK and build-info together, after manifest generation',()=>{
 const s=fs.readFileSync(path.join(root,'.github/workflows/android-obd-compile.yml'),'utf8');
 assert.match(s,/node scripts\/obd-apk-integrity\.cjs/);
 assert.match(s,/build-info\.json/);
 assert.ok(s.indexOf('node scripts/obd-apk-integrity.cjs')<s.indexOf('Upload debug-only APK'));
});
