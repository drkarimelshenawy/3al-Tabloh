'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes)}
 catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  for(const lang of ['en']){
   const page=await browser.newPage({viewport:lang==='ar'?{width:390,height:844}:{width:1024,height:620},serviceWorkers:'block'});
   page.setDefaultTimeout(6500);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await page.addInitScript(lang=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    window.catalogFixture={mapChecks:[],checks:[],downloads:0,searchReads:0};
    const map=(id,name,mapOnly,installed=false)=>({id,name,mapOnly,installed,roadsInstalled:false,installedBytes:installed?6000000:0,
     profiles:{balanced:{total:3000000,installed,mapInstalled:installed,received:installed?3000000:0,requiredBytes:6000000}}});
    const packages={
     'cairo-suez-balanced-v1':map('cairo-suez-balanced-v1','Cairo-Suez',false),
     'alex-map':map('alex-map','Alexandria',true)
    };
    const roads={id:'delta-roads',name:'Delta road group',bytes:3000000,installedBytes:8000000,received:0,installed:false};
    const search={id:'alex-search',name:'Alexandria places',bytes:2000000,installedBytes:4000000,received:2000000,installed:true};
    const plugin={
     info:async()=>({packages}),
     checkAvailability:async ({packageId})=>{window.catalogFixture.mapChecks.push(packageId);return {published:packageId==='alex-map'}},
     searchCatalog:async()=>{if(!window.catalogFixture.searchReads++)throw Error('not available');return {packages:[search],busy:false}},
     graphCatalog:async()=>({packages:[roads],busy:false}),
     checkDataAvailability:async data=>{window.catalogFixture.checks.push(data);return {state:window.catalogFixture.checks.length===1?'unknown':'available'}},
     download:async()=>{window.catalogFixture.downloads++},
     searchDownload:async()=>{window.catalogFixture.downloads++},
     graphDownload:async()=>{window.catalogFixture.downloads++},
    };
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:name=>name==='TablohOfflineTrip',Plugins:{TablohOfflineTrip:plugin}};
   },lang);
   try{
    await page.goto(origin+'/cockpit/index.html?mode=autohome');
    await page.locator('#navSettingsDialog').waitFor({state:'attached'});
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('tabloh-open-navigation-settings')));
    const settings=page.locator('#navSettingsDialog[open]');
    const area=settings.locator('.tabloh-settings-offline');
    await area.locator('summary').first().click();
    const map=area.locator('[data-offline-kind=map]'),graph=area.locator('[data-offline-kind=graph]'),search=area.locator('[data-offline-kind=search]');
    const mapChoice=map.getByRole('combobox',{name:'Choose map and road package'});
    await mapChoice.waitFor();
    assert.equal(await mapChoice.inputValue(),'');
    assert.equal(await map.getByRole('checkbox',{name:'Auto-download trip package over Wi-Fi only'}).isChecked(),false);
    assert.deepEqual(await page.evaluate(()=>window.catalogFixture.mapChecks),[]);
    await mapChoice.selectOption('cairo-suez-balanced-v1');
    assert.match(await mapChoice.locator('option:checked').textContent(),/optional map and roads/);
    await map.getByRole('button',{name:'Verify map availability'}).click();
    await map.getByText(/Currently unavailable to download/).waitFor();
    assert.equal(await map.getByRole('button',{name:'Download package'}).isVisible(),false);
    await mapChoice.selectOption('alex-map');
    await map.getByRole('button',{name:'Verify map availability'}).click();
    await map.getByRole('button',{name:'Download package'}).waitFor();
    await search.locator('summary').click();
    await search.getByText('Could not read the package list.').waitFor();
    await search.getByRole('button',{name:'Retry list'}).click();
    const placeChoice=search.getByRole('combobox');await placeChoice.selectOption('alex-search');
    await search.getByText('Installed on this device').waitFor();
    assert.match(await search.locator('.tabloh-offline-sizes').textContent(),/Download: 2 MB.*Stored on device: 4 MB/);
    assert.equal(await search.getByRole('button',{name:'Download search data'}).isVisible(),false);
    await graph.locator('summary').click();
    await graph.getByRole('combobox').selectOption('delta-roads');
    const verify=graph.getByRole('button',{name:'Verify availability'});
    assert.equal(await graph.getByRole('button',{name:'Download road group'}).isVisible(),false);
    await verify.click();await graph.getByText('Could not verify the files. Try again.').waitFor();
    await verify.click();await graph.getByRole('button',{name:'Download road group'}).waitFor();
    assert.match(await graph.locator('.tabloh-offline-sizes').textContent(),/Download: 3 MB.*After installation: 8 MB/);
    await page.context().setOffline(true);
    await graph.getByText('Connect to verify or download.').waitFor();
    assert.equal(await graph.getByRole('button',{name:'Download road group'}).isVisible(),false);
    assert.ok(await verify.isDisabled());
    assert.deepEqual(await page.evaluate(()=>window.catalogFixture),
      {mapChecks:['cairo-suez-balanced-v1','alex-map'],checks:[{kind:'graph',id:'delta-roads'},{kind:'graph',id:'delta-roads'}],downloads:0,searchReads:2});
    assert.deepEqual(errors,[]);
    console.log('PASS packaged split catalogue: optional Cairo-Suez, explicit verify, installed search, unknown and offline graph, separate sizes, zero downloads');
   }finally{await page.close();}
  }
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1});
