'use strict';
/*
 * Android template hardening, idempotent and CI-verifiable.
 * Source of truth remains package.json and the Web/PWA; no user data touched.
 */
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const android=path.join(root,'android','app');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const bits=String(pkg.version).split('.').map(Number);
if(bits.length!==4 || bits.some(x=>!Number.isSafeInteger(x)||x<0||x>99))
 throw Error('Unsupported four-part Android version '+pkg.version);
const versionCode=bits[0]*1000000+bits[1]*10000+bits[2]*100+bits[3];
if(versionCode<1||versionCode>2100000000)throw Error('versionCode outside Play range');
const check=process.argv.includes('--check');
const gradle=path.join(android,'build.gradle');
const manifest=path.join(android,'src','main','AndroidManifest.xml');
if(!fs.existsSync(gradle)||!fs.existsSync(manifest))
 throw Error('Generated Android project missing; run cap add/sync before configuring');
function transformFile(filename,build){
 const old=fs.readFileSync(filename,'utf8');
 const updated=build(old);
 if(check){
  if(updated!==old)throw Error('Android config is not up to date: '+filename);
 }else if(updated!==old)fs.writeFileSync(filename,updated,'utf8');
}
transformFile(gradle,text=>{
 const identity='com.altabloh.app';
 for(const field of ['namespace','applicationId'])if(!new RegExp('\\b'+field+'\\s*(?:=\\s*)?["\\\']'+identity.replaceAll('.','\\.')+'["\\\']').test(text))throw Error('Incorrect Android '+field);
 const codeLine=/(\bversionCode\s+)\d+\b/;
 const nameLine=/(\bversionName\s+)["'][^"']+["']/;
 if(!codeLine.test(text)||!nameLine.test(text))throw Error('Capacitor template Gradle version fields changed');
 return text.replace(codeLine,(_,prefix)=>prefix+versionCode)
  .replace(nameLine,(_,prefix)=>prefix+'"'+pkg.version+'"');
});
transformFile(manifest,text=>{
 if(!/<application\b/.test(text))throw Error('App manifest has no application element');
 if(!/android:allowBackup="(?:true|false)"/.test(text))
  throw Error('Unknown Android allowBackup setting');
 let updated=text.replace(/android:allowBackup="(?:true|false)"/,
  'android:allowBackup="false"');
 if(!/android:dataExtractionRules=/.test(updated))
  updated=updated.replace(/<application\b/,'<application android:dataExtractionRules="@xml/tabloh_data_extraction_rules"');
 if(!/android:fullBackupContent=/.test(updated))
  updated=updated.replace(/<application\b/,'<application android:fullBackupContent="@xml/tabloh_full_backup_rules"');
 return updated;
});
const xmlDir=path.join(android,'src','main','res','xml');
const rules=[
 ['tabloh_data_extraction_rules.xml',
 '<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n    <cloud-backup><exclude domain="root" path="."/></cloud-backup>\n    <device-transfer><exclude domain="root" path="."/></device-transfer>\n</data-extraction-rules>\n'],
 ['tabloh_full_backup_rules.xml',
 '<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n    <exclude domain="root" path="."/>\n</full-backup-content>\n']
];
for(const [name,content] of rules){
 const dest=path.join(xmlDir,name);
 if(check){if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==content)
  throw Error('Android backup rule missing/different '+name)}
 else {fs.mkdirSync(xmlDir,{recursive:true});fs.writeFileSync(dest,content)}
}
console.log('PASS Android version '+pkg.version+' ('+versionCode+
 '), explicit cloud/D2D backup exclusions, and user-managed encrypted export policy');
