'use strict';
const fs=require('node:fs'),path=require('node:path');
const catalogTrees=new Set(['offline-data','offline-routing-data','offline-search-data','offline-regions']);
const payload=/\.(?:pmtiles|mbtiles|sqlite3?|tar|tgz|pbf|roads)(?:[.-]|$)/i;
function isOfflinePayload(relative){
 const entries=relative.split(/[\\/]/);
 return entries.some(name=>catalogTrees.has(name.toLowerCase())) ||
  payload.test(entries[entries.length-1]);
}
function assertNoOfflinePayload(root){
 if(!fs.existsSync(root))return;
 function check(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,entry.name),relative=path.relative(root,file);
   if(isOfflinePayload(relative))throw Error('Offline map, graph or search payload forbidden in Android assets: '+relative);
   if(entry.isDirectory())check(file);
   else if(!entry.isFile())throw Error('Unexpected Android asset entry: '+relative);
  }
 }
 check(root);
}
module.exports={isOfflinePayload,assertNoOfflinePayload};
