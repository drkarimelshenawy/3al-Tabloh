'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const file=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:240}});
  await page.route('https://cards.test/**',r=>{
   const mode=new URL(r.request().url()).searchParams.get('mode')||'autohome';
   return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="en"><style>
   body{margin:0} .auto-stage{display:grid;height:150px;grid-template:1fr 1fr/repeat(2,minmax(0,1fr));gap:4px}
   article{min-height:0;min-width:0;border:1px solid}.precision-action-dialog{max-height:90vh;overflow:auto}
   ${file('autohome-card-layout.css')}</style><body class="precision-ui" data-runtime="${mode}">
   <section class="auto-stage">
    <article class="precision-home-clock"><span class="clock">12:00</span></article>
    <article class="auto-nav"><button class="nav-compass">Map</button></article>
    <article class="auto-media"><span class="precision-media-metadata">Track</span><button id="player">Play</button></article>
    <article class="auto-vehicle"><strong>Car</strong></article>
   </section><div id="driveLauncherPanel"></div>
   <script>${file('autohome-card-layout.js')}</script><script>
    window.cleaned=0;for(const kind of ['maintenance','prayer','weather','parking'])TablohAutoHomeCards[kind]=el=>{const s=document.createElement('h2');s.textContent=kind;el.append(s);return ()=>{cleaned++}};
    document.dispatchEvent(new Event('tabloh-cockpit-ready'));
   </script></body></html>`});
  });
  await page.goto('https://cards.test/');
  const editor=page.locator('.autohome-card-editor'),left=page.locator('.precision-home-clock');
  async function area(){return await left.boundingBox()}
  const small=await area();
  await page.getByRole('button',{name:'Customize cards'}).click();
  await editor.getByRole('radio',{name:'Prayer times'}).check();
  await editor.getByRole('button',{name:'Save',exact:true}).click();
  assert.deepEqual(await area(),small);
  await left.getByRole('heading',{name:'prayer'}).waitFor();
  assert.equal(await left.locator('.clock').evaluate(x=>x.inert),true);
  await page.setViewportSize({width:390,height:844});
  assert.ok(Math.abs((await left.locator('.autohome-card-replacement').boundingBox()).width-(await area()).width)<=3);
  await page.reload();
  await left.getByRole('heading',{name:'prayer'}).waitFor();
  const hb=await left.getByRole('heading',{name:'prayer'}).boundingBox();
  await page.mouse.move(hb.x+8,hb.y+8);await page.mouse.down();await editor.waitFor();await page.mouse.up();
  await editor.getByRole('radio',{name:'Today’s weather'}).check();
  await editor.getByRole('button',{name:'Save',exact:true}).click();
  await left.getByRole('heading',{name:'weather'}).waitFor();
  assert.equal(await page.evaluate(()=>window.cleaned),1);
  await page.getByRole('button',{name:'Customize cards'}).click();
  await editor.getByRole('button',{name:'Restore defaults'}).click();
  await editor.getByRole('button',{name:'Save',exact:true}).click();
  await left.getByText('12:00',{exact:true}).waitFor();
  assert.equal(await left.locator('.clock').evaluate(x=>x.inert),false);
  await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:32}})));
  assert.equal(await page.getByRole('button',{name:'Customize cards'}).isDisabled(),true);
  await page.goto('https://cards.test/?mode=drive');
  assert.equal(await page.locator('.autohome-card-editor').count(),0);
  console.log('PASS fixed slot geometry, responsive resize, saved choice, long press, restore, motion guard and AutoHome-only settings');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
