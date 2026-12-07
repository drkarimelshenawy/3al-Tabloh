'use strict';
/**
 * Android bundled-web smoke test under Chromium mobile emulation.
 * This checks UI/data behavior without claiming physical WebView or OBD QA.
 * Run after npm run build:android:web and npm install --no-save playwright...
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..','dist-android');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const errors=[];
function fail(msg){throw Error(msg)}
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent((req.url||'/').split('?')[0]);
  const target=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){
    res.writeHead(404);res.end('Not found');return;
  }
  res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(target).pipe(res);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 const result={};
 try{
  const base='http://127.0.0.1:'+server.address().port+'/';
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ar-EG'});
  // An APK bundles these files locally. Block external resources to exercise its
  // install-without-network promise without breaking localhost test delivery.
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
    return route.abort();
  });
  // Native-plugin mocks exercise the exact Android export contract without
  // claiming this Chromium run is a physical Android WebView/SAF test.
  await context.addInitScript(()=>{
    window.__googleCalls=[];
    window.__nativeWrites=[];
    window.__nativeShares=[];
    window.__gpsWatchCount=0;
    window.__gpsClearCount=0;
    window.__gpsCallback=null;
    window.Capacitor={Plugins:{
      TablohGoogle:{signIn:async opts=>{window.__googleCalls.push(opts);throw Error('Synthetic cancellation')}},
      App:{addListener:async()=>({remove:async()=>{}}),minimizeApp:async()=>{}},
      Filesystem:{
        readdir:async()=>({files:[]}),
        writeFile:async opts=>{window.__nativeWrites.push(opts);
          return {uri:'file:///mock-cache/'+opts.path}},
        stat:async()=>({size:1000}),
        deleteFile:async()=>{}
      },
      Share:{
        canShare:async()=>({value:true}),
        share:async opts=>{window.__nativeShares.push(opts);return {}}
      },
      Geolocation:{
        checkPermissions:async()=>({location:'granted'}),
        requestPermissions:async()=>({location:'granted'}),
        watchPosition:async(opts,callback)=>{window.__gpsWatchCount++;window.__gpsCallback=callback;return 'gps-test-watch';},
        clearWatch:async({id})=>{if(id==='gps-test-watch')window.__gpsClearCount++;}
      }
    }};
  });
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.stack||String(e)));
  const started=Date.now();
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:20000});
  await page.locator('#obNext').waitFor({timeout:15000});
  result.firstLaunchMs=Date.now()-started;
  assert.ok(result.firstLaunchMs<12000,'First launch exceeded 12 seconds');
  assert.equal(await page.evaluate(()=>window.TablohNativeApp),true);
  assert.equal(await page.locator('#obInstall').isVisible(),false,'Web install button must be hidden in Android');
  assert.equal(await page.evaluate(()=>navigator.serviceWorker?.controller||null),null);

  await page.locator('[data-slide="2"]').click();
  await page.locator('#obNext').click();
  await page.locator('#offlineAccess').waitFor({timeout:8000});
  const googleButton=page.locator('#googleAccess button');
  await googleButton.waitFor({state:'visible'});
  assert.equal((await googleButton.innerText()).trim(),'الدخول إلى حساب عَ التابلوه باستخدام Google');
  const disclosure=page.locator('.google-privacy-choice');
  await disclosure.waitFor({state:'visible'});
  assert.match(await disclosure.innerText(),/نستخدم اسمك وبريدك للتعرّف على حسابك وتقديم الدعم/);
  assert.match(await disclosure.innerText(),/ربط Drive اختياري وإذنه منفصل/);
  assert.equal(await disclosure.locator('a').getAttribute('href'),'privacy/');
  assert.equal(await disclosure.locator('input[type=checkbox]').count(),0,'Account sign-in must not request a separate checkbox');
  await googleButton.click();
  await page.waitForFunction(()=>window.__googleCalls.length===1&&!document.querySelector('#googleAccess button')?.disabled);
  const request=await page.evaluate(()=>window.__googleCalls[0]);
  assert.equal(request.confirm,true);
  assert.match(request.nonce,/^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(request).sort(),['confirm','nonce'],'Sign-in must not also request a Drive scope');
  assert.equal(await page.locator('#offlineAccess').isVisible(),true,'Cancelled sign-in must preserve local access');
  result.nativeGoogleCancellationMock=true;
  await page.locator('#offlineAccess').click();
  await page.locator('#f').waitFor({timeout:8000});
  // First-car form must show essentials first and keep research/photo optional.
  assert.equal(await page.locator('.vehicle-core-fields > label').count(),3);
  const reachReview=async()=>{
    await page.locator('#vehicleWizardNext').click();
    await page.locator('#f input[name=make]').fill('Toyota');
    await page.locator('#vehicleWizardNext').click();
    await page.locator('#f input[name=model]').fill('Corolla');
    await page.locator('#vehicleWizardNext').click();
    await page.locator('#f input[name=odometer]').fill('10000');
    await page.locator('#vehicleWizardNext').click();
  };
  assert.equal(await page.locator('.vehicle-more-details').evaluate(x=>x.open),false);
  assert.equal(await page.locator('.vehicle-research-details').evaluate(x=>x.open),false);
  assert.equal(await page.locator('.vehicle-photo-picker').isVisible(),false);
  assert.equal(await page.locator('.vehicle-catalog-action .car-catalog-launch').count(),1);
  assert.equal(await page.locator('.vehicle-research-picker .egypt-bridge-open').count(),1);
  result.compactFirstCarForm=true;
  await reachReview();
  // An explicit HTML path is critical for the embedded Android asset server.
  await page.locator('.vehicle-research-details > summary').click();
  await page.locator('.vehicle-research-link').click();
  await page.waitForURL(/egypt-market\/index\.html/,{timeout:10000});
  assert.ok((await page.locator('body').innerText()).length>70,'Egypt subpage is blank');
  assert.equal(await page.locator('script[src="../assets/native-platform.js"]').count(),1);
  await page.evaluate(()=>window.TablohPlatform.handleBack({canGoBack:true}));
  await page.locator('#f').waitFor({timeout:10000});
  assert.ok((await page.locator('#app').innerText()).length>50,'Return from directory is blank');
  await reachReview();
  await page.locator('.vehicle-research-details > summary').click();
  result.researchNavigationBack=true;
  // The Egypt 300-model research directory is now a real vehicle selector,
  // not merely a link to a separate page. No OEM interval is authorized.
  const egyptPicker=page.locator('.egypt-bridge-open');
  await egyptPicker.waitFor({timeout:12000});
  await page.waitForFunction(()=>!document.querySelector('.egypt-bridge-open')?.disabled,null,{timeout:12000});
  await egyptPicker.click();
  await page.locator('.egypt-bridge-overlay [data-search]').fill('Duster');
  await page.locator('.egypt-bridge-overlay [data-year]').selectOption('2026');
  await page.locator('.egypt-bridge-overlay .car-catalog-result').first().click();
  assert.equal(await page.locator('#f input[name=make]').inputValue(),'Renault');
  assert.equal(await page.locator('#f input[name=model]').inputValue(),'Duster');
  assert.equal(await page.locator('#f input[name=year]').inputValue(),'2026');
  assert.equal(await page.locator('#f [name=market]').inputValue(),'EG');
  assert.equal(await page.locator('#f input[name=egyptResearchId]').inputValue(),'eg-2026-renault-duster');
  result.selectedEgyptModel=true;
  await page.locator('#f .vehicle-create-submit').click();
  await page.locator('#vehicleHero').waitFor({timeout:12000});
  result.createdVehicle=true;
  // Navigate through standalone pages and Android hardware Back without
  // accepting an empty navy screen as a passing view.
  for(const [moduleId,selector] of [
    ['cockpit?garage=1','#cockpit'],['diagnostics','body'],['trips','body'],
    ['roadside','body'],['egypt-market','body']]){
    await page.evaluate(()=>{location.hash='#/tools'});
    await page.locator('.vehicle-tools-hub').waitFor({timeout:12000});
    if(moduleId==='cockpit?garage=1'){
      await page.locator('.tools-primary').click();
      const diagnostics=page.frameLocator('.embedded-module-frame');
      await diagnostics.locator('#obd-open-connection').click();
      await diagnostics.locator('#obd-connection-readings > summary').click();
      await diagnostics.getByRole('link',{name:/لوحة العدادات|Instrument panel/}).click();
    }else await page.locator('.vehicle-tools-hub a[href="#/module/'+moduleId+'"]').first().click();
    await page.waitForURL(u=>u.hash==='#/module/'+moduleId,{timeout:10000,waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#app .app-header').count(),1);
    assert.equal(await page.locator('#app nav button[data-nav]').count(),5);
    const frame=page.frameLocator('.embedded-module-frame');
    await frame.locator('html.embedded-module').waitFor({state:'attached'});
    assert.ok((await frame.locator(selector).innerText()).length>35);
    assert.equal(await frame.locator('.module-app-header').isVisible(),false);
    await page.locator('[data-nav="home"]').click();
    await page.locator('#vehicleHero').waitFor({timeout:12000});
  }
  result.moduleNavigationBack=true;
  // Keep the independent GPS opt-in regression on the standalone compatibility route.
  await page.goto(base+'cockpit/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('#gpsPanel > summary').click();
  await page.locator('#gpsStart').click();
  await page.waitForFunction(()=>typeof window.__gpsCallback==='function',null,{timeout:10000});
  await page.evaluate(()=>window.__gpsCallback({timestamp:Date.now(),coords:{speed:10,accuracy:6}}));
  assert.equal(await page.locator('.hero-tile .dial-inner b').innerText(),'36');
  await page.locator('#gpsStop').click();
  assert.equal(await page.locator('.hero-tile .dial-inner b').innerText(),'—');
  assert.equal(await page.evaluate(()=>window.__gpsClearCount),1);
  result.gpsOptInSpeedMock=true;
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#vehicleHero').waitFor({timeout:12000});
  const count=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const r=indexedDB.open('3alTablohDB',6);
    r.onerror=()=>reject(r.error);
    r.onsuccess=()=>{const db=r.result,tx=db.transaction('vehicles','readonly'),q=tx.objectStore('vehicles').count();q.onsuccess=()=>{db.close();resolve(q.result)};q.onerror=()=>reject(q.error)};
  }));
  assert.equal(await count(),1,'vehicle must be written exactly once');
  const storedEgyptVehicle=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('3alTablohDB',6);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('vehicles','readonly'),all=tx.objectStore('vehicles').getAll();
      all.onsuccess=()=>{db.close();resolve(all.result[0])};all.onerror=()=>reject(all.error);
    };
  }));
  assert.equal(storedEgyptVehicle.egyptResearchId,'eg-2026-renault-duster');
  assert.equal(storedEgyptVehicle.market,'EG');
  assert.equal(storedEgyptVehicle.model,'Duster');
  assert.equal(storedEgyptVehicle.year,2026);
  result.egyptResearchSelectionPersisted=true;
  // Previous test intentionally returned via a header link to #/maintenance.
  // Normalize to Home before testing Home persistence after a reload.
  await page.evaluate(()=>{location.hash='#/home'});
  await page.locator('#vehicleHero').waitFor({timeout:12000});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#vehicleHero').waitFor({timeout:12000});
  assert.equal(await count(),1,'vehicle must persist after native asset reload');
  result.persistedAfterReload=true;

  // Smart maintenance is optional per vehicle. Turning it on never certifies
  // a manufacturer schedule for the selected Egypt research car.
  await page.evaluate(()=>{location.hash='#/maintenance'});
  await page.locator('#smartToggle').waitFor({timeout:12000});
  assert.equal(await page.locator('#smartToggle').isChecked(),false);
  await page.locator('#smartInfo').click();
  assert.match(await page.locator('.smart-profile-summary').innerText(),/تقديري عام|General estimated/);
  assert.match(await page.locator('.smart-egypt-source').innerText(),/غير معتمد|unapproved/i);
  await page.locator('.sheet-close').click();
  await page.locator('#smartToggle').check();
  await page.waitForFunction(()=>document.querySelector('#smartToggle')?.checked===true&&!document.querySelector('#smartToggle')?.disabled,null,{timeout:12000});
  await page.locator('#smartToggle').uncheck();
  await page.waitForFunction(()=>document.querySelector('#smartToggle')?.checked===false&&!document.querySelector('#smartToggle')?.disabled,null,{timeout:12000});
  result.smartMaintenanceOnOffPerCar=true;

  // Regression: exporting from Android must invoke FileProvider/Share, never
  // assume browser blob:// download saved a user's records.
  await page.evaluate(()=>{location.hash='#/settings/backup'});
  await page.locator('#export').waitFor({timeout:12000});
  await page.locator('#export').click();
  await page.waitForFunction(()=>window.__nativeShares?.length>=1,null,{timeout:12000});
  let backed=await page.evaluate(()=>window.__nativeWrites[0].data);
  assert.equal(JSON.parse(backed).format,'3al-tabloh-backup');
  assert.equal(JSON.parse(backed).stores.vehicles.length,1);
  result.nativeBackupShare=true;

  page.once('dialog',dialog=>dialog.accept('safe-passphrase-test-123'));
  await page.locator('#exportEncrypted').click();
  await page.waitForFunction(()=>window.__nativeShares?.length>=2,null,{timeout:20000});
  backed=await page.evaluate(()=>window.__nativeWrites[1].data);
  assert.equal(JSON.parse(backed).format,'3al-tabloh-encrypted');
  result.nativeEncryptedBackupShare=true;

  for(const hash of ['#/cars','#/maintenance','#/settings','#/reports','#/home']){
    await page.evaluate(h=>{location.hash=h},hash);
    await page.waitForTimeout(250);
    const text=await page.locator('#app').innerText();
    assert.ok(text.length>10,hash+' rendered blank content');
    assert.ok(!/تعذر فتح الصفحة|Could not open page|تعذر تشغيل قاعدة البيانات/.test(text),hash+' rendered a route failure: '+text.slice(0,250));
  }
  const size=await page.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  result.responsive390=size;
  assert.ok(size.scrollWidth<=size.viewport+12,'390px layout overflows horizontally: '+JSON.stringify(size));
  assert.deepEqual(errors,[],'uncaught browser JS errors');

  // Cold first-launch check on narrower Android form factor, with fresh storage.
  const narrow=await browser.newContext({viewport:{width:320,height:720},isMobile:true,hasTouch:true,locale:'ar-EG'});
  await narrow.route('**/*',route=>['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
  const small=await narrow.newPage();
  small.on('pageerror',e=>errors.push(e.stack||String(e)));
  await small.goto(base,{waitUntil:'domcontentloaded'});
  await small.locator('#obNext').waitFor({timeout:15000});
  result.responsive320=await small.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  assert.ok(result.responsive320.scrollWidth<=result.responsive320.viewport+12,'320px onboarding overflows horizontally');
  assert.deepEqual(errors,[],'JS errors during startup / routes');
  await narrow.close();

  // Wide and landscape WebView smoke: an Android tablet / independent vehicle
  // head unit can use this layout, but this is NOT an Android Auto test.
  const wide=await browser.newContext({viewport:{width:800,height:480},
    isMobile:true,hasTouch:true,locale:'ar-EG'});
  await wide.route('**/*',route=>
    ['127.0.0.1','localhost'].includes(new URL(route.request().url()).hostname)
      ?route.continue():route.abort());
  const widePage=await wide.newPage();
  widePage.on('pageerror',e=>errors.push(e.stack||String(e)));
  await widePage.goto(base,{waitUntil:'domcontentloaded',timeout:20000});
  await widePage.locator('#obNext').waitFor({timeout:15000});
  result.responsive800x480=await widePage.evaluate(()=>
    ({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  assert.ok(result.responsive800x480.scrollWidth<=result.responsive800x480.viewport+12,
    'landscape layout overflows horizontally');
  assert.deepEqual(errors,[],'JS errors during landscape startup');
  await wide.close();

  await context.close();
  console.log('PASS Android bundled-web Chromium smoke',JSON.stringify(result));
 }catch(e){
  console.error('FAIL Android bundled-web Chromium smoke',e.stack||e);
  if(errors.length)console.error('Page errors:',errors);
  process.exitCode=1;
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
