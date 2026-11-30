'use strict';
// Fail closed if the debug artifact could replace the official installation.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const DIR=path.join(ROOT,'android','app','build','outputs','apk','debug');
const {QA,PROD}=require('./configure-qa-debug.cjs');
const VERSION=require('../package.json').version;
function verify(meta,apk){
 if(meta.applicationId!==QA)throw Error('Unsafe APK identity: expected '+QA+', got '+meta.applicationId);
 if(meta.applicationId===PROD)throw Error('Refusing a debug APK that conflicts with the installed official app');
 if(meta.variantName!=='debug')throw Error('Expected debug build output');
 if(!Array.isArray(meta.elements)||meta.elements.length!==1)throw Error('Unexpected debug APK outputs');
 if(meta.elements[0].versionName!==VERSION)throw Error('APK versionName differs from repository version');
 if(!fs.existsSync(apk)||fs.statSync(apk).size<100000)throw Error('Debug APK missing or unexpectedly small');
}
function main(){
 const file=path.join(DIR,'output-metadata.json');
 if(!fs.existsSync(file))throw Error('Gradle debug output metadata not found; build did not finish');
 const meta=JSON.parse(fs.readFileSync(file,'utf8'));
 const name=meta.elements?.[0]?.outputFile;
 if(typeof name!=='string'||name.includes('/')||name.includes('\\'))throw Error('Unsafe Gradle output filename');
 const apk=path.join(DIR,name);
 verify(meta,apk);
 const termuxAapt2=process.env.PREFIX?path.join(process.env.PREFIX,'bin','aapt2'):null;
 if(termuxAapt2&&fs.existsSync(termuxAapt2)){
  const output=execFileSync(termuxAapt2,['dump','badging',apk],{encoding:'utf8',maxBuffer:2*1024*1024});
  const match=output.match(/package:\s+name='([^']+)'/);
  if(!match||match[1]!==QA)throw Error('AAPT verified an unexpected APK package: '+(match?.[1]||'unknown'));
  const label=output.match(/^application-label:'([^']+)'/m);
  if(label&&label[1]!=='3al-Tabloh QA')throw Error('QA APK label is not isolated: '+label[1]);
  console.log('PASS: Android package manifest confirms '+QA+(label?' and 3al-Tabloh QA label':''));
 }else{
  console.log('NOTE: aapt2 absent; Gradle metadata confirms QA applicationId but the APK manifest was not independently inspected.');
 }
 console.log('PASS: isolated '+QA+' debug APK ready: '+apk);
}
if(require.main===module)main();
module.exports=Object.freeze({verify});
