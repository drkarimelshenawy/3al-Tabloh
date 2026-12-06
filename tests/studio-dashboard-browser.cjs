'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const root=path.resolve(__dirname,'../dist-android');
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
  try{const data=await fs.readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
 try{
  for(const [theme,lang,width,height] of [['dark','ar',740,900],['light','ar',740,900],['dark','en',390,844],['light','ar',320,690],['light','ar',780,392]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1.3,serviceWorkers:'block'}),errors=[];
   page.setDefaultTimeout(10500);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
   await page.addInitScript(({theme,lang})=>{localStorage.setItem('3at-theme',theme);localStorage.setItem('3at-lang',lang)},{theme,lang});
   await page.goto(origin+'/index.html#/home');
   await page.locator('.onboarding-v05').waitFor();
   await page.evaluate(version=>new Promise((resolve,reject)=>{
    const q=indexedDB.open('3alTablohDB');q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{const db=q.result;const tx=db.transaction(['vehicles','settings','expenseEntries','fuelEntries'],'readwrite');
     const stamp=new Date().toISOString();
     tx.objectStore('vehicles').put({id:'fixture-1',status:'active',make:'إم جي',model:'IM6',year:2026,currentOdometer:666,vehicleKind:'car',preferredFuel:'بنزين 92',createdAt:stamp,updatedAt:stamp});
     tx.objectStore('vehicles').put({id:'fixture-2',status:'inactive',make:'Toyota',model:'Corolla',year:2024,currentOdometer:23400,vehicleKind:'car',preferredFuel:'بنزين 95',createdAt:stamp,updatedAt:stamp});
     for(const [id,value] of [['activeVehicleId','fixture-1'],['uiIntroVersion',version],['localProfile',{name:'QA local',mode:'local'}]])tx.objectStore('settings').put({id,value,updatedAt:stamp});
     tx.objectStore('expenseEntries').put({id:'fixture-exp',vehicleId:'fixture-1',amount:360,recordedAt:stamp,category:'مصروف',description:'QA expense',auto:false});
     tx.objectStore('fuelEntries').put({id:'fixture-fuel',vehicleId:'fixture-1',liters:28,total:490,odometer:666,recordedAt:stamp,fuelType:'بنزين 92',isFull:false});
     tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)};
   }),require('../package.json').version);
   await page.reload();
   const dashboard=page.locator('.tabloh-dashboard');await dashboard.waitFor();
   const logo=page.locator(".app-header .studio-header-logo"); await logo.waitFor(); await logo.evaluate(img=>img.decode());
   const mark=await logo.evaluate(img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const corners=[[0,0],[c.width-1,0],[0,c.height-1],[c.width-1,c.height-1]].map(([x,y])=>ctx.getImageData(x,y,1,1).data[3]);const css=getComputedStyle(img);return {corners,border:css.borderTopWidth,bg:css.backgroundColor,shadow:css.boxShadow,filter:css.filter}});
   assert.deepEqual(mark.corners,[0,0,0,0]);assert.equal(mark.border,'0px');assert.equal(mark.bg,'rgba(0, 0, 0, 0)');assert.equal(mark.shadow,'none');
   if(theme==='dark')assert.match(mark.filter,/night-wordmark/);else assert.equal(mark.filter,'none');
   await page.locator('.app-header .global-menu').click();
   const drawer=page.locator('.navigation-drawer.open');
   const drawerLogo=drawer.locator('.drawer-brand img');
   await drawerLogo.waitFor();
   assert.equal(await drawerLogo.getAttribute('src'),await logo.getAttribute('src'));
   const drawerMark=await drawerLogo.evaluate(async img=>{
    await img.decode();
    const css=getComputedStyle(img),rect=img.getBoundingClientRect();
    const close=img.nextElementSibling.getBoundingClientRect();
    return {filter:css.filter,bg:css.backgroundColor,border:css.borderTopWidth,shadow:css.boxShadow,
      separated:rect.right<=close.left+1||close.right<=rect.left+1};
   });
   assert.deepEqual(drawerMark,{filter:mark.filter,bg:mark.bg,border:mark.border,shadow:mark.shadow,separated:true});
   if(process.env.TABLOH_DASH_CAPTURE && width===740)await page.screenshot({path:path.join(process.env.TABLOH_DASH_CAPTURE,'drawer-'+theme+'.png'),animations:'disabled'});
   await drawer.locator('.close-drawer').click();
   await drawer.waitFor({state:'hidden'});
   const headerBoxes=await page.locator(".app-header").evaluate(el=>[...el.querySelectorAll("button,img.studio-header-logo,a")].map(x=>[x.getBoundingClientRect().left,x.getBoundingClientRect().right]).sort((a,b)=>a[0]-b[0]));
   assert.ok(headerBoxes.every(([l,r],i)=>l>=0 && r<=width+1 && (!i || l>=headerBoxes[i-1][1]-1)), JSON.stringify(headerBoxes));
   assert.equal(await dashboard.locator('.dashboard-shortcuts > a').count(),6);
   assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
   assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('dark')),theme==='dark');
   const widths=await page.evaluate(()=>{const s=document.querySelector('.app-scroll'),d=document.querySelector('.tabloh-dashboard');return [s.clientWidth,s.scrollWidth,d.clientWidth,d.scrollWidth]});
   assert.ok(widths[1]<=widths[0]+1&&widths[3]<=widths[2]+1,JSON.stringify(widths));
   await page.locator('#vehicleHero h1').getByText(/IM6/).waitFor();
   await page.locator('.premium-summary').getByText(/28|٢٨/).waitFor();
   if(process.env.TABLOH_DASH_CAPTURE && width===740)await page.screenshot({path:path.join(process.env.TABLOH_DASH_CAPTURE,'AlTabloh-Studio-'+theme+'.png'),animations:'disabled'});
   const quick=page.locator('#homeFab'), pills=page.locator('#fabActions');
   assert.ok(await pills.isHidden());
   await quick.click();assert.equal(await quick.getAttribute('aria-expanded'),'true');
   await pills.locator('img').evaluate(img=>img.decode());
   assert.deepEqual(await pills.locator('button').evaluateAll(btns=>btns.map(b=>b.dataset.fab)),['fuel','maintenance','expense']);
   const checkPills=async()=>assert.equal(await pills.evaluate(el=>{
    const btns=[...el.querySelectorAll('button')],header=document.querySelector('.app-header').getBoundingClientRect(),nav=document.querySelector('.app-frame>nav').getBoundingClientRect();
    return el.closest('.app-frame')===el.parentElement.parentElement &&
      btns.every((b,i)=>{const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
       return b.contains(hit)&&r.top>=header.bottom&&r.bottom<=nav.top&&r.left>=0&&r.right<=innerWidth&&(!i||r.top>=btns[i-1].getBoundingClientRect().bottom)});
   }),true);
   await checkPills();
   await page.locator('.app-scroll').evaluate(el=>el.scrollTop=260);
   await checkPills();
   if(process.env.TABLOH_DASH_CAPTURE&&lang==='ar'&&width===320)await page.screenshot({path:path.join(process.env.TABLOH_DASH_CAPTURE,'quick-add-light.png'),animations:'disabled'});
   await page.keyboard.press('Escape');assert.ok(await pills.isHidden());assert.equal(await quick.evaluate(b=>b===document.activeElement),true);
   await quick.click();await pills.locator('[data-fab=maintenance]').click();assert.ok(await pills.isHidden());
   await page.locator('#maintUnifiedForm').waitFor({state:'visible'});
   await page.reload();await dashboard.waitFor();
   if(width===740){
    await page.locator('#nextCar').click();await page.locator('#vehicleHero h1').getByText(/Corolla/).waitFor();
    await page.locator('#prevCar').click();await page.locator('#vehicleHero h1').getByText(/IM6/).waitFor();
    await page.locator('#homeFab').click();assert.equal(await page.locator('#homeFab').getAttribute('aria-expanded'),'true');
    await page.locator('#homeFab').click();
    await page.locator('a[href="#/activity/expenses"]').click();await page.locator('#historyType').waitFor();
    assert.equal(await page.locator('#historyType').inputValue(),'مصروف');
    assert.equal(await page.locator('.logitem:not(.hidden)').count(),1);
    await page.locator('[data-nav=home]').click();
    await page.locator('.dashboard-drive').click();
    await page.waitForURL(/\/cockpit\/index\.html\?mode=drive$/);
    await page.locator('.auto-stage').waitFor();
    assert.equal(await page.locator('body').getAttribute('data-runtime'),'drive');
    assert.equal(await page.locator('#driveOpenConfirm').count(),0);
    assert.deepEqual(errors,[]);
   }
   await page.close();
  }
  console.log('PASS dark/light dashboard, phone and tablet fit, RTL/LTR, vehicle switch, monthly data, expenses filter, quick add stacking/actions and Drive Mode entry');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
