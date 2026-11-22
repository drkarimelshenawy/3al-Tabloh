'use strict';
// Static Cloudflare Pages artifact; never publish repository source, test or audit files.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),destination=path.join(root,'dist');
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
  return !relative.split(path.sep).some(segment=>segment.startsWith('.'));
 }});
}
for(const filename of publishedFiles)copyPublic(filename);
for(const directory of publishedDirectories)copyPublic(directory);
console.log('Cloudflare Pages artifact is ready in dist/ (public website assets only).');