'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const allSizes=[[320,568,'ar'],[390,844,'en'],[768,1024,'en'],[640,240,'en'],[1024,350,'ar'],[1366,768,'ar']];
const sizes=process.env.TABLOH_TEST_WIDTH?allSizes.filter(size=>String(size[0])===process.env.TABLOH_TEST_WIDTH):allSizes;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.woff2':'font/woff2'};
const source=path.resolve(process.env.TABLOH_COCKPIT_ROOT||path.join(__dirname,fs.existsSync(path.join(__dirname,'../dist-android/cockpit/index.html'))?'../dist-android':'..'));

async function geometry(panel,control){
 return panel.evaluate((node,selector)=>{
  const rect=n=>n.getBoundingClientRect().toJSON();
  const close=node.querySelector(selector);
  return {panel:rect(node),close:close&&rect(close),scrollHeight:node.scrollHeight,clientHeight:node.clientHeight,
   width:innerWidth,height:innerHeight,scrollWidth:node.scrollWidth,clientWidth:node.clientWidth};
 },control);
}
function inViewport(box,view,label){
 for(const k of ['left','top'])assert.ok(box[k]>=-1,label+' clips '+k+' '+JSON.stringify(box));
 assert.ok(box.right<=view.width+1 && box.bottom<=view.height+1,label+' exceeds viewport '+JSON.stringify(box));
}
async function check(page,panel,control,expectSticky,label){
 const g=await geometry(panel,control);
 inViewport(g.panel,g,label);
 assert.ok(g.scrollWidth<=g.clientWidth+2,label+' overflows horizontally: '+g.scrollWidth+'/'+g.clientWidth);
 assert.ok(g.close,label+' is missing a close action');
 inViewport(g.close,g,label+' close');
 assert.ok(g.close.width>=43.9 && g.close.height>=43.9,label+' has a tiny close action: '+JSON.stringify(g.close));
 if(expectSticky&&g.scrollHeight>g.clientHeight+4){
  await panel.evaluate(n=>n.scrollTop=n.scrollHeight);
  const end=await geometry(panel,control);
  inViewport(end.close,end,label+' close after scroll');
  assert.ok(end.close.top>=end.panel.top-1 && end.close.bottom<=end.panel.bottom+1,label+' close is not reachable after scroll');
  await panel.evaluate(n=>n.scrollTop=0);
 }
}
(async()=>{
 let browser;
 const server=http.createServer((req,res)=>{
  const file=path.resolve(source,'.'+new URL(req.url,'http://127.0.0.1').pathname);
  if(!file.startsWith(source+path.sep)) return res.writeHead(404).end();
  fs.readFile(file,(err,data)=>res.writeHead(err?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(err?'Not found':data));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const failures=[];
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
  for(const [width,height,language] of sizes) for(const mode of ['autohome','drive']){
   const dark=language==='en';
   const page=await browser.newPage({viewport:{width,height},colorScheme:dark?'dark':'light'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   await page.addInitScript(language=>{
    localStorage.setItem('3at-lang',language);
    for(const runtime of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+runtime,'done');
    const drive={
     listApps:async()=>({apps:Array.from({length:48},(_,i)=>({label:i===0?'Test Music':'Test App '+i,packageName:'com.example.fixture'+i}))}),
     getAppIcon:async()=>({dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII='}),
     launchApp:async({packageName})=>{window.fixtureLaunched=packageName;return {}}
    };
    window.Capacitor={isNativePlatform:()=>true,isPluginAvailable:()=>false,Plugins:{TablohDrive:drive}};
   },language);
   const prefix=mode+' '+width+'x'+height+' '+language;
   try{
    await page.goto(origin+'/cockpit/index.html?mode='+mode);
    await page.locator('.auto-stage').waitFor({timeout:3000});
    const rail=mode==='drive'?'.auto-dock':'.precision-sidebar';
    const worked=[];
    async function palette(panel,btn){
     const snapshot=()=>panel.evaluate((n,selector)=>{
      const heading=n.querySelector('h2'),button=n.querySelector(selector);
      return [getComputedStyle(n).backgroundImage,getComputedStyle(heading).color,getComputedStyle(button).backgroundColor];
     },btn);
     const old=await page.evaluate(()=>document.body.dataset.driveSkin);
     const captures=process.env.TABLOH_MENU_CAPTURES;
     const capture=skin=>captures&&width===1024&&mode==='drive'&&btn==='.precision-action-close'?page.screenshot({path:path.join(captures,'media-menu-'+skin+'.png')}):Promise.resolve();
     await page.evaluate(()=>document.body.dataset.driveSkin='carbon');const carbon=await snapshot();await capture('carbon');
     await page.evaluate(()=>document.body.dataset.driveSkin='pearl');const pearl=await snapshot();await capture('pearl');
     assert.equal(carbon[1],'rgb(255, 103, 90)',prefix+' Carbon heading');
     assert.equal(pearl[1],'rgb(18, 111, 160)',prefix+' Pearl heading');
     assert.notEqual(carbon[0],pearl[0],prefix+' menu surface must follow theme');
     assert.notEqual(carbon[2],pearl[2],prefix+' menu control must follow theme');
     await page.evaluate(value=>{if(value)document.body.dataset.driveSkin=value;else delete document.body.dataset.driveSkin;},old);
    }
    const use=async(action,selected,dialog=false)=>{
     const trigger=page.locator(rail+' [data-auto-action="'+action+'"]');
     try {
      await trigger.click({timeout:2500});
      const panel=page.locator(selected+'[open]');
      await panel.waitFor({timeout:1500});
      if(action==='apps'){
       await panel.locator('.drive-app-button').first().waitFor({timeout:2500});
       assert.equal(await panel.locator('.drive-app-row select:visible').count(),0);
       const search=panel.locator('#driveAppsSearch');
       assert.equal(await search.isVisible(),false);
       const count=await panel.locator('.drive-app-button').count();
       assert.equal(count,width>height?8:(width<360?3:4)*(height<660?3:4));
       const layout=await panel.locator('.drive-app-button').evaluateAll(buttons=>{
        const box=n=>n.getBoundingClientRect();
        const slots=buttons.map(box), first=buttons[0];
        return [new Set(slots.map(a=>Math.round(a.top))).size,getComputedStyle(first).backgroundColor,box(first.querySelector('.drive-app-symbol')).bottom,box(first.querySelector('.drive-app-label')).top];
       });
       if(width>height)assert.equal(layout[0],2,'Landscape drawer has two complete rows');
       assert.equal(layout[1],'rgba(0, 0, 0, 0)','No card surface around each app');
       assert.ok(layout[2]<=layout[3],'Label appears below icon');
       assert.equal(await panel.locator('.precision-fav-edit:visible').count(),0);
       const firstPage=await panel.locator('.drive-app-label').first().textContent();
       await panel.locator('.drive-page-step').last().click();
       assert.notEqual(await panel.locator('.drive-app-label').first().textContent(),firstPage);
       await panel.locator('.drive-page-step').first().click();
       assert.equal(await panel.locator('.drive-app-label').first().textContent(),firstPage);
       const grid=await panel.locator('.drive-apps-list').boundingBox();
       const y=grid.y+grid.height*.5;
       const from=language==='ar'?grid.x+grid.width*.22:grid.x+grid.width*.78;
       const to=language==='ar'?grid.x+grid.width*.78:grid.x+grid.width*.22;
       await page.mouse.move(from,y);await page.mouse.down();await page.mouse.move(to,y,{steps:8});await page.mouse.up();
       assert.notEqual(await panel.locator('.drive-app-label').first().textContent(),firstPage,'Horizontal swipe turns a page');
       assert.equal(await page.evaluate(()=>window.fixtureLaunched??null),null,'No accidental app launch after swipe');
       await panel.locator('.drive-page-step').first().click();
       const lean=await panel.evaluate(el=>el.querySelector('.drive-app-button').getBoundingClientRect().top-el.getBoundingClientRect().top);
       assert.ok(lean<=78,'Drawer grid starts '+lean+'px below its top');
       const searchAction=panel.locator('.drive-app-toolbar [aria-expanded]');
       await searchAction.click();
       await search.fill('Test Music');
       const app=panel.locator('.drive-app-button');
       assert.equal(await app.count(),1);
       await app.focus();await page.keyboard.press('Shift+F10');
       const options=page.locator('.drive-app-context[open]');
       await options.waitFor();
       await options.getByRole('button',{name:language==='ar'?'إضافة للمفضلة':'Add to favorites',exact:true}).click();
       await options.waitFor({state:'hidden'});
       assert.equal(await app.count(),1);
       await page.waitForTimeout(525);
       await app.click();
       assert.equal(await page.evaluate(()=>fixtureLaunched),'com.example.fixture0');
       const manage=panel.locator('.drive-app-toolbar [aria-pressed]');
       await manage.click();
       const filters=panel.locator('.drive-app-options');
       await filters.locator('[aria-expanded]').click();
       await panel.locator('.drive-app-query select').waitFor();
       await filters.locator('[aria-expanded]').click();
       assert.equal(await panel.locator('.drive-app-query select').isVisible(),false);
       await filters.locator('[aria-pressed]').click();
       assert.equal(await panel.locator('.drive-app-button').count(),1);
       await filters.locator('[aria-pressed]').click();
       await manage.click();
       assert.equal(await search.isVisible(),false);
       if(process.env.TABLOH_MENU_CAPTURES&&[390,1024].includes(width)){
        await page.screenshot({path:path.join(process.env.TABLOH_MENU_CAPTURES,'app-drawer-'+mode+'-'+width+'.png')});
       }
      }
      if(!dialog) assert.equal(await page.locator('main > details[open]').count(),1);
      await check(page,panel,dialog?'.precision-action-close':'.runtime-close',!dialog,prefix+' '+action);
      if(action==='apps')await palette(panel,'.runtime-close');
      const captures=process.env.TABLOH_MENU_CAPTURES;
      if(captures&&action==='settings'&&((mode==='drive'&&[390,1024].includes(width))||(mode==='autohome'&&width===1366))){
       await page.screenshot({path:path.join(captures,'cockpit-menu-'+mode+'-'+width+'.png')});
      }
      await page.keyboard.press('Escape');
      assert.equal(await page.locator(selected).evaluate(n=>n.open),false,prefix+' '+action+' did not close on Escape');
      const openerSelector=rail+' [data-auto-action="'+action+'"]';
      await page.waitForFunction(selector=>document.activeElement===document.querySelector(selector),openerSelector,{timeout:1250}).catch(async()=>{
       const active=await page.evaluate(()=>document.activeElement?.outerHTML.slice(0,300));
       assert.fail(prefix+' '+action+' Escape focus: '+active);
      });
      await trigger.click({timeout:2500});
      await panel.waitFor({timeout:1500});
      await panel.locator(dialog?'.precision-action-close':'.runtime-close').click({timeout:2500});
      assert.equal(await page.locator(selected).evaluate(n=>n.open),false,prefix+' '+action+' close button did not close');
      worked.push(action);
     }catch(error){
      failures.push(prefix+' '+action+': '+error.message); console.error(prefix+' '+action+': '+error.message);
      // Recover in the isolated test page so the rest of the matrix is still evaluated.
      await page.locator(selected).evaluate(node=>{if(node.tagName==='DIALOG')node.close();else node.open=false;}).catch(()=>{});
     }
    };
    if(mode==='drive'){
     await use('apps','#driveAppsPanel');
     await use('gps','#gpsPanel');
     await use('obd','#obdWifi');
     await use('settings','#driveLauncherPanel');
     for(const [action,selected] of [['design','#driveStudio'],['trips','#tripTrackingPanel']]) {
      const settings=page.locator(rail+' [data-auto-action="settings"]');
      const parent=page.locator('#driveLauncherPanel');
      const nested=parent.locator('[data-auto-action="'+action+'"]');
      try {
       await settings.click({timeout:2500});
       await nested.click({timeout:2500});
       const panel=page.locator(selected+'[open]');
       await panel.waitFor({timeout:2500});
       assert.equal(await parent.evaluate(n=>n.open),false);
       await check(page,panel,'.runtime-close',true,prefix+' '+action);
       await page.keyboard.press('Escape');
       assert.equal(await page.locator(selected).evaluate(n=>n.open),false);
       await page.waitForFunction(({rail,action})=>{
        const active=document.activeElement;
        return active===document.querySelector(rail+' [data-auto-action="settings"]') ||
          (document.querySelector('#driveLauncherPanel').open && active===document.querySelector('#driveLauncherPanel [data-auto-action="'+action+'"]'));
       },{rail,action},{timeout:1250}).catch(async()=>{
        assert.fail(prefix+' '+action+' nested Escape focus: '+await page.evaluate(()=>document.activeElement?.outerHTML.slice(0,300)));
       });
       if(await parent.evaluate(n=>n.open)) await parent.locator('.runtime-close').click();
       worked.push(action);
      }catch(error){
       failures.push(prefix+' '+action+': '+error.message); console.error(prefix+' '+action+': '+error.message);
       await page.locator(selected).evaluate(node=>{node.open=false;}).catch(()=>{});
       await parent.evaluate(node=>{node.open=false;});
      }
     }
     await use('launcher','#precisionHomeChoice',true);
     if(width>=640&&width>height){
      const opts=page.locator('.navigation-tools button[aria-label="'+(language==='ar'?'إعدادات الملاحة':'Navigation settings')+'"]');
      await opts.click({timeout:2500});
      const navPanel=page.locator('#navigationPanel[open]:not(.tabloh-map-expanded)');
      const navBox=await navPanel.boundingBox();
      assert.ok(navBox&&navBox.width<=341&&navBox.height<=height*.76+1,prefix+' map menu is not compact');
      await navPanel.locator('.runtime-close').click();
     }
    }else{
     await use('apps','#driveAppsPanel');
     await use('settings','#driveLauncherPanel');
    }
    try{
     const trigger=page.locator('.precision-media-source');
     await trigger.click({timeout:2500});
     const dialog=page.locator('.smart-media-dialog[open]');
     await dialog.waitFor({timeout:1500});
     const close=dialog.getByRole('button',{name:language==='ar'?'إغلاق':'Close',exact:true});
     await check(page,dialog,'.precision-action-close',false,prefix+' media dialog');
     await palette(dialog,'.precision-action-close');
     const bounds=await dialog.boundingBox();
     assert.ok(bounds.width<=341&&bounds.height<=Math.min(237,height*.72+1),prefix+' media menu covers too much');
     assert.equal(await dialog.locator('.smart-media-advanced').evaluate(n=>n.open),false);
     await dialog.locator('.smart-media-advanced summary').click();
     await dialog.locator('#smart-media-mode').waitFor();
     const overlap=await dialog.evaluate(node=>{
      const a=node.querySelector('.precision-action-close').getBoundingClientRect();
      const b=node.querySelector('select').getBoundingClientRect();
      return Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
     });
     assert.equal(overlap,false,prefix+' media Close covers the first source setting');
     await dialog.locator('.smart-media-advanced summary').click();
     if(process.env.TABLOH_MENU_CAPTURES&&mode==='drive'&&width===1024) await page.screenshot({path:path.join(process.env.TABLOH_MENU_CAPTURES,'cockpit-menu-media-'+width+'.png')});
     await close.scrollIntoViewIfNeeded();
     await close.click({timeout:2500});
     assert.equal(await page.locator('.smart-media-dialog').evaluate(n=>n.open),false);
     worked.push('media');
    }catch(error){failures.push(prefix+' media: '+error.message)}
    if(errors.length)failures.push(prefix+' JS errors: '+errors.join('; '));
    console.log(prefix+' ('+(dark?'dark':'light')+' preference): '+worked.join(', '));
   }catch(error){failures.push(prefix+' setup: '+error.message)}
   finally{await page.close()}
  }
  if(failures.length) throw new Error(failures.length+' failed checks:\n'+failures.join('\n'));
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error.message);process.exitCode=1});
