'use strict';
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp'};
(async()=>{
 const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/qa-seed'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Local OBD QA seed</title>');return}
  const file=path.resolve(root,'.'+url.pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
  try{const buf=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'}).end(buf)}
  catch{if(!res.headersSent)res.writeHead(404);res.end()}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 let browser;
 try{
  const base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  for(const [lang,theme,width,height] of [['ar','dark',1280,1040],['en','light',390,844]]){
   const page=await browser.newPage({acceptDownloads:true,viewport:{width,height}}),errors=[],outbound=[];
   page.on('pageerror',x=>errors.push(x.message));
   page.on('request',x=>{if(!x.url().startsWith(base))outbound.push(x.url())});
   await page.goto(base+'/qa-seed');
   await page.evaluate(async({lang,theme})=>{
    localStorage.setItem('3at-lang',lang);localStorage.setItem('3at-theme',theme);
    const cars=[{id:'qa-car',nickname:'QA vehicle',status:'active'},{id:'other-car',nickname:'Other QA vehicle',status:'inactive'}];
    const sample={id:'qa-report-0001',at:Date.UTC(2026,11,4),transport:'wifi',storedDtc:['P0300'],pendingDtc:null,permanentDtc:[],freezeFrame:{'05':{value:96,unit:'°C'}},readiness:{mil:true,dtcCount:1,monitors:[{name:'Misfire',supported:true,complete:true}]}};
    await new Promise((ok,no)=>{
     const q=indexedDB.open('3alTablohDB',1);
     q.onupgradeneeded=()=>{for(const name of ['vehicles','settings','maintenanceEntries'])q.result.createObjectStore(name,{keyPath:'id'})};
     q.onerror=()=>no(q.error);
     q.onsuccess=()=>{const db=q.result,tx=db.transaction(['vehicles','settings'],'readwrite'),ss=tx.objectStore('settings');
      for(const v of cars)tx.objectStore('vehicles').put(v);ss.put({id:'activeVehicleId',value:'qa-car'});
      ss.put({id:'obdInspection:qa-car',value:[sample]});
      ss.put({id:'obdCoverage:qa-car',value:[{transport:'wifi',observedAt:50,states:{mode01:'supported',storedCodes:'supported'},supportedPids:['05'],observedPids:['05']}]});
      ss.put({id:'obdInspection:other-car',value:[{...sample,id:'other-report',storedDtc:['P0700']}]});
      tx.oncomplete=()=>{db.close();ok()};tx.onabort=()=>no(tx.error);};
    });
   },{lang,theme});
   await page.goto(base+'/diagnostics/index.html');
   await page.locator('.obd-overview-fold:has(#smart-obd-report-hub) > summary').click();
   const report=page.locator('.smart-obd-history');
   await report.getByText(/P0300/).waitFor();
   assert.equal(await report.getByText(/P0700/).count(),0);
   if(process.env.TABLOH_OBD_SCREENSHOT_DIR){
    await page.screenshot({path:process.env.TABLOH_OBD_SCREENSHOT_DIR+'/smart-obd-'+lang+'.png',fullPage:lang==='en'});
   }
   const pdfWait=page.waitForEvent('download');
   await report.getByRole('button',{name:lang==='ar'?'حفظ PDF':'Save PDF',exact:true}).click();
   const pdf=await pdfWait;
   const bytes=await fs.readFile(await pdf.path());
   assert.equal(bytes.slice(0,8).toString(),'%PDF-1.4');assert.ok(bytes.length>18000);
   if(process.env.TABLOH_OBD_SCREENSHOT_DIR)await pdf.saveAs(process.env.TABLOH_OBD_SCREENSHOT_DIR+'/smart-obd-report-'+lang+'.pdf');
   const date=report.getByLabel(lang==='ar'?'موعد متابعة الفحص':'Inspection follow-up date');
   await date.fill('2026-12-07');
   const add=report.getByRole('button',{name:lang==='ar'?'أضف متابعة للصيانة':'Add maintenance follow-up'});
   for(let i=0;i<2;i++){page.once('dialog',d=>d.accept());await add.click();await report.locator('.smart-obd-report-status').waitFor();}
   const saved=await page.evaluate(async()=>{
    const db=await TablohActiveVehicle.open();return await new Promise((ok,no)=>{const tx=db.transaction('maintenanceEntries'),q=tx.objectStore('maintenanceEntries').getAll();tx.oncomplete=()=>{db.close();ok(q.result)};tx.onabort=()=>no(tx.error)});
   });
   assert.equal(saved.length,1);assert.equal(saved[0].sourceRef,'qa-report-0001');assert.equal(saved[0].status,'planned');
   assert.equal(saved[0].nextDueDate,'2026-12-07');
   const backupName=lang==='ar'?'نسخ احتياطي محلي مشفّر':'Encrypted local backup';
   await report.getByText(backupName,{exact:true}).click();
   const password=report.getByRole('textbox',{name:lang==='ar'?'عبارة مرور النسخة':'Backup passphrase'}).or(report.locator('input[type=password]'));
   await password.fill('only QA example password');
   const dlWait=page.waitForEvent('download');
   await report.getByRole('button',{name:lang==='ar'?'حفظ نسخة مشفّرة':'Save encrypted backup',exact:true}).click();
   const backup=await dlWait;const encrypted=await fs.readFile(await backup.path());assert.doesNotMatch(encrypted.toString(),/P0300|qa-car/);
   await report.locator('input[type=file]').setInputFiles({name:'qa.altobd',mimeType:'application/json',buffer:encrypted});
   await password.fill('only QA example password');
   await report.getByRole('button',{name:lang==='ar'?'فتح ومعاينة النسخة':'Open and review backup',exact:true}).click();
   const restore=report.getByRole('button',{name:lang==='ar'?'دمج النسخة بعد المراجعة':'Merge reviewed backup',exact:true});
   await restore.waitFor();
   page.once('dialog',d=>d.accept());await restore.click();
   await report.getByText(lang==='ar'?'تم دمج سجل الفحوصات المحلي.':'Local inspection reports merged.',{exact:true}).waitFor();
   assert.equal(await page.evaluate(async()=> (await TablohObdProfiles.listInspections('qa-car')).length),1);
   assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);await page.close();
  }
  console.log('PASS Smart OBD actual IDB isolation, bilingual local PDF, safe maintenance planning, and encrypted backup/review/merge');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
