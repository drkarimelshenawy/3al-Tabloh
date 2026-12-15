'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://tabloh.test/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ar" dir="rtl"><style>body{margin:0}.auto-nav{grid-area:navigation}.auto-cluster{grid-area:cluster}.auto-media{grid-area:media}.auto-vehicle{grid-area:vehicle}.auto-stage{display:grid;height:700px}</style><style>${src('cockpit/drive-responsive.css')}</style>
  <body class="precision-ui" data-runtime="drive"><article id="cockpit"><section class="auto-stage"><div class="auto-nav"></div><div class="auto-cluster"></div><div class="auto-media"></div><div class="auto-vehicle"></div><button class="precision-trip">Manager</button></section><details id="tripTrackingPanel" class="runtime-menu"><summary>Trip</summary></details></article>
  <script>
  window.commands=[];window.fakeTrip={phase:'idle'};
  const cars=[{id:'a',make:'كيا',model:'سبورتاج'},{id:'b',make:'تويوتا',model:'كورولا'}];
  const geo={requestPermissions:async()=>({location:'granted'})};
  window.TablohDriveNative={plugin:()=>geo};
  window.Capacitor={isNativePlatform:()=>true,Plugins:{TablohTrip:{
   status:async()=>window.fakeTrip,
   control:async({command,vehicleId,vehicleLabel})=>{commands.push([command,vehicleId]);if(command==='start')window.fakeTrip={phase:'running',id:'demo-trip',vehicleId,vehicleLabel};else if(command==='pause')window.fakeTrip.phase='paused';else if(command==='resume')window.fakeTrip.phase='running';else if(command==='finish')window.fakeTrip={phase:'idle'}},
   history:async()=>({trips:[]})
  }}};
  window.TablohActiveVehicle={open:async()=>({close(){}}),list:async()=>({active:cars[0],vehicles:cars})};
  document.querySelector('.precision-trip').onclick=()=>document.querySelector('#tripTrackingPanel').open=true;
  </script><script>${src('assets/trip-session.js')}</script></body>`}));
  await page.goto('http://tabloh.test/drive');
  await page.locator('.portrait-vehicle-pick').click();
  await page.getByRole('button',{name:'تويوتا كورولا',exact:true}).click();
  assert.equal(await page.locator('.portrait-vehicle-pick').textContent(),'تويوتا كورولا');
  assert.deepEqual(await page.evaluate(()=>commands),[]);
  await page.locator('.portrait-trip-action').click();
  await page.getByRole('button',{name:'جاري التسجيل',exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>commands),[['start','b']]);
  assert.equal(await page.locator('.portrait-vehicle-pick').isDisabled(),true);
  await page.locator('.portrait-trip-action').click();
  assert.equal(await page.locator('#tripTrackingPanel').evaluate(d=>d.open),true);
  await page.locator('[data-trip-command=pause]').click();
  await page.locator('[data-trip-command=resume]').click();
  page.once('dialog',d=>d.accept());
  await page.locator('[data-trip-command=finish]').click();
  await page.locator('[data-trip-command=start]').waitFor({timeout:6000});
  assert.deepEqual(await page.evaluate(()=>commands.map(row=>row[0])),['start','pause','resume','finish']);
  await page.setViewportSize({width:640,height:240});
  assert.equal(await page.locator('.portrait-trip-bar').isVisible(),false);
  assert.deepEqual(errors,[]);
  await page.unrouteAll();
  const install=src('src/app/06-install-and-settings.part').split('function settingsInstall(opts={}){')[1].split('const DRIVER_STORE=')[0];
  const full=src('assets/app.js'),sheet=full.slice(full.indexOf('let sheetScrollY=0;'),full.indexOf('function maintenancePlanForm'));
  await page.setViewportSize({width:390,height:844});
  await page.route('http://tabloh.test/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ar" dir="rtl"><style>[hidden]{display:none!important}</style><body><main id="previous">الشاشة الحالية</main><button id="testUpdate">تحديث</button>
  <script>
  window.TablohNativeApp=true;
  let sheetReturnFocus=null;const T=a=>a,drawerIcon=()=>'',esc=String,APP_VERSION='1.0.9.2';
  window.actions=[];
  window.TablohAppCoreUpdate={check:async()=>({version:'1.0.9.3',sha256:'integrity'}),download:async(r,progress)=>{actions.push(['download',r.version]);progress(5,10)},install:async r=>{actions.push(['install',r.version]);return 'installer_opened'}};
  ${sheet}\nfunction settingsInstall(opts={}){${install}\n
  document.querySelector('#testUpdate').onclick=()=>openAppCoreUpdate();
  </script></body>`}));
  await page.goto('http://tabloh.test/#/home');
  await page.getByRole('button',{name:'تحديث',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'تنزيل التحديث'}).click();
  await page.getByRole('dialog').getByRole('button',{name:'تثبيت التحديث',exact:true}).click();
  await page.getByText('تم فتح مثبت أندرويد.',{exact:false}).waitFor();
  assert.deepEqual(await page.evaluate(()=>actions),[['download','1.0.9.3'],['install','1.0.9.3']]);
  assert.equal(new URL(page.url()).hash,'#/home');
  await page.getByRole('button',{name:'لاحقًا',exact:true}).click();
  assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.locator('#previous').isVisible(),true);
  assert.deepEqual(errors,[]);
  console.log('PASS portrait trip picker / record lock and download / install without leaving the current screen');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
