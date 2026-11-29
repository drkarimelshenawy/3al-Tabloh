'use strict';
/* Run against actual served UI in Playwright. Screenshots + geometry, no mock state. */
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const SIZES=[[1536,864],[360,800],[393,873],[800,480],[1024,600],[1280,720],[1920,720]];
const URL_BASE=process.env.QA_URL||'http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:['--no-sandbox']
 });
 const results=[],folder=process.env.QA_OUTPUT||'automotive-qa';
 fs.mkdirSync(folder,{recursive:true});
 let failures=0;
 try{
  for(const mode of ['drive','autohome'])for(const lang of ['ar','en'])
   for(const [width,height] of SIZES){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(String(e.message)));
    await page.addInitScript(l=>localStorage.setItem('3at-lang',l),lang);
    const name=[mode,lang,width+'x'+height].join('-');
    try{
     await page.goto(URL_BASE+'/cockpit/index.html?mode='+mode,{waitUntil:'load'});
     await page.locator(mode==='autohome'?'.precision-sidebar':'.sovereign-ui .auto-dock').waitFor({timeout:12000});
     const geometry=await page.evaluate(()=>{
      const names=['.runtime-bar','.auto-stage','.auto-nav','.auto-cluster','.auto-media','.auto-vehicle','.auto-favorites','.auto-dock','.precision-sidebar','.precision-home-clock','.precision-trip'];
      const rects={};
      for(const selector of names){
       const el=document.querySelector(selector);
       if(!el)continue;
       const cs=getComputedStyle(el),r=el.getBoundingClientRect();
       if(cs.display==='none'||r.width<1||r.height<1)continue;
       rects[selector]={x:r.left,y:r.top,right:r.right,bottom:r.bottom,
        width:r.width,height:r.height,scrollH:el.scrollHeight,clientH:el.clientHeight};
      }
      const children=['.auto-nav','.auto-cluster','.auto-media','.auto-vehicle','.auto-favorites'];
      const conflicts=[];
      for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){
       const a=rects[children[i]],b=rects[children[j]];if(!a||!b)continue;
       const w=Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x));
       const h=Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
       if(w*h>40)conflicts.push([children[i],children[j],Math.round(w*h)]);
      }
      const clipped=children.filter(n=>{
       const r=rects[n];return r&&r.scrollH>r.clientH+4;
      });
      return {
       viewport:[innerWidth,innerHeight],
       scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
       rects,conflicts,clipped
      };
     });
     await page.screenshot({path:path.join(folder,name+'.png'),fullPage:false});
     const stage=geometry.rects['.auto-stage'],dock=geometry.rects[mode==='autohome'?'.precision-sidebar':'.auto-dock'];
     assert(stage&&dock,'Missing active cockpit stage/dock');
     assert.equal(errors.length,0,'JavaScript errors: '+errors.join('; '));
     assert(geometry.scroll[0]<=width+1,'Document horizontal overflow');
     assert(dock.x>=-1&&dock.right<=width+1,'Dock beyond horizontal viewport');
     assert(dock.bottom<=height+1,'Dock below viewport');
     assert.equal(geometry.conflicts.length,0,'Overlapping cards: '+JSON.stringify(geometry.conflicts));
     assert.equal(geometry.clipped.length,0,'Clipped card content: '+geometry.clipped.join(', '));
     await page.locator((mode==='autohome'?'.precision-sidebar':'.auto-dock')+' [data-auto-action="navigation"]').click();
     assert(await page.locator('#navigationPanel').evaluate(el=>el.open),'Navigation overlay not opening');
     results.push({name,pass:true,geometry,errors});
     console.log('PASS '+name);
    }catch(err){
     failures++;
     results.push({name,pass:false,error:String(err),errors});
     console.error('FAIL '+name+': '+err.message);
    }finally{await context.close()}
   }
 }finally{
  fs.writeFileSync(path.join(folder,'results.json'),JSON.stringify({failures,results},null,2));
  await browser.close();
 }
 if(failures){console.error('FAILED '+failures+' viewport cases. Review screenshots and results.json');process.exitCode=1}
 else console.log('PASS visual geometry: '+results.length+' actual rendered viewports');
})().catch(e=>{console.error(e);process.exitCode=1});

