'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),apk=path.join(root,'android','app','build','outputs','apk','debug','app-debug.apk');
const cfg=JSON.parse(fs.readFileSync(path.join(root,'capacitor.config.json'),'utf8'));
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
function buildManifest(bytes,commit){
 if(!Buffer.isBuffer(bytes)||bytes.length<4||bytes[0]!==0x50||bytes[1]!==0x4b)throw Error('obd-invalid-apk-zip');
 if(cfg.appId!=='eg.altabloh.obdpreview')throw Error('obd-unsafe-app-id');
 if(typeof commit!=='string'||(commit!=='local'&&!/^[a-f0-9]{40}$/.test(commit)))throw Error('obd-commit-invalid');
 return Object.freeze({
  format:'3al-tabloh-obd-apk-integrity-v1',
  packageId:cfg.appId,
  appName:cfg.appName,
  sourceCommit:commit,
  appVersion:pkg.version,
  artifact:'app-debug.apk',
  sizeBytes:bytes.length,
  sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
  buildType:'debug',
  signedForProduction:false,
  hardwareVerified:false,
  features:'OBD-II Mode 01/03/07/0A read-only with virtual adapter lab; Android Classic/BLE/Wi-Fi/USB integration preview'
 });
}
if(require.main===module){
 const bytes=fs.readFileSync(apk);
 const sha=process.env.GITHUB_SHA||'local';
 const manifest=buildManifest(bytes,sha);
 const dest=path.join(path.dirname(apk),'build-info.json');
 fs.writeFileSync(dest,JSON.stringify(manifest,null,2)+'\n');
 console.log('OBD debug artifact manifest written: '+dest);
 console.log('APK SHA-256: '+manifest.sha256);
}
module.exports={buildManifest};
