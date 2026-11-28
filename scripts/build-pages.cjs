'use strict';
// Static Cloudflare Pages artifact; never publish repository source, test or audit files.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),destination=path.join(root,'dist');
// Deduplicate byte-identical GARAJ archive visuals in distributions only.
const hashes=new Set(require('../assets/garaj-pro/asset-manifest.json').map(x=>x.sha256));
const crypto=require('node:crypto');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
let duplicateBytes=0;
const publishedFiles=['index.html','sw.js','manifest.webmanifest'];
const publishedDirectories=['assets','diagnostics','roadside','trips','transfer','install','privacy','terms','egypt-market','cockpit'];
fs.rmSync(destination,{recursive:true,force:true});fs.mkdirSync(destination,{recursive:true});
function copyPublic(relativePath){
 const source=path.join(root,relativePath);
 if(!fs.existsSync(source))throw Error('Missing public asset: '+relativePath);
 const target=path.join(destination,relativePath);
 fs.cpSync(source,target,{recursive:true,filter:(entry)=>{
  const relative=path.relative(root,entry);
  if(fs.lstatSync(entry).isSymbolicLink())return false;
  const posix=relative.split(path.sep).join('/');
  if(posix.startsWith('assets/garaj/Vehicle-UI/')&&fs.statSync(entry).isFile()&&!sw.includes(posix)){
   const bytes=fs.readFileSync(entry),hash=crypto.createHash('sha256').update(bytes).digest('hex');
   if(hashes.has(hash)){duplicateBytes+=bytes.length;return false}
  }
  return !relative.split(path.sep).some(segment=>segment.startsWith('.'));
 }});
}
for(const filename of publishedFiles)copyPublic(filename);
for(const directory of publishedDirectories)copyPublic(directory);
console.log('Cloudflare Pages artifact is ready in dist/ (public website assets only).');
console.log('Duplicate archive visual bytes excluded:',duplicateBytes);