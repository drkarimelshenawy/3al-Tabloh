const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require(process.env.JSDOM_PATH||'jsdom');
(async()=>{let checks=0;for(const mode of ['drive','autohome'])for(const lang of ['ar','en']){
const dom=new JSDOM(fs.readFileSync('cockpit/index.html','utf8'),{url:'https://localhost/cockpit/index.html?mode='+mode,runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window,d=w.document;w.localStorage.setItem('3at-lang',lang);w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
for(const script of d.querySelectorAll('script[src]')){const p=path.resolve('cockpit',script.getAttribute('src').split('?')[0]);if(fs.existsSync(p))w.eval(fs.readFileSync(p,'utf8'));}
await new Promise(r=>setTimeout(r,30));assert(d.body.classList.contains('precision-ui'));checks++;
assert.equal(d.querySelectorAll('#time').length,1);checks++;assert.equal(d.querySelector('.dial-inner b').textContent,'—');checks++;
assert(d.querySelector('.precision-dial-road'));checks++;assert(d.querySelector('.precision-seek').disabled);checks++;
assert.equal(d.querySelector('.precision-telemetry').textContent.includes('—'),true);checks++;
const container=mode==='autohome'?'.precision-sidebar':'.auto-dock';
if(mode==='autohome'){assert(d.querySelector('.precision-home-clock #time'));checks++;assert.equal(d.querySelectorAll('.precision-sidebar button').length,6);checks++;}
for(const [a,id] of Object.entries({navigation:'navigationPanel',media:'localMediaPanel',apps:'driveAppsPanel',design:'driveStudio',launcher:'driveLauncherPanel'})){d.querySelector(container+' [data-auto-action="'+a+'"]').click();assert(d.getElementById(id).open);checks++;d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!d.getElementById(id).open);checks++;}
dom.window.close();
}console.log(JSON.stringify({checks,failures:0,kind:'DOM interaction, not rendered visual comparison'}))})();
