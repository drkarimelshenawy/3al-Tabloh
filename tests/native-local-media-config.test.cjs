'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),test=require('node:test');
test('native integration is idempotent, non-exported and does not request library scans',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-local-media-'));
 const files={
  'android/app/src/main/java/com/altabloh/app/MainActivity.java':'package com.altabloh.app; class MainActivity { void onCreate(Object savedInstanceState){ super.onCreate(savedInstanceState); } }',
  'android/app/src/main/AndroidManifest.xml':'<manifest><application></application></manifest>',
  'android/app/build.gradle':'dependencies { implementation "com.google.firebase:firebase-perf" }'
 };
 try{
  for(const [file,body] of Object.entries(files)){
   fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});fs.writeFileSync(path.join(dir,file),body);
  }
  for(const name of ['scripts/configure-local-media.cjs','src/native/android/TablohLocalPlaybackService.java','src/native/android/TablohLocalPlaybackPlugin.java']){
   fs.mkdirSync(path.dirname(path.join(dir,name)),{recursive:true});
   fs.copyFileSync(path.join(__dirname,'..',name),path.join(dir,name));
  }
  const run=(...args)=>spawnSync(process.execPath,['scripts/configure-local-media.cjs',...args],{cwd:dir,encoding:'utf8'});
  for(const args of [[],[],['--check']]){const result=run(...args);assert.equal(result.status,0,result.stderr);}
  const manifest=fs.readFileSync(path.join(dir,'android/app/src/main/AndroidManifest.xml'),'utf8');
  assert.match(manifest,/android:exported="false" android:foregroundServiceType="mediaPlayback"/);
  assert.match(manifest,/FOREGROUND_SERVICE_MEDIA_PLAYBACK/);
  assert.doesNotMatch(manifest,/READ_MEDIA_AUDIO|MANAGE_EXTERNAL_STORAGE/);
  const gradle=fs.readFileSync(path.join(dir,'android/app/build.gradle'),'utf8');
  assert.equal((gradle.match(/media3-exoplayer:1.8.0/g)||[]).length,1);
  const service=fs.readFileSync(path.join(dir,'src/native/android/TablohLocalPlaybackService.java'),'utf8');
  assert.match(service,/local\.clearMediaItems\(\)/);
  assert.match(service,/stopForeground\(STOP_FOREGROUND_REMOVE\)/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
