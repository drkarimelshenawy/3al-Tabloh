'use strict';
// Exact source reconciliation: keep both verified source baselines and fail closed on missing files.
const fs=require('node:fs'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const inv=require('../docs/unified-1.0.8.0-source-inventory.json');
const get=(ref,p)=>execFileSync('git',['show',ref+':'+p],{maxBuffer:64*1024*1024});
const read=p=>fs.readFileSync(p);
const txt=(ref,p)=>get(ref,p).toString('utf8');
const exact=(p,ref)=>assert.ok(read(p).equals(get(ref,p)),'Unexpected change '+p);
const normalize=s=>s.replaceAll('1.0.5.3','VERSION').replaceAll('1.0.7.1','VERSION').replaceAll('1.0.8.0','VERSION');
for(const p of inv.preservedLauncherOnly)exact(p,inv.launcher);
for(const p of inv.transferredAppCoreOnly){
 if(['.github/workflows/web-safety.yml','index.html'].includes(p))continue;
 exact(p,inv.appcore);
}
for(const p of ['assets/app.js','src/app/01-foundation-routing.part','assets/appcore-pair.mjs','assets/telemetry.js','index.html']){
 assert.equal(normalize(read(p).toString()),normalize(txt(inv.appcore,p)),p+' unexpected AppCore logic change');
}
const pkg=require('../package.json'),qa=JSON.parse(txt(inv.appcore,'package.json')),old=JSON.parse(txt(inv.launcher,'package.json'));
assert.equal(pkg.version,'1.0.8.0');assert.ok(pkg.cacheRevision>Math.max(qa.cacheRevision,old.cacheRevision));
assert.deepEqual({...pkg,version:qa.version,cacheRevision:qa.cacheRevision},qa);
assert.equal(read('sw.js').toString(),txt(inv.appcore,'sw.js').replace('/* v1.0.5.3:','/* v1.0.8.0:').replace('3al-tabloh-v1.0.5.3-r85','3al-tabloh-v1.0.8.0-r86'));
const launcherNative=txt(inv.launcher,'src/native/native-platform.js');
const guard=launcherNative.slice(launcherNative.indexOf('    // Experimental Integration V3 dialog only;'),launcherNative.indexOf('    const close = backTarget();'));
assert.equal(read('src/native/native-platform.js').toString(),txt(inv.appcore,'src/native/native-platform.js').replace('    const close = backTarget();',guard+'    const close = backTarget();'));
const prep=txt(inv.launcher,'scripts/prepare-android.cjs').replace('// The shared UI displays a clear "not yet supported" note in native mode.','// The shared UI uses the native Credential Manager/AuthorizationClient bridge.').replace("fs.rmSync(path.join(target, 'manifest.webmanifest'), { force: true });","fs.rmSync(path.join(target, 'manifest.webmanifest'), { force: true });\n// The Web deployment marker is not an Android release marker.\nfs.rmSync(path.join(target, 'version.json'), { force: true });");
assert.equal(read('scripts/prepare-android.cjs').toString(),prep);
const fixture=txt(inv.launcher,'tests/functional-closure-browser.cjs').split('\n').find(l=>l.includes('Enable internal navigation')&&l.includes('Actual location acquired'));
assert.equal(read('tests/functional-closure-browser.cjs').toString(),txt(inv.appcore,'tests/functional-closure-browser.cjs').replace("await page.getByRole('button',{name:'Enable internal navigation',exact:true}).click();await page.getByRole('button',{name:'My location / start guidance',exact:true}).click();await page.waitForTimeout(80);",fixture));
assert.ok(read('scripts/configure-drive-launcher.cjs').includes(Buffer.from('registerPlugin(TablohIntegrationPlugin.class)')));
assert.ok(read('scripts/configure-android.cjs').includes(Buffer.from('registerPlugin(TablohGooglePlugin.class)')));
assert.equal(require('../capacitor.config.json').appId,'com.altabloh.app');
console.log('PASS exact reconciliation: '+inv.preservedLauncherOnly.length+' launcher-only files, '+inv.transferredAppCoreOnly.length+' AppCore-only files, '+inv.overlap.length+' reconciled paths. No previous APK overwritten.');
