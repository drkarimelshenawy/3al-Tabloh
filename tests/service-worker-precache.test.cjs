'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const sw=read('sw.js'),pkg=JSON.parse(read('package.json'));
const coreSource=sw.match(/const CORE=\[([\s\S]*?)\];/);
const core=[...coreSource[1].matchAll(/['"]\.\/([^'"]+)['"]/g)].map(match=>match[1]);
const assetPath=url=>url.split('?')[0];
const pages=core.filter(url=>/\.html$/.test(assetPath(url)));
// Known gaps, kept explicit so a new mismatch fails the suite. Each one is a
// deliberate or pre-existing exception, not a licence to add more.
const KNOWN_GAPS=[
 // Fetched separately by the install handler inside try/catch: optional telemetry
 // must never fail the app-shell install, so it is not in CORE on purpose.
 'index.html -> assets/telemetry.js?v=0.9.10.1'
];
const resolve=(page,ref)=>{
 if(/^(?:[a-z]+:|\/\/|#)/i.test(ref))return null;
 const dir=path.posix.dirname(page);
 return path.posix.normalize(dir==='.'?ref:dir+'/'+ref).replace(/^\.\//,'');
};

test('the precache list names each asset exactly once',()=>{
 const byPath=new Map();
 for(const url of core){
  const key=assetPath(url);
  byPath.set(key,[...(byPath.get(key)||[]),url]);
 }
 const repeated=[...byPath].filter(([,urls])=>urls.length>1).map(([key,urls])=>key+': '+urls.join(' , '));
 assert.deepEqual(repeated,[],'the same file must not be precached under two different query strings');
 assert.equal(new Set(core).size,core.length,'no entry may be listed twice');
 assert.ok(!/,\s*,/.test(coreSource[1]),'no elided entries: a hole in CORE would break cache.addAll');
 assert.ok(core.length>500,'the precache list should still cover the whole app shell');
});

test('every script and stylesheet a precached page loads is precached under the same URL',()=>{
 const precached=new Set(core),gaps=[];
 for(const page of pages){
  const html=read(page);
  const refs=[...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g),...html.matchAll(/<link[^>]*\shref="([^"]+\.css[^"]*)"/g)].map(match=>match[1]);
  for(const ref of refs){
   const url=resolve(page,ref);
   if(!url||precached.has(url))continue;
   gaps.push(page+' -> '+url);
  }
 }
 assert.deepEqual(gaps.sort(),[...KNOWN_GAPS].sort(),'a cold offline open would miss these requests');
});

test('the service worker cache name tracks package.json',()=>{
 const cache=sw.match(/const CACHE='([^']+)'/);
 assert.ok(cache,'sw.js must declare its cache name');
 assert.equal(cache[1],'3al-tabloh-v'+pkg.version+'-r'+pkg.cacheRevision);
 assert.ok(sw.includes('/* v'+pkg.version+':'),'the header comment must name the release it belongs to');
});

test('every precached file exists in the repository',()=>{
 const missing=core.filter(url=>{
  const file=assetPath(url);
  if(file===''||file.endsWith('/'))return false;
  return !fs.existsSync(path.join(root,file));
 });
 assert.deepEqual(missing,[],'a missing precached file would fail cache.addAll and break the whole install');
});
