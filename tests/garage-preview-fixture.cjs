'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
module.exports=function garagePreviewFixture(dest,web=''){
 for(const [a,b] of [
  ['src/native/garage-preview-data','src/native/garage-preview-data'],
  ['src/native/garage-preview.js','src/native/garage-preview.js'],
  ['scripts/native-garage-preview-payload.cjs','scripts/native-garage-preview-payload.cjs'],
  ['assets/garaj/previews',path.join(web,'assets/garaj/previews')],
 ]){
  const target=path.join(dest,b);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.cpSync(path.join(root,a),target,{recursive:true});
 }
};
