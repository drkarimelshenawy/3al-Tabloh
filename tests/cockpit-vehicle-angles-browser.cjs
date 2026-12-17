'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(7000);
 const errors=[],images=[];page.on('pageerror',e=>errors.push(e.message));
 const scripts=['design-studio/core.js','design-studio/library.js','design-studio/production-art.js','design-studio/render.js','design-studio/appearance-integration.js','assets/appearance-runtime.js','cockpit/appearance-shelves.js','cockpit/live-design.js'];
 await page.route('https://vehicle.test/**',r=>{
  const u=new URL(r.request().url()),key=u.pathname.slice(1);
  if(key==='cockpit/index.html'){
   const mode=u.searchParams.get('mode');
   return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang=en><meta name=viewport content="width=device-width,initial-scale=1"><body data-runtime="${mode}">
   <main id=cockpit><article class=auto-vehicle><img id=garage-photo alt="Existing Garage vehicle" src="/garage-stub.png"></article></main><details id=panel open><div id=rail></div><div id=visual></div><div id=theme></div><div id=old></div></details>
   ${scripts.map(f=>'<script src="/'+f+'"></script>').join('')}
   <script>
   const mode=${JSON.stringify(mode)}, by=id=>document.getElementById(id);
   const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
   window.TablohCockpitLayout={canEdit:()=>true};window.TablohProHomeAppearance={canEdit:()=>true};
   TablohLiveDesign.install({mode,panel:by('panel'),rail:by('rail'),shell:by('panel'),sections:new Map([['visual',{body:by('visual')}],['theme',{body:by('theme'),item:by('old')}]]),select(){},index:[],t:(a,b)=>b,icon:()=>el('span'),el});
   const draw=()=>TablohAppearanceRuntime.paint(by('cockpit'),mode);
   document.addEventListener('tabloh-p7-appearance-changed',draw);draw();
   </script></body></html>`});
  }
  if(key==='garage-stub.png')return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')});
  if(key.endsWith('.webp')){images.push(key);if(!fs.existsSync(key))return r.fulfill({status:404});return r.fulfill({contentType:'image/webp',body:fs.readFileSync(key)})}
  if(scripts.includes(key))return r.fulfill({contentType:'application/javascript',body:fs.readFileSync(key)});
  return r.fulfill({status:404});
 });
 for(const mode of ['autohome','drive']){
  await page.goto('https://vehicle.test/cockpit/index.html?mode='+mode);
  const open=page.getByRole('button',{name:'Customize selected theme',exact:true});
  await page.locator('[data-appearance-entry=theme]').click();
  const studio=page.locator('dialog[open]').first();
  await studio.locator('[data-experimental-theme][data-value=sirocco]').click();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=sedan-three-quarter]').waitFor({state:'attached'});
  await studio.getByRole('button',{name:'Save and apply',exact:true}).click();
  await studio.waitFor({state:'hidden'});
  await page.reload();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=sedan-three-quarter]').waitFor({state:'attached'});
  assert.equal(await page.evaluate(m=>TablohAppearanceRuntime.current(m).appearance.theme,mode),'sirocco');
  await open.click();
  await studio.locator('button[data-field=vehicle]').click();
  await studio.locator('select.live-category').selectOption('vehicle');
  await studio.locator('[data-value=sedan]').click();
  await studio.locator('select.live-category').selectOption('view');
  await studio.locator('[data-value=three-quarter]').click();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=sedan-three-quarter]').waitFor({state:'attached'});
  assert.ok(images.includes('design-studio/production-assets/vehicles/sedan-three-quarter.webp'));
  assert.ok(images.includes('design-studio/production-assets/paint/sedan-three-quarter.webp'));
  await studio.locator('[data-value=side]').click();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=sedan-side]').waitFor({state:'attached'});
  await studio.locator('select.live-category').selectOption('vehicle');
  await studio.locator('[data-value=suv]').click();
  await studio.locator('select.live-category').selectOption('view');
  await studio.locator('[data-value=three-quarter]').click();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=suv-three-quarter]').waitFor({state:'attached'});
  await studio.getByRole('button',{name:'Save and apply',exact:true}).click();
  await studio.waitFor({state:'hidden'});
  await page.reload();
  await page.locator('.appearance-vehicle-art[data-v3-vehicle=suv-three-quarter]').waitFor({state:'attached'});
  assert.equal(await page.locator('#garage-photo').getAttribute('src'),'/garage-stub.png');
  assert.equal(await page.evaluate(m=>TablohAppearanceRuntime.current(m).appearance.view,mode),'three-quarter');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS both cockpit surfaces: real side and three-quarter vehicle/paint assets, save/reload and untouched Garage image');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
