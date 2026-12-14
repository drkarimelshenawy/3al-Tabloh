'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const digest=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const names=/^(?:sedan|hatchback|suv|crossover|pickup|microbus|motorcycle|scooter)-[a-f0-9]{6}\.webp$/;

function installGaragePreviewPayload(root,target) {
 const nativeDir=path.join(root,'src','native');
 const payload=path.join(nativeDir,'garage-preview-data');
 const manifest=JSON.parse(fs.readFileSync(path.join(payload,'manifest.json'),'utf8'));
 const originals=path.join(target,'assets','garaj','previews');
 const files=Object.keys(manifest).sort();
 const present=fs.readdirSync(originals).sort();
 const payloadFiles=fs.readdirSync(payload).sort();
 const expectedFiles=['manifest.json',...files].sort();
 if(files.length!==96 || JSON.stringify(files)!==JSON.stringify(present) ||
    JSON.stringify(payloadFiles)!==JSON.stringify(expectedFiles))throw Error('Native Garage preview set mismatch');
 for(const name of files){
  if(!names.test(name)) throw Error('Unexpected native Garage preview name');
  const entry=manifest[name],file=path.join(payload,name);
  if(digest(path.join(originals,name))!==entry.sourceSha||digest(file)!==entry.encodedSha||
     fs.statSync(file).size!==entry.bytes)throw Error('Stale native Garage preview: '+name);
 }
 const output=path.join(target,'assets','garaj');
 fs.cpSync(payload,path.join(output,'preview-data'),{recursive:true});
 fs.copyFileSync(path.join(nativeDir,'garage-preview.js'),path.join(output,'compact-preview.js'));
 // The App/Drive shared source chooses native data only when the marker exists.
 for(const [page,prefix,defer] of [['index.html','',false],['cockpit/index.html','../',true]]){
  const f=path.join(target,page),html=fs.readFileSync(f,'utf8');
  const prefixPattern=prefix?'\\.\\./':'';
  const marker=new RegExp('<script src="'+prefixPattern+'assets/garaj-core\\.js(?:\\?v=\\d+)?"'+(defer?' defer':'')+'></script>','g');
  if((html.match(marker)||[]).length!==1)throw Error('Native Garage preview entry missing or ambiguous: '+page);
  const tag='<script src="'+prefix+'assets/garaj/compact-preview.js"'+(defer?' defer':'')+'></script>';
  fs.writeFileSync(f,html.replace(marker,match=>match+tag));
 }
 fs.rmSync(originals,{recursive:true});
}
module.exports={installGaragePreviewPayload};
