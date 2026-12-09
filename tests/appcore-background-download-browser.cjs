'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');

(async()=>{
 const chromiumPath=process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch({headless:true,...(chromiumPath?{executablePath:chromiumPath}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const sheet=fs.readFileSync(path.join(__dirname,'../src/app/06-install-and-settings.part'),'utf8').split('let appCoreUpdateTask=null;')[1].split('const DRIVER_STORE=')[0];
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><body><main><button id="appFeature">قسم الصيانة</button><button id="open">التحديث</button></main><section id="overlays"></section><script>
   window.TablohNativeApp=true;const T=a=>a,APP_VERSION='1.0.9.8',drawerIcon=()=>'',esc=String;
   let downloads=0,installs=0,features=0,progress,finish;
   const release={code:1000909,version:'1.0.9.9',sha256:'a'.repeat(64),size:86*1048576,revision:2};
   window.TablohAppCoreUpdate={check:async()=>release,download:async (_,fn)=>{downloads++;progress=fn;await new Promise(r=>finish=r)},install:async()=>{installs++;return 'installer_opened'}};
   function bottomSheet(title,html){document.querySelector('#overlays').innerHTML='<div class="sheet-shade" role="dialog"><button id="close">إغلاق</button>'+html+'</div>';document.querySelector('#close').onclick=closeSheet}
   function closeSheet(){document.querySelector('#overlays').replaceChildren()}
   let appCoreUpdateTask=null;${sheet}
   document.querySelector('#open').onclick=()=>openAppCoreUpdate();document.querySelector('#appFeature').onclick=()=>features++;
   </script></body></html>`);
  await page.getByRole('button',{name:'التحديث',exact:true}).click();
  await page.getByRole('button',{name:'تنزيل التحديث'}).click();
  await page.evaluate(()=>progress(65*1048576,86*1048576));
  assert.match(await page.locator('#updateBytes').textContent(),/٦٥ ميبي من ٨٦ ميبي/);
  await page.getByRole('button',{name:'كمّل في الخلفية'}).click();
  await page.getByRole('button',{name:'قسم الصيانة'}).click();
  await page.getByRole('button',{name:'التحديث',exact:true}).click();
  await page.locator('#settingsUpdate[data-state=downloading]').waitFor();
  assert.equal(await page.locator('#updatePercent').textContent(),'75%');
  await page.evaluate(()=>progress(86*1048576,86*1048576));
  await page.locator('#settingsUpdate[data-state=verifying]').waitFor();
  assert.equal(await page.getByRole('button',{name:'تثبيت التحديث',exact:true}).count(),0);
  await page.getByRole('button',{name:'إغلاق',exact:true}).click();
  await page.evaluate(()=>finish());
  await page.getByRole('button',{name:'التحديث',exact:true}).click();
  await page.getByRole('button',{name:'تثبيت التحديث',exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>({downloads,installs,features})),{downloads:1,installs:0,features:1});
  await page.getByRole('button',{name:'تثبيت التحديث',exact:true}).click();
  await page.getByText('تم فتح مثبت أندرويد.',{exact:false}).waitFor();
  assert.deepEqual(await page.evaluate(()=>({downloads,installs,features})),{downloads:1,installs:1,features:1});
  assert.deepEqual(errors,[]);console.log('PASS native Java bridge contract simulated: app remains usable, transfer reattaches, explicit install only');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
