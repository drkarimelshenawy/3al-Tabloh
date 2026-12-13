'use strict';
const { chromium }=require('playwright');
const fs=require('node:fs'), http=require('node:http'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
async function run(){
 const server=http.createServer((req,res)=>{
  const name=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!name.startsWith(root+path.sep))return res.writeHead(404).end();
  fs.readFile(name,(err,body)=>res.writeHead(err?404:200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream'}).end(err?null:body));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  for(const [mode,width,height,language] of [['drive',390,844,'ar'],['drive',640,240,'ar'],['drive',1024,500,'en'],['autohome',390,844,'ar'],['autohome',1024,500,'en']]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
    localStorage.setItem('3al-tabloh:drive:design:v1',JSON.stringify({skin:'pearl',scene:'pilot'}));
    window.mediaLaunches=[];
    const player={
      listMediaApps:async()=>({apps:[{packageName:'com.spotify.music',label:'Spotify'},{packageName:'com.anghami',label:'Anghami'}]}),
      launchApp:async({packageName})=>{window.mediaLaunches.push(packageName)}
    };
    document.addEventListener('tabloh-cockpit-ready',()=>{window.TablohDriveNative={...window.TablohDriveNative,plugin:n=>n==='TablohDrive'?player:null}});
   },language);
   await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
   const url='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode;
   try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const panel=page.locator('#driveLauncherPanel');
    const settings=page.locator(mode==='drive'?'.auto-dock':' .precision-sidebar').locator('[data-auto-action="settings"]');
    await settings.waitFor();
    assert.equal(await page.locator('#driveStudio,.drive-studio-preset').count(),0);
    assert.equal(await page.locator('body').getAttribute('data-drive-skin'),'sovereign','retired theme cannot leak into either mode');
    await settings.click();
    await panel.locator('.settings-deck-shell').waitFor();
    const title=await panel.locator('.runtime-menu-header h2').textContent();
    assert.ok(title.includes(mode==='drive'?'Drive Mode':'AutoHome'),title);
    assert.equal(await panel.locator('#integration-lab-entry:visible').count(),0);
    assert.equal(await panel.locator('[data-drive-open]:visible').count(),0);
    const category=panel.locator('[data-settings-section=theme]');
    await category.click();
    const theme=panel.locator('#cockpit-settings-'+mode+'-theme');
    await theme.waitFor();
    assert.equal(await theme.locator('[data-cockpit-choice=theme]').count(),3);
    assert.equal(await theme.locator('[data-cockpit-choice=theme][aria-pressed=true]').count(),1);
    assert.equal(await panel.locator('[id$="-theme"].settings-deck-part').count(),1);
    const rect=await panel.boundingBox();assert.ok(rect && rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1,JSON.stringify(rect));
    const back=()=>page.evaluate(()=>window.TablohCockpitBack.handle());
    assert.ok(await back());assert.equal(await panel.evaluate(p=>p.open),true);
    assert.ok(await back());assert.equal(await panel.evaluate(p=>p.open),false);
    assert.equal(page.url(),url);
    if(mode==='drive'){
     assert.equal(await page.locator('.auto-dock :is([data-auto-action=navigation],[data-auto-action=gps])').count(),0);
     assert.equal(await page.locator('.auto-nav .navigation-tools button').count(),4);
     assert.equal(await page.locator('.auto-nav [data-nav-live-toggle]').getAttribute('aria-pressed'),'false');
     await page.locator('.drive-speed-source-shortcut').click();
     const speed=panel.locator('#cockpit-settings-drive-speed select');
     await speed.selectOption('gps');
     assert.equal(await page.evaluate(()=>localStorage.getItem('3al-tabloh:speed-source:v1')),'gps');
     await back();await back();
     const mapTools=page.locator('.auto-nav .navigation-tools');
     const mapPanel=page.locator('#navigationPanel');
     await mapTools.locator('[data-nav-settings]').click();
     const navSettings=page.locator('#navSettingsDialog');
     await navSettings.waitFor();
     assert.ok(await back());assert.equal(await navSettings.evaluate(n=>n.open),false);
     await mapTools.locator('[data-nav-expand-map]').click();
     await mapPanel.locator('.tabloh-map').waitFor();
     await mapPanel.locator('.tabloh-map-destination').click();
     await mapPanel.locator('#navDestination').fill('Damanhur');
     assert.ok(await back());assert.equal(await mapPanel.evaluate(n=>n.classList.contains('tabloh-map-expanded')),true);
     assert.ok(await back());assert.equal(await mapPanel.evaluate(n=>n.open),false);
     assert.equal(await mapPanel.locator('#navDestination').inputValue(),'Damanhur');
     const dock=page.locator('.auto-dock [data-auto-action=media]'), picker=page.locator('#drive-media-dock-menu');
     await dock.click();await picker.getByRole('button',{name:'Spotify'}).click();
     await page.waitForFunction(()=>window.mediaLaunches.length===1);
     await dock.click();await page.waitForFunction(()=>window.mediaLaunches.length===2);
     const p=await dock.boundingBox();
     await page.mouse.move(p.x+p.width/2,p.y+p.height/2);await page.mouse.down();await page.waitForTimeout(630);await page.mouse.up();
     await picker.waitFor();
     assert.equal(await picker.getByRole('button',{name:'Spotify'}).getAttribute('aria-pressed'),'true');
     assert.equal(await page.evaluate(()=>window.mediaLaunches.length),2);
     await picker.getByRole('button',{name:'Anghami'}).click();
     assert.equal(await page.evaluate(()=>window.mediaLaunches.length),2,'long press selection must not launch');
     await dock.click();await page.waitForFunction(()=>window.mediaLaunches.at(-1)==='com.anghami');
     await settings.click();
     await panel.locator('[data-settings-section=media]').click();
     await panel.locator('#cockpit-settings-drive-media .settings-deck-row').first().click();
     await picker.waitFor();
     assert.ok(await back());assert.equal(await picker.evaluate(p=>p.open),false);
     assert.equal(await panel.evaluate(p=>p.open),true,'Back closes media above settings');
    }else{
     await settings.click();await panel.locator('[data-settings-section=visual]').click();
     assert.equal(await panel.locator('.precision-pref-open:visible').count(),1,'AutoHome display control survives retired theme UI');
     assert.equal(await panel.locator('[data-settings-section=standby]').count(),1);
    }
    assert.deepEqual(errors,[],errors.join('\n'));
    console.log(mode,width,height,language,'passed');
   }finally{await page.close()}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
}
run().catch(e=>{console.error(e);process.exitCode=1});
