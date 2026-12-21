'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
test('offline catalog keeps summary distinct from nested package row',()=>{
 const p=read('src/native/android/TablohOfflineTripPlugin.java');
 assert.match(p,/if \(first==null\) first=TripCatalogResponse\.copySummary\(row\);/);
 assert.doesNotMatch(p,/if \(first==null\) first=row;/);
 assert.match(p,/packages\.put\(store\.id,row\)/);
 assert.match(p,/call\.resolve\(allState\(\)\)/);
 assert.match(read('scripts/configure-trip-native.cjs'),/TripCatalogResponse\.java/);
});
test('isolated QA entry and local crash capture do not alter production application identity',()=>{
 const p=read('scripts/configure-drive-native-qa.cjs');
 assert.match(p,/com\.altabloh\.app\.driveqa/);
 assert.match(p,/android:targetActivity="com\.altabloh\.app\.DriveModeActivity"/);
 assert.match(p,/android\.intent\.category\.LAUNCHER/);
 assert.match(p,/appcore\.update/);
 assert.equal(JSON.parse(read('capacitor.config.json')).appId,'com.altabloh.app');
 assert.match(read('scripts/configure-drive-native.cjs'),/TablohStartupDiagnostics\.install\(this\)/);
 assert.match(read('src/native/android/DriveModeActivity.java'),/TablohStartupDiagnostics\.show\(this\)/);
 assert.match(read('src/native/android/TablohStartupDiagnostics.java'),/getNoBackupFilesDir\(\)/);
});
