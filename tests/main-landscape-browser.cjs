'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(process.env.LAYOUT_ROOT || path.join(__dirname, '..'));
const captures = process.env.LAYOUT_CAPTURES;
const baseline = process.env.LAYOUT_BASELINE === '1';
const sizes = [[640,240], [844,390], [1024,350], [1024,768], [1366,768], [320,568], [390,844]];
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
  '.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg'};
const version = require(path.join(root, 'package.json')).version;

function seedGarage(version) {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open('3alTablohDB');
    q.onerror = () => reject(q.error);
    q.onsuccess = () => {
      const db = q.result;
      const tx = db.transaction(['settings','vehicles','maintenanceEntries'], 'readwrite');
      const base = {year:2024, currentOdometer:52400, vehicleKind:'car', preferredFuel:'بنزين 92',
        garajShape:'sedan', garajColor:'gray', createdAt:'2026-12-01', updatedAt:'2026-12-01'};
      tx.objectStore('vehicles').put({...base,id:'a',status:'active',make:'Toyota',model:'Corolla'});
      tx.objectStore('vehicles').put({...base,id:'b',status:'inactive',make:'Mercedes-Benz',model:'GLC Coupé 4MATIC AMG Line Premium Plus'});
      for (const [id,value] of [['activeVehicleId','a'],['uiIntroVersion',version],['localProfile',{name:'Local QA',mode:'local'}]]) {
        tx.objectStore('settings').put({id,value});
      }
      tx.objectStore('maintenanceEntries').put({id:'qa-service',vehicleId:'a',type:'فلتر الزيت',maintenanceKind:'periodic',status:'planned',dueMode:'km',nextDueOdometer:55000,total:0,recordedAt:'2026-12-01T10:00:00Z'});
      tx.oncomplete = () => {db.close();resolve()};
      tx.onerror = () => reject(tx.error);
    };
  });
}

async function capture(page, name) {
  if (!captures) return;
  console.log('Capturing',name);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).filter(image => image.complete || image.loading !== 'lazy').map(image => image.decode().catch(() => {})));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.screenshot({path:path.join(captures,name+'.png'),animations:'disabled'});
}

async function run() {
  if (captures) await fs.mkdir(captures,{recursive:true});
  const server = http.createServer(async (req,res) => {
    const file = path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if (!file.startsWith(root+path.sep)) return res.writeHead(404).end();
    try {const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(data)}
    catch {res.writeHead(404).end()}
  });
  await new Promise(r => server.listen(0,'127.0.0.1',r));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM, args:['--no-sandbox']});
  try {
    for (const [lang,theme] of [['ar','light'],['en','dark'],['ar','dark'],['en','light']]) {
      const page = await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}});
      page.setDefaultTimeout(6000);
      const errors=[];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      await page.addInitScript(({lang,theme}) => {
        localStorage.setItem('3at-lang',lang); localStorage.setItem('3at-theme',theme);
      }, {lang,theme});
      await page.goto(origin+'/index.html#/home');
      await page.locator('.onboarding-v05').waitFor();
      await page.evaluate(seedGarage,version);
      await page.reload();
      await page.locator('#vehicleHero').waitFor();
      assert.equal(await page.locator('html').getAttribute('dir'),lang==='ar'?'rtl':'ltr');
      assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('dark')),theme==='dark');
      await page.locator('#tabloh-startup').waitFor({state:'hidden'});
      for (const [width,height] of sizes) {
        const tag = width+'x'+height+'-'+lang+'-'+theme;
        await page.setViewportSize({width,height});
        const selected = (lang==='ar' && theme==='light') || (lang==='en' && theme==='dark');
        if (selected) await capture(page,'home-'+tag);
        if (selected && captures && [640,844,390,1024].includes(width) && height!==350) {
          await openDrawer(page);
          await capture(page,'drawer-'+tag);
          await page.locator('.close-drawer').click();
          await tab(page,'maintenance','.workshop-heading');
          await capture(page,'workshop-'+tag);
          await page.locator('#addMaint').click();
          await page.locator('#maintUnifiedForm').waitFor();
          await capture(page,'form-'+tag);
          await page.locator('.sheet-close').click();
          if (width===844 || width===640) {
            await tab(page,'cars','.tabloh-garage-room');
            await capture(page,'garage-'+tag);
            await tab(page,'settings','.settings-home');
            await capture(page,'settings-'+tag);
            await tab(page,'activity','[data-tab=reports]');
            await page.locator('[data-tab=reports]').click();
            await page.locator('.report-mobile').waitFor();
            await capture(page,'reports-'+tag);
            await drawerLink(page,'fuel');
            await page.locator('#fuelSheet').waitFor();
            await capture(page,'fuel-'+tag);
            await drawerLink(page,'tools');
            await page.locator('.tools-primary').waitFor();
            await capture(page,'tools-'+tag);
            await page.locator('.tools-primary').click();
            await page.frameLocator('.embedded-module-frame').locator('#obd-open-connection').waitFor();
            await capture(page,'obd-'+tag);
          }
          await tab(page,'home','#vehicleHero');
        }
      }
      if (!baseline) {
        for (const [width,height] of sizes.filter(([w,h]) => w>h)) {
          await page.setViewportSize({width,height});
          console.log('Checking',width,height,lang,theme);
          await exercise(page,width,height);
        }
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  } finally {await browser.close();server.close()}
}

async function tab(page, name, target) {
  await page.locator('nav [data-nav="'+name+'"]').click();
  await page.locator(target).first().waitFor();
}

async function openDrawer(page) {
  await page.locator('.app-header .global-menu').click();
  await page.locator('.navigation-drawer.open').waitFor();
}

async function drawerLink(page, name) {
  await openDrawer(page);
  await page.locator('.navigation-drawer.open [data-short="'+name+'"]').click();
}

async function fits(locator, description) {
  const dims = await locator.evaluate(el => [el.clientWidth, el.scrollWidth]);
  assert.ok(dims[0]>0 && dims[1]<=dims[0]+1,description+' '+dims);
}

async function reach(locator) {
  await locator.scrollIntoViewIfNeeded();
  await locator.click({trial:true});
}

async function openExpense(page) {
  await page.locator('#homeFab').click();
  await page.locator('[data-fab=expense]').click();
  await page.locator('#expenseSheet').waitFor();
}

function expenseCount() {
  return new Promise((resolve,reject) => {
    const q=indexedDB.open('3alTablohDB');
    q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
      const db=q.result;
      const req=db.transaction('expenseEntries').objectStore('expenseEntries').count();
      req.onsuccess=()=>{db.close();resolve(req.result)};
      req.onerror=()=>reject(req.error);
    };
  });
}

async function exercise(page,width,height) {
  const main=page.locator('.app-scroll');
  const home=page.locator('#vehicleHero');
  await fits(main,'home');
  await page.locator('#nextCar').click();
  await home.locator('h1').getByText(/Premium Plus/).waitFor();
  const overlap=await home.evaluate(el=>{
    const selectors=['.hero-photo','.dashboard-hero-id','.studio-vehicle-stats','#prevCar','#nextCar','#homeFab'];
    const viewport=el.closest('.app-scroll').getBoundingClientRect();
    const rects=selectors.map(s=>{
      const r=document.querySelector(s).getBoundingClientRect();
      return s==='#homeFab' ? r : {left:r.left,right:r.right,top:Math.max(r.top,viewport.top),bottom:Math.min(r.bottom,viewport.bottom)};
    }).filter(r=>r.bottom>r.top);
    return rects.some((r,i)=>rects.slice(i+1).some(b=>r.left<b.right && r.right>b.left && r.top<b.bottom && r.bottom>b.top));
  });
  assert.equal(overlap,false,'long vehicle name, image, arrows, stats and quick add');
  await page.locator('#prevCar').click();
  await home.locator('h1').getByText(/Corolla/).waitFor();
  await openDrawer(page);
  const drawer=page.locator('.navigation-drawer.open');
  await fits(drawer,'drawer');
  await reach(drawer.locator('.theme-drawer'));
  await drawer.locator('.close-drawer').click();

  const count=await page.evaluate(expenseCount);
  let insets;
  if (width===640) {
    insets=await page.addStyleTag({content:':root { --safe-area-inset-left: 26px; --safe-area-inset-right: 12px; --safe-area-inset-top: 6px; --safe-area-inset-bottom: 9px; }'});
    const header=await page.locator('.app-header').boundingBox();
    const nav=await page.locator('.app-frame > nav').boundingBox();
    assert.ok(header.x>=26 && header.x+header.width<=width-12 && header.y>=6);
    assert.ok(nav.y+nav.height<=height-9);
  }
  await openExpense(page);
  const form=page.locator('#expenseSheet');
  if (insets) {
    const box=await page.locator('.bottom-sheet').boundingBox();
    assert.ok(box.x>=26 && box.x+box.width<=width-12);
    await insets.evaluate(style=>style.remove());
  }
  await form.locator('[name=amount]').fill('42');
  await page.locator('.sheet-close').click();
  await form.waitFor({state:'detached'});
  assert.equal(await page.evaluate(expenseCount),count);
  await openExpense(page);
  const notes=form.locator('[name=notes]');
  const draft='اختبار نص طويل / Long expense description '.repeat(8);
  await form.locator('[name=amount]').fill('42');
  await notes.fill(draft);
  const original=await notes.elementHandle();
  await page.setViewportSize({width:390,height:844});
  await page.setViewportSize({width,height});
  assert.equal(await notes.inputValue(),draft);
  assert.ok(await original.evaluate(el=>el.isConnected),'rotation retained the open input');
  await notes.focus();
  await page.setViewportSize({width,height:Math.min(215,height-50)});
  await reach(form.locator('button.primary'));
  await fits(form,'expense form with reduced viewport');
  await form.locator('button.primary').click();
  await form.waitFor({state:'detached'});
  assert.equal(await page.evaluate(expenseCount),count+1);
  await page.setViewportSize({width,height});

  await tab(page,'cars','.tabloh-garage-room');
  await fits(main,'garage');
  await tab(page,'maintenance','#workshopVehicle');
  await fits(main,'workshop');
  await page.locator('#addMaint').click();
  const service=page.locator('#maintUnifiedForm');
  await service.locator('#maintCatalogSearch').fill('فلتر');
  await fits(service,'maintenance form');
  await service.locator('.maint-record-body').evaluate(el=>{el.scrollTop=el.scrollHeight});
  await page.locator('.sheet-close').click();

  await tab(page,'activity','[data-tab=log]');
  await page.locator('[data-tab=log]').click();
  await page.locator('#historyType').selectOption({value:'مصروف'});
  await fits(main,'history');
  await page.locator('[data-tab=reports]').click();
  await page.locator('#activityBody .report-card').first().waitFor();
  await fits(main,'reports');
  await tab(page,'settings','.settings-home');
  await fits(main,'settings');
  await reach(page.locator('.settings-home [data-settings]').last());

  await drawerLink(page,'fuel');
  await page.locator('#fuelSheet').waitFor();
  await fits(main,'fuel');
  await reach(page.locator('.rf-save'));
  await page.locator('#rfCancel').click();
  await page.locator('#fuelSheet').waitFor({state:'detached'});
  await drawerLink(page,'tools');
  await fits(page.locator('.vehicle-tools-hub'),'tools');
  await page.locator('.tools-primary').click();
  const embedded=page.frameLocator('.embedded-module-frame');
  await embedded.locator('html.main-landscape').waitFor();
  // A nearly square portrait window has a landscape iframe after subtracting the app bars.
  await page.setViewportSize({width:720,height:740});
  await embedded.locator('html:not(.main-landscape)').waitFor();
  await page.setViewportSize({width,height});
  await embedded.locator('html.main-landscape').waitFor();
  await embedded.locator('#obd-open-connection').click();
  await embedded.locator('#obd-back-overview').click();
  await fits(embedded.locator('html'),'embedded OBD');
  await drawerLink(page,'trips');
  await embedded.locator('html.main-landscape #filter').waitFor();
  await embedded.locator('#filter').selectOption('personal');
  await fits(embedded.locator('html'),'embedded trips');
  await tab(page,'home','#vehicleHero');
  await fits(page.locator('html'),'document');
}

run().catch(error => {console.error(error);process.exitCode=1});
