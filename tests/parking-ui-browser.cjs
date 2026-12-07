'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const content=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:568}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const bootstrap=`
    window.rows=JSON.parse(localStorage.getItem('test-parking')||'[]');window.enabled=false;window.captures=0;
    window.TablohParkingLog={save:async x=>{captures++;const row={...x,id:'parking'+captures,syncStatus:'pending'};rows.push(row);localStorage.setItem('test-parking',JSON.stringify(rows));return row},
     list:async()=>rows,status:async()=>({enabled,linked:true,pending:rows.length}),setEnabled:async value=>{enabled=value},sync:async()=>{for(const x of rows)x.syncStatus='synced';window.dispatchEvent(new CustomEvent('tabloh-parking-changed',{detail:{row:rows[0]}}));}};
    Object.defineProperty(navigator,'geolocation',{value:{
     watchPosition(cb){setTimeout(()=>cb({timestamp:Date.now(),coords:{latitude:30.06,longitude:31.22,accuracy:8,speed:0}}),30);return 7},clearWatch(){}
    }});
  `;
  await page.route('https://parking.test/**',route=>{
   const journal=new URL(route.request().url()).pathname.includes('/trips/');
   return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="ar" dir="rtl"><style>
    .portrait-trip-bar{position:relative;display:grid;grid-template-columns:1fr 1fr 44px;margin-top:50px}${content('assets/parking-ui.css')}</style>
    <body class="precision-ui" data-runtime="drive">
    ${journal?'<section id="parking"><p id="parkingSyncStatus"></p><button id="parkingSync"></button><button id="parkingRefresh"></button><div id="parkingEntries"></div></section>':'<div class="portrait-trip-bar has-parking"><button>العربية</button><button id="trip">بدء الرحلة</button></div>'}
    <script>${bootstrap}</script><script>${content('assets/parking-ui.js')}</script>${journal?'':`<script>TablohParkingUI.attachCapture(document.querySelector('.portrait-trip-bar'),()=>({vehicleId:'kia',vehicleLabel:'كيا'}),true)</script>`}</body></html>`});
  });
  await page.goto('https://parking.test/cockpit/');
  const capture=page.getByRole('button',{name:'حفظ الركنة',exact:true});
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:30}})));
  await capture.click();await page.getByText('سجّل الركنة بعد ما العربية تقف.').waitFor();
  assert.equal(await page.evaluate(()=>captures),0);
  assert.equal(await capture.getAttribute('data-parking-state'),'idle');
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:0}})));
  await capture.click();await page.getByText('تم حفظ الركنة على الجهاز. المزامنة لسه معلّقة.').waitFor();
  assert.equal(await page.locator('#trip').textContent(),'بدء الرحلة');
  assert.equal(await capture.getAttribute('data-parking-state'),'saved');
  await page.evaluate(()=>TablohParkingLog.sync());
  await page.getByText('تم حفظ الركنة ومزامنتها ✅').waitFor();
  await page.goto('https://parking.test/trips/index.html#parking');
  const item=page.locator('.parking-entry');await item.waitFor();
  assert.equal(await item.locator('strong').textContent(),'كيا');
  const link=new URL(await item.getByRole('link').getAttribute('href'));
  assert.equal(link.searchParams.get('destination'),'30.06,31.22');assert.equal(link.searchParams.get('travelmode'),'walking');
  await page.getByRole('button',{name:'تفعيل مزامنة الركنات',exact:true}).click();
  await page.getByRole('button',{name:'إيقاف مزامنة الركنات',exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS parking button, motion guard, local vs synced indication, journal and walking directions');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
