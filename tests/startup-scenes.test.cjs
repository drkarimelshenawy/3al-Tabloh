'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=path=>fs.readFileSync(path,'utf8');
const source=read('assets/startup-scenes.js');
function mounted({kind='app',search='',hash='',framed=false,reduced=false,hidden=false,seen=false}={}){
 const w={},events=[];
 const context={URL,URLSearchParams,window:w,location:{search,hash},sessionStorage:{getItem:()=>seen?'1':null},
  matchMedia:()=>({matches:reduced}),document:{currentScript:{dataset:{startup:kind},src:'https://app.invalid/assets/startup-scenes.js?v=1'},hidden,readyState:'loading',addEventListener:n=>events.push(n)}};
 w.top=framed?{}:w;
 vm.runInNewContext(source,context);
 return events.includes('DOMContentLoaded');
}
test('only normal application entry is animated, once per browsing session',()=>{
 assert(mounted());assert(mounted({hash:'#/home'}));
 for(const opt of [{seen:true},{hash:'#/settings/about'},{search:'?action=update'},{reduced:true},{hidden:true},{framed:true}])assert(!mounted(opt));
});
test('only direct standalone Drive Mode is animated, not preview or AutoHome',()=>{
 assert(mounted({kind:'drive',search:'?mode=drive'}));
 for(const opt of [{search:''},{search:'?mode=autohome'},{search:'?mode=drive',framed:true},{search:'?mode=drive',reduced:true}])assert(!mounted({kind:'drive',...opt}));
});
test('production entry points include the shared startup assets in the offline shell',()=>{
 const root=read('index.html'),drive=read('cockpit/index.html'),sw=read('sw.js');
 assert.match(root,/assets\/startup-scenes\.js\?v=1" data-startup="app" defer/);
 assert.match(drive,/\.\.\/assets\/startup-scenes\.js\?v=1" data-startup="drive" defer/);
 for(const ext of ['js','css'])assert(sw.includes('./assets/startup-scenes.'+ext+'?v=1'));
 const css=read('assets/startup-scenes.css');assert.match(css,/pointer-events:none/);assert.match(css,/prefers-reduced-motion:reduce/);
});
