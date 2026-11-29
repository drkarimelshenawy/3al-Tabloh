'use strict';
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const sizes = [[1536,864],[360,800],[393,873],[800,480],[1024,600],[1280,720],[1920,720],[740,320],[915,412],[600,760],[1180,532],[480,800],[1536,710],[1920,1080],[2560,720],[2560,1080],[1280,480],[720,1280],[1080,1920]];
const folder = process.env.QA_OUTPUT || 'automotive-qa';
const base = process.env.QA_URL || 'http://127.0.0.1:8765';

function measure(mode) {
  const box = el => el.getBoundingClientRect();
  const geometry = {scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    conflicts:[],clipped:[],instrument:null,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio};
  const names = ['.runtime-bar','.auto-nav','.auto-media','.auto-vehicle'];
  names.push(...(mode === 'drive' ? ['.dial','#gpsDescription','.precision-trip','.auto-dock'] :
    ['.precision-home-clock','.precision-sidebar','.auto-favorites']));
  const rects = names.map(selector => {
    const el = document.querySelector(selector), r = box(el);
    if (r.width < 1 || r.height < 1 || r.left < -1 || r.right > innerWidth+1 ||
        r.top < -1 || r.bottom > innerHeight+1 || el.scrollHeight > el.clientHeight+3) {
      geometry.clipped.push(selector);
    }
    return r;
  });
  geometry.rects = Object.fromEntries(names.map((name,i)=>[name,rects[i].toJSON()]));
  for (let i=0; i<names.length; i++) for (let j=0; j<i; j++) {
    const a=rects[i], b=rects[j];
    if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) geometry.conflicts.push([names[i],names[j]]);
  }
  if (mode === 'drive') geometry.instrument = box(document.querySelector('.dial')).width;
  const controls = document.querySelectorAll('.precision-sidebar button,.auto-dock button,.auto-nav button,.auto-transport button,.auto-status>button');
  for (const el of controls) {
    if (!el.getClientRects().length || el.disabled) continue;
    const r=box(el), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    if (!el.contains(hit) || r.height < (el.closest(".navigation-tools")?32:43) || r.width < 39) geometry.clipped.push(el.getAttribute('aria-label')||el.textContent);
  }
  for(const selector of ['#autoTrack','.auto-vehicle b','.auto-favorites button span:not(.auto-fav-icon)']){
    for(const text of document.querySelectorAll(selector)){
      if(!text.getClientRects().length)continue;
      const card=text.closest('.auto-surface'),r=box(text),c=box(card);
      // The favorites strip scrolls horizontally; each rendered label must fit vertically.
      if(r.height<1||r.bottom>c.bottom+1||r.top<c.top-1||(getComputedStyle(text).webkitLineClamp==='none'&&text.scrollHeight>text.clientHeight+2)){
        geometry.clipped.push(selector+' '+text.textContent);
      }
    }
  }
  return geometry;
}

async function check(page, mode, name, results) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const geometry = await page.evaluate(measure,mode);
  const [width,height]=geometry.viewport;
  await page.screenshot({path:path.join(folder,name+'.png'),animations:'disabled'});
  results.push({name,geometry});
  assert.equal(geometry.conflicts.length,0,JSON.stringify(geometry.conflicts));
  assert.equal(geometry.clipped.length,0,JSON.stringify(geometry.clipped));
  assert(geometry.scroll[0]<=width+1 && geometry.scroll[1]<=height+1,'Document exceeds viewport');
  if (mode==='drive') assert(geometry.instrument>=Math.min(width,height)*.35,'Instrument is missing or too small');
}

// Simulate larger text while leaving the viewport and touch targets at the same density.
async function enlargeText(page,scale){
  const rules=await page.evaluate(factor=>{
    const nodes=document.querySelectorAll('.runtime-bar *, .auto-stage *, .precision-sidebar *, .auto-dock *');
    return Array.from(nodes).filter(el=>el instanceof HTMLElement && el.getClientRects().length &&
      Array.from(el.childNodes).some(node=>node.nodeType===Node.TEXT_NODE && node.textContent.trim()))
      .map((el,index)=>{
        el.dataset.qaText=String(index);
        return '[data-qa-text="'+index+'"]{font-size:'+parseFloat(getComputedStyle(el).fontSize)*factor+'px!important}';
      }).join('\n');
  },scale);
  const session=await page.context().newCDPSession(page);
  {
    await session.send('DOM.enable');await session.send('CSS.enable');
    const {frameTree}=await session.send('Page.getFrameTree');
    const {styleSheetId}=await session.send('CSS.createStyleSheet',{frameId:frameTree.frame.id});
    await session.send('CSS.setStyleSheetText',{styleSheetId,text:rules});
  }
}

(async()=>{
  fs.mkdirSync(folder,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const results=[],errors=[];
  try {
    for(const mode of ['drive','autohome']) for(const lang of ['ar','en']) for(const [width,height] of sizes.filter(([w])=>!process.env.QA_WIDTH || w===Number(process.env.QA_WIDTH))) {
      const phone=width===393||width===360;
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:phone?(width===360?2:2.75):1,reducedMotion:'reduce'});
      const page=await context.newPage();
      const name=[mode,lang,width+'x'+height].join('-');
      page.on('pageerror',e=>errors.push({name,error:e.message}));
      page.on('response',res=>{if(res.status()>=400)errors.push({name,error:res.status()+' '+res.url()})});
      try {
        const stress=[740,915,600,1180].includes(width);
        const count=stress?({740:1,915:3,600:6,1180:6})[width]:0;
        await page.addInitScript(({lang,count})=>{
          localStorage.setItem('3at-lang',lang);
          const labels=lang==='ar'?['خدمة الملاحة','مشغل الموسيقى','مساعد الرحلات','جهات الاتصال','دليل المركبة','الراديو']:['Route planner','Music player','Trip assistant','Contacts','Vehicle guide','Radio'];
          const apps=labels.slice(0,count).map((label,i)=>({label,packageName:'qa.preview.app'+i}));
          localStorage.setItem('3al-tabloh:drive:favorites:v1',JSON.stringify(apps));
        },{lang,count});
        await page.goto(base+'/cockpit/index.html?mode='+mode);
        const nav=page.locator((mode==='drive'?'.auto-dock':'.precision-sidebar')+' [data-auto-action="navigation"]');
        await nav.waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'),lang);
        if(stress){
          await enlargeText(page,width===600||width===1180?1.5:1.25);
          if(mode==='autohome')assert.equal(await page.locator('.precision-favorite-list button').count(),count+5);
        }
        await check(page,mode,name,results);
        if(phone) {
          const cdp=await context.newCDPSession(page);
          await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:6,left:30,right:8,bottom:12}});
          await page.setViewportSize({width:height,height:width});
          await check(page,mode,name+'-rotated',results);
          await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:26,left:0,right:0,bottom:14}});
          await page.setViewportSize({width,height});
          await check(page,mode,name+'-returned',results);
        }
        await nav.click();
        assert(await page.locator('#navigationPanel').evaluate(el=>el.open),'Navigation did not open');
      } catch(error) {errors.push({name,error:error.message});console.error(name,error.message)}
      finally {await context.close()}
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(folder,'results.json'),JSON.stringify({results,errors},null,2));
  }
  console.log(results.length+' captures, '+errors.length+' errors');
  if(errors.length)process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1});
