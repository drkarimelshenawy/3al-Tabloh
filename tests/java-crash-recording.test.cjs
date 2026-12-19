'use strict';
const {test}=require('node:test');
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');

test('Java recorder saves cause chain and delegates even when storage fails',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tabloh-crash-'));
 try{
  execFileSync('java',['-m','jdk.compiler/com.sun.tools.javac.Main','-d',temp,
   'src/native/android/TablohJavaCrashCapture.java','tests/JavaCrashCaptureTest.java'],{stdio:'inherit'});
  const output=execFileSync('java',['-cp',temp,'com.altabloh.app.JavaCrashCaptureTest'],{encoding:'utf8'});
  assert.match(output,/PASS: local Java crash capture/);
  const destination=path.join(temp,'crash-record.txt');
  const child=spawnSync('java',['-cp',temp,'com.altabloh.app.JavaCrashCaptureTest',destination],{encoding:'utf8'});
  assert.equal(child.status,17,'The uncaught exception must still terminate the child');
  const report=fs.readFileSync(destination,'utf8');
  assert.match(report,/IllegalStateException: uncaught child/);
  assert.match(report,/Caused by: java\.lang\.IllegalArgumentException: child cause/);
  assert.match(report,/JavaCrashCaptureTest\.java:\d+/);
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
});
test('Android stores the report privately with a synchronous atomic write and copies only on owner action',()=>{
 const source=fs.readFileSync('src/native/android/TablohStartupDiagnostics.java','utf8');
 const generator=fs.readFileSync('scripts/configure-drive-launcher.cjs','utf8');
 assert.match(source,/getNoBackupFilesDir\(\)/);
 assert.match(source,/new AtomicFile\(/);
 assert.match(source,/getFD\(\)\.sync\(\)/);
 assert.match(source,/file\.finishWrite\(stream\)/);
 assert.match(source,/file\.failWrite\(stream\)/);
 assert.match(source,/Thread\.setDefaultUncaughtExceptionHandler\(new TablohJavaCrashCapture\(/);
 assert.match(source,/setPositiveButton[\s\S]*setPrimaryClip/);
 assert.doesNotMatch(source,/java\.net|HttpURLConnection|https?:\/\/|Log\.[ewid]\(/);
 assert.match(generator,/const crashInstall='TablohStartupDiagnostics\.install\(this\);'/);
 assert.match(generator,/java=java\.replace\(onCreate,'\$1\\n        '\+crashInstall\)/);
});
