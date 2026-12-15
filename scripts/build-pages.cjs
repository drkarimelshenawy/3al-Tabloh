'use strict';
// Static Cloudflare Pages artifact; never publish repository source, test or audit files.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),destination=path.join(root,'dist');
// Deduplicate byte-identical GARAJ archive visuals in distributions only.
const hashes=new Set(require('../assets/garaj-pro/asset-manifest.json').map(x=>x.sha256));
const crypto=require('node:crypto');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
let duplicateBytes=0;
// Browser experiment is not part of the core website. The Android native renderer
// is packaged separately by Gradle, and the shared cockpit paths remain published.
const excluded = new Set(['cockpit/maplibre-trial.js','cockpit/maplibre-trial.css']);
const isExcluded = relative => excluded.has(relative) ||
 relative === 'assets/vendor/maplibre' || relative.startsWith('assets/vendor/maplibre/');
const publishedFiles=['index.html','sw.js','manifest.webmanifest','intelligence/system-health.js','intelligence/cockpit-health.js','intelligence/core.js','intelligence/support-report.js'];
const publishedDirectories=['assets','diagnostics','roadside','trips','transfer','install','privacy','terms','egypt-market','cockpit','content','design-studio','tabloh-chat'];
fs.rmSync(destination,{recursive:true,force:true});fs.mkdirSync(destination,{recursive:true});
function copyPublic(relativePath){
 const source=path.join(root,relativePath);
 if(!fs.existsSync(source))throw Error('Missing public asset: '+relativePath);
 const target=path.join(destination,relativePath);
 fs.cpSync(source,target,{recursive:true,filter:(entry)=>{
  const relative=path.relative(root,entry);
  if(fs.lstatSync(entry).isSymbolicLink())return false;
  const posix=relative.split(path.sep).join('/');
  if(isExcluded(posix))return false;
  if(posix.startsWith('assets/garaj/Vehicle-UI/')&&fs.statSync(entry).isFile()&&!sw.includes(posix)){
   const bytes=fs.readFileSync(entry),hash=crypto.createHash('sha256').update(bytes).digest('hex');
   if(hashes.has(hash)){duplicateBytes+=bytes.length;return false}
  }
  return !relative.split(path.sep).some(segment=>segment.startsWith('.'));
 }});
}
for(const filename of publishedFiles)copyPublic(filename);
for(const directory of publishedDirectories)copyPublic(directory);
// Web pairing is disabled unless the operator explicitly selects the actual same-origin API host.
const webChatOrigin=process.env.TABLOH_CHAT_WEB_ORIGIN;
if(webChatOrigin){
 const u=new URL(webChatOrigin);
 if(u.protocol!=='https:'||u.origin!==webChatOrigin||!/^https:\/\/[A-Za-z0-9.-]+(?::[0-9]+)?$/.test(webChatOrigin)||u.hostname==='localhost')throw Error('Invalid web Tabloh Chat origin');
 const page=path.join(destination,'index.html'),html=fs.readFileSync(page,'utf8');
 if(!html.includes('</head>'))throw Error('Missing app head');
 fs.writeFileSync(page,html.replace('</head>','<meta name="tabloh-chat-origin" content="'+webChatOrigin+'"></head>'));
}
const contentPage = path.join(destination,'content','index.html');
const appVersion = require('../package.json').version;
const contentHtml = fs.readFileSync(contentPage,'utf8');
if (!contentHtml.includes('data-app-version="unavailable"')) throw Error('Missing content version placeholder');
require('./release-version.cjs').releaseCode(appVersion);
fs.writeFileSync(contentPage,contentHtml.replace('data-app-version="unavailable"', 'data-app-version="'+appVersion+'"'));

// Versioned, user-initiated downloads are hosted separately from the Android payload.
copyPublic('offline-data');
// Rewrite staged output only: leaving a missing file in the critical service
// worker precache would make a clean offline installation fail.
const cockpitFile=path.join(destination,'cockpit','index.html');
const cockpitHtml=fs.readFileSync(cockpitFile,'utf8')
 .replace(/<link\s+rel="stylesheet"\s+href="maplibre-trial\.css(?:\?[^"]*)?"\s*>/gi,'')
 .replace(/<script\s+src="maplibre-trial\.js(?:\?[^"]*)?"\s+defer\s*><\/script>/gi,'');
if(/maplibre-trial\.(?:js|css)|assets\/vendor\/maplibre\//i.test(cockpitHtml))
 throw Error('Unexpected MapLibre browser trial reference in published cockpit HTML');
fs.writeFileSync(cockpitFile,cockpitHtml);
const publishedSW=sw.replace(/^(const CORE=)(\[[^\n]*\]);/m,(_match,prefix,list)=>{
 // CORE is a flat list of quoted URL strings, not executable expressions.
 const urls=list.match(/(['"])([^'"]+)\1/g)||[];
 if('['+urls.join(',')+']'!==list.replace(/,\s+/g,',')) throw Error('Unexpected service worker CORE format');
 return prefix+'['+urls.filter(entry=>{
   const relative=entry.slice(1,-1).split('?')[0].replace(/^\.\//,'');
   return !isExcluded(relative);
 }).join(',')+'];';
});
if(/maplibre-trial\.(?:js|css)|assets\/vendor\/maplibre\//i.test(publishedSW))
 throw Error('Unexpected MapLibre browser trial reference in published service worker');
fs.writeFileSync(path.join(destination,'sw.js'),publishedSW);

function createWebVersionMarker(versionName){
  const versionCode=require('./release-version.cjs').releaseCode(versionName);
  return {schemaVersion:2,projectId:'altabloh',platform:'web',versionCode,versionName};
}
fs.writeFileSync(path.join(destination,'version.json'),JSON.stringify(createWebVersionMarker(require('../package.json').version))+'\n','utf8');
console.log('Cloudflare Pages artifact is ready in dist/ (public website assets only).');
console.log('Duplicate archive visual bytes excluded:',duplicateBytes);