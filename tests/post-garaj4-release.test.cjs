'use strict';const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('release version and identity are consistent',()=>{
 const {version,cacheRevision}=require('../package.json');
 assert.ok(Number.isSafeInteger(cacheRevision)&&cacheRevision>=4);
 assert.ok(require('../scripts/release-version.cjs').releaseCode(version)>0);
 assert.ok(fs.readFileSync('assets/app.js','utf8').includes("const APP_VERSION='"+version+"'"));
 assert.ok(fs.readFileSync('assets/appcore-pair.mjs','utf8').includes("const webVersion='"+version+"'"));
 assert.ok(fs.readFileSync('sw.js','utf8').includes("const CACHE='3al-tabloh-v"+version+"-r"+cacheRevision+"'"));
 assert.ok(fs.readFileSync('assets/telemetry.js','utf8').includes("const VERSION='"+version+"',"));
 assert.equal(JSON.parse(fs.readFileSync('capacitor.config.json','utf8')).appId,'com.altabloh.app');
});
test('queue confirms enqueue and cancel, runs operations off the UI thread, and safely falls back',()=>{const j=fs.readFileSync('src/native/android/TablohReminderQueuePlugin.java','utf8'),w=fs.readFileSync('src/native/android/TablohReminderWorker.java','utf8'),s=fs.readFileSync('src/app/01-foundation-routing.part','utf8');assert.match(j,/Executors\.newSingleThreadExecutor/);assert.equal((j.match(/getResult\(\)\.get\(15,TimeUnit.SECONDS\)/g)||[]).length,2);assert.match(s,/cleared\?\.cleared===true/);assert.match(s,/mode:'legacy-fallback'/);assert.match(w,/Build.VERSION.SDK_INT>=24/);assert.match(w,/setOnlyAlertOnce\(false\)/)});
