'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');

const native = 'src/native/android/';
const plugin = readFileSync(native+'TablohOfflineTripPlugin.java','utf8');
const store = readFileSync(native+'TripPackageStore.java','utf8');
const summary = plugin.split('@PluginMethod public void storageSummary(PluginCall call)')[1].split('@PluginMethod')[0];
const apkArchives = plugin.split('private static Object apkArchiveBytes(Context context)')[1].split('@PluginMethod')[0];

test('storage bridge is read-only and takes no caller-controlled filesystem input', () => {
  assert.doesNotMatch(summary, /call\.get|\blistFiles\b|\.delete\(|\.mkdir|\.remove\(|\.install\(|new File\(/);
  assert.match(summary, /for \(TripPackageStore store : stores\.values\(\)\)/);
  assert.match(summary, /"packageBusy", busyBefore \|\| active\.get\(\)/);
  assert.doesNotMatch(summary, /put\(".*[Pp]ath"|put\(".*[Ff]ilename"|userDataBytes|cacheBytes/);
});

test('map, shared graph, and staged storage are counted separately; only paired data is ready', () => {
  assert.match(summary, /store\.storedMapBytes\(\)/);
  assert.match(summary, /store\.storedGraphBytes\(\)/);
  assert.match(summary, /store\.storedPartialBytes\(\)/);
  assert.match(summary, /readyPair = readyMap && readyRouting/);
  assert.match(store, /for \(String profile : PROFILES\) bytes \+= storedFileBytes\(new File\(installed, mapName\(profile\)\)\)/);
  assert.match(store, /return storedFileBytes\(new File\(installed, "routing.tar"\)\)/);
  assert.match(store, /if \(!new File\(parent, file\.getName\(\)\)\.equals\(file\.getCanonicalFile\(\)\)\) return 0/);
});

test('archive size is Android-supplied base and distinct split file bytes, not installed storage total', () => {
  assert.match(apkArchives, /context\.getApplicationInfo\(\)/);
  assert.match(apkArchives, /LinkedHashSet<String> filenames/);
  assert.match(apkArchives, /filenames\.add\(app\.sourceDir\)/);
  assert.match(apkArchives, /app\.splitSourceDirs/);
  assert.match(apkArchives, /if \(!archive\.isFile\(\)\) return JSONObject\.NULL/);
  assert.doesNotMatch(apkArchives, /PluginCall|listFiles|\.delete\(/);
});
