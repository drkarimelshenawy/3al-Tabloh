const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{JSDOM}=require(process.env.JSDOM_PATH||'jsdom');
(async()=>{let checks=0;for(const mode of ['drive','autohome'])for(const lang of ['ar','en']){
 const dom=new JSDOM(fs.readFileSync('cockpit/index.html','utf8'),{url:'https://localhost/cockpit/index.html?mode='+mode,runScripts:'outside-only',pretendToBeVisual:true});const w=dom.window,d=w.document;
 w.localStorage.setItem('3at-lang',lang);w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 for(const script of d.querySelectorAll('script[src]')){const file=path.resolve('cockpit',script.getAttribute('src').split('?')[0]);if(fs.existsSync(file))w.eval(fs.readFileSync(file,'utf8'));}
 await new Promise(r=>setTimeout(r,20));
 assert(d.body.classList.contains('sovereign-ui'));checks++;
 assert.equal(d.querySelectorAll('#time').length,1);checks++;
 assert.equal(d.querySelectorAll('.auto-dock button').length,7);checks++;
 for(const [action,id] of Object.entries({navigation:'navigationPanel',media:'localMediaPanel',gps:'gpsPanel',obd:'obdWifi',design:'driveStudio',apps:'driveAppsPanel',launcher:'driveLauncherPanel'})){d.querySelector('.auto-dock [data-auto-action="'+action+'"]').click();assert(d.getElementById(id).open);checks++;d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!d.getElementById(id).open);checks++;}
 assert.equal(d.querySelector('.dial-inner b').textContent,'—');checks++;
 for(const skin of w.TablohDriveStudio.THEMES){w.TablohDriveStudio.apply(d,{skin:skin.id,scene:'horizon'});assert.equal(d.body.dataset.driveSkin,skin.id);checks++}
 for(const scene of w.TablohDriveStudio.SCENES){w.TablohDriveStudio.apply(d,{skin:'sovereign',scene:scene.id});assert.equal(d.body.dataset.driveScene,scene.id);checks++}
 w.dispatchEvent(new w.CustomEvent('tabloh-favorite',{detail:{packageName:'org.example.player',label:'Player'}}));assert(w.localStorage.getItem('3al-tabloh:drive:favorites:v1').includes('org.example.player'));checks++;
 w.dispatchEvent(new w.CustomEvent('tabloh-favorite',{detail:{packageName:'org.example.player',label:'Player'}}));assert.equal(JSON.parse(w.localStorage.getItem('3al-tabloh:drive:favorites:v1')).length,0);checks++;
 dom.window.close();
 }console.log(JSON.stringify({checks,failures:0,note:'DOM behavior only; no rendered geometry or Android device assertions'}))})();
