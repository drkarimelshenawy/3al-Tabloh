'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../dist-android'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 fs.readFile(file,(error,data)=>res.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  for(const use of [{mode:'drive',width:870,height:430},{mode:'autohome',width:390,height:844}]){
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--single-process','--disable-gpu','--disable-dev-shm-usage']});
   const page=await browser.newPage({viewport:{width:use.width,height:use.height},serviceWorkers:'block',userAgent:'Mozilla/5.0 3al-Tabloh'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
   await page.addInitScript(()=>{
    localStorage.setItem('3at-lang','en');
    localStorage.setItem('3al-tabloh:online-map-consent:v2','accepted');
    window.navCalls=[];
    const plugins={TablohNavigation:{
     addListener:async(name,fn)=>{window.navEvents??={};window.navEvents[name]=fn;return {remove(){if(window.navEvents[name]===fn)delete window.navEvents[name]}}},
     updateMap:async(data)=>{window.navCalls.push(data);return{}},
     routingProviders:async()=>({})
    }};
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:name=>!!plugins[name],registerPlugin:name=>plugins[name],Plugins:plugins};
   });
   page.on('framenavigated',frame=>{if(frame===page.mainFrame())page.navigationCount=(page.navigationCount||0)+1});
   await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+use.mode);
   const panel=page.locator('#navigationPanel');
   await page.locator('.auto-stage').waitFor();
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
   await page.waitForFunction(()=>document.querySelector('#navigationPanel .tabloh-map').classList.contains('leaflet-container'));
   assert.equal(await page.evaluate(()=>window.navCalls.length),0,'fresh recovery session does not open native map');
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
   const initialSettings=page.locator('#navSettingsDialog');
   await initialSettings.waitFor();
   await initialSettings.getByRole('button',{name:'MapLibre (vector rendering)',exact:true}).evaluate(b=>b.click());
   await initialSettings.evaluate(d=>d.close());

   await page.waitForFunction(()=>document.querySelector('#navigationPanel').classList.contains('tabloh-native-navigation'));
   await page.waitForFunction(()=>window.navCalls.some(x=>x.operation==='layout'));
   await panel.locator('.tabloh-map-perspective').selectOption('buildings');
   await page.evaluate(()=>window.navEvents.mapPick({lon:31.24,lat:30.05}));
   const destination=await page.locator('#navDestination').inputValue();
   assert.ok(destination);
   for(const theme of ['sirocco','obsidian','silver-light','titanium-metal','crystal','egyptian-gt']){
    const contrast=await page.evaluate(theme=>{
     document.body.dataset.p7Theme=theme;
     const row=document.querySelector('#navigationPanel .tabloh-plan-row'),value=row.querySelector('bdi');
     function level(color){
      const channels=color.match(/\d+(?:\.\d+)?/g).slice(0,3).map(n=>{
       const s=Number(n)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
      });
      return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
     }
     const a=level(getComputedStyle(value).color),b=level(getComputedStyle(row).backgroundColor);
     return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    },theme);
    assert.ok(contrast>=4.5,'route field text must be legible in '+theme+': '+contrast);
   }
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
   const settings=page.locator('#navSettingsDialog');
   await settings.waitFor();
   const leaf=settings.getByRole('button',{name:'Leaflet (raster tiles)',exact:true});
   const native=settings.getByRole('button',{name:'MapLibre (vector rendering)',exact:true});
   await native.waitFor({state:'attached'});
   assert.equal(await native.getAttribute('aria-pressed'),'true');
   const originalSettings=await settings.elementHandle();
   for(let i=1;i<=2;i++){
    await leaf.evaluate(b=>b.click());
    await page.waitForFunction(()=>document.querySelector('#navigationPanel .tabloh-map').classList.contains('leaflet-container'));
    assert.equal(await leaf.getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('.tabloh-map-perspective').count(),0);
    assert.equal(await page.evaluate(()=>window.navCalls.filter(x=>x.operation==='dispose').length),i);
    await native.evaluate(b=>b.click());
    await page.waitForFunction(()=>document.querySelector('#navigationPanel').classList.contains('tabloh-native-navigation'));
    assert.equal(await panel.locator('.tabloh-map-perspective').count(),1);
    assert.equal(await native.getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('.tabloh-map-perspective').inputValue(),'buildings');
    assert.equal(await page.locator('#navDestination').inputValue(),destination);
    assert.equal(await panel.locator('.tabloh-map.leaflet-container').count(),0);
   }
   assert.equal(await originalSettings.evaluate(d=>d.isConnected),true,'do not reload the cockpit when switching');
   assert.equal(page.navigationCount,1);
   await leaf.evaluate(b=>b.click());
   await page.reload();
   await page.locator('.auto-stage').waitFor();
   await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map')));
   await page.waitForFunction(()=>document.querySelector('#navigationPanel .tabloh-map').classList.contains('leaflet-container'));
   assert.deepEqual(errors,[]);
   await browser.close();
   browser=null;
   console.log('PASS default Leaflet, explicit MapLibre, repeated live switching, native disposal, persisted Leaflet in '+use.mode);
  }
 }finally{await browser?.close();server.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
