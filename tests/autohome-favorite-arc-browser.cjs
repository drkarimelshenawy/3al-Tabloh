'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const read=(name)=>fs.readFileSync(path.resolve(__dirname,'../cockpit',name),'utf8');
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:740,height:300}});
  const errors=[];p.on('pageerror',error=>errors.push(error.message));
  const fixture=mode=>`<!doctype html><html lang="en"><style>body{margin:0}#autoFavorites{inline-size:96vw;height:77px;background:#172634}${read('approved-favorite-arc.css')}</style><body class="precision-ui" data-runtime="${mode}"><div id="autoFavorites"><div class="precision-favorite-list"></div></div><div id="driveLauncherPanel"><div class="config-inside"></div></div><button id="allApps">All apps</button><script>window.launches=[];let list=document.querySelector('.precision-favorite-list');const add=i=>{let b=document.createElement('button');b.title='App '+i;b.innerHTML='<span class="auto-fav-icon">A</span><span>App '+i+'</span>';b.onclick=()=>launches.push(i);list.append(b)};for(let i=1;i<=7;i++)add(i);</script><script>${read('approved-favorite-arc.js')}</script><script>document.dispatchEvent(new Event('tabloh-cockpit-ready'))</script>`;
  await p.route('https://arc.test/**',r=>r.fulfill({contentType:'text/html',body:fixture(r.request().url().endsWith('/drive')?'drive':'autohome')}));
  await p.goto('https://arc.test/home');
  const arc=p.locator('.favorite-arc'),toggle=p.getByRole('button',{name:/Gauge arc/}),items=arc.locator('.favorite-arc-app:visible'),sel=arc.locator('.arc-selected');
  await arc.waitFor({state:'hidden'});assert.ok(await p.locator('.precision-favorite-list').isVisible());
  await toggle.click();await arc.waitFor();assert.equal(await items.count(),5);
  await arc.evaluate(async el=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);await Promise.allSettled(el.getAnimations({subtree:true}).map(a=>a.finished));});
  const geo=await arc.evaluate(el=>{const parent=el.getBoundingClientRect();return [...el.querySelectorAll('.favorite-arc-app:not([hidden])')].map(b=>{const r=b.getBoundingClientRect();return {width:r.width,inside:r.left>=parent.left&&r.right<=parent.right&&r.bottom<=parent.bottom,y:r.top,selected:b.classList.contains('arc-selected')}})});
  assert.ok(geo.every(x=>x.inside&&x.width>=44));assert.ok(geo.some(x=>!x.selected&&x.y>geo.find(y=>y.selected).y));
  assert.equal(await sel.getAttribute('title'),'App 1');
  const mouse=await arc.boundingBox(),originX=mouse.x+mouse.width/2,originY=mouse.y+29;
  await p.mouse.move(originX,originY);await p.mouse.down();await p.mouse.move(originX-111,originY,{steps:8});await p.mouse.up();
  assert.equal(await sel.getAttribute('title'),'App 2');
  assert.deepEqual(await p.evaluate(()=>launches),[]);
  // Wait out only the tested synthetic click suppression after a drag.
  await p.waitForTimeout(400);
  await sel.click();assert.deepEqual(await p.evaluate(()=>launches),[2]);
  await sel.press('ArrowRight');assert.equal(await sel.getAttribute('title'),'App 3');
  await p.setViewportSize({width:390,height:780});await p.waitForFunction(()=>document.querySelectorAll('.favorite-arc-app:not([hidden])').length===3);
  assert.ok(await p.getByRole('button',{name:'All apps'}).isVisible());
  await p.evaluate(()=>document.querySelector('.precision-favorite-list button[title="App 3"]').remove());
  await p.waitForFunction(()=>!document.querySelector('.favorite-arc-app[title="App 3"]'));
  await p.reload();await arc.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  await p.evaluate(()=>{document.body.dataset.drivingSafety='active'});await sel.click();
  assert.deepEqual(await p.evaluate(()=>launches),[]);
  await p.goto('https://arc.test/drive');assert.equal(await arc.count(),0);assert.equal(await toggle.count(),0);
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
 console.log('PASS optional AutoHome favorite arc, launch delegation, safe swipe, keyboard, adaptive layout and persistence');
})().catch(e=>{console.error(e);process.exitCode=1});
