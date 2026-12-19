'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const src=name=>fs.readFileSync(path.join(__dirname,'..','cockpit',name),'utf8');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:240}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('https://standby.test/**',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
 <html lang="en"><meta charset="utf-8"><style>body{margin:0}.auto-stage{height:166px}.runtime-bar{height:45px}button{min-height:36px}${src('autohome-standby.css')}</style>
 <body class="precision-ui" data-runtime="autohome"><header class="runtime-bar auto-status"></header>
 <main id="cockpit"><section class="auto-stage"><button id="inside">Existing card</button><div class="auto-media"><button data-auto-action="play" aria-pressed="false" onclick="this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')!=='true');calls.push(['play'])">Play</button><button class="precision-media-previous" disabled>Previous</button><button class="precision-media-next" onclick="calls.push(['next'])">Next</button></div></section><details id="driveLauncherPanel"><summary>Settings</summary></details></main>
 <script>
 window.calls=[];window.granted=false;
 window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{TablohDrive:{
  setStandbyScreenOn:async({enabled})=>{calls.push(['awake',enabled])},
  lockStandbyScreen:async({requestPermission})=>{calls.push(['lock',requestPermission]);return {status:requestPermission?'permission_requested':(granted?'locked':'permission_required')}}
 }}};
 </script><script>${src('autohome-standby.js')}</script>
 <script>document.dispatchEvent(new Event('tabloh-cockpit-ready'))</script>`}));
  await page.goto('https://standby.test/');
  const saver=page.locator('.tabloh-standby'),stage=page.locator('.auto-stage');
  const stay=page.url();
  await page.evaluate(()=>{history.replaceState({fixtureAppState:'preserved'},'');window.sameAutoHome=true;});
  await page.getByRole('button',{name:'Open standby'}).click();
  assert.ok(await page.evaluate(()=>history.state.tablohAutoHomeStandby));
  await page.goBack();
  await saver.waitFor({state:'hidden'});
  assert.equal(page.url(),stay);
  assert.equal(await page.evaluate(()=>window.sameAutoHome),true);
  assert.deepEqual(await page.evaluate(()=>history.state),{fixtureAppState:'preserved'});
  await page.getByRole('button',{name:'Open standby'}).click();
  await saver.locator('.standby-tap-zone').click({position:{x:12,y:16}});
  await saver.waitFor({state:'hidden'});
  await page.waitForFunction(()=>!history.state?.tablohAutoHomeStandby);
  assert.equal(page.url(),stay);
  assert.equal(await page.evaluate(()=>window.sameAutoHome),true);
  await page.locator('#inside').dblclick();assert.equal(await saver.isVisible(),false);
  await stage.dblclick({position:{x:320,y:90}});await saver.waitFor();
  await page.waitForFunction(()=>calls.some(x=>x[0]==='awake'&&x[1]));
  await saver.getByRole('button',{name:'Turn off and lock screen'}).click();
  await saver.getByRole('status').getByText('After granting permission', {exact:false}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.filter(x=>x[0]==='lock')),[['lock',false],['lock',true]]);
  assert.equal(await saver.isVisible(),true);
  await page.evaluate(()=>{granted=true});
  await saver.getByRole('button',{name:'Turn off and lock screen'}).click();
  await saver.waitFor({state:'hidden'});
  await page.waitForFunction(()=>calls.at(-1)?.join(',')==='awake,false'&&!history.state?.tablohAutoHomeStandby);
  const settings=page.locator('#driveLauncherPanel');await settings.locator('summary').click();
  await settings.getByRole('button',{name:'Customize standby'}).click();
  const config=page.locator('.standby-settings');
  await config.getByRole('combobox',{name:'Standby appearance'}).selectOption('led');
  await config.getByRole('combobox',{name:'Clock size'}).selectOption('large');
  await config.getByRole('combobox',{name:'Time format'}).selectOption('12');
  await config.getByRole('button',{name:'Save',exact:true}).click();
  await settings.locator('summary').click();
  await page.reload();await page.getByRole('button',{name:'Open standby'}).click();
  await saver.waitFor();
  assert.equal(await saver.getAttribute('data-size'),'large');
  assert.equal(await saver.getAttribute('data-theme'),'led');
  assert.match(await saver.locator('.standby-period').textContent(),/am|pm/i);
  const large=await saver.locator('.standby-time').evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  for(const [width,height] of [[390,844],[640,240]]){
   await page.setViewportSize({width,height});
   const geometry=await saver.evaluate(el=>{const w=el.querySelector('.standby-watch').getBoundingClientRect(),b=el.querySelector('.standby-lock').getBoundingClientRect();return {fine:w.left>=0&&w.right<=innerWidth&&w.top>=0&&w.bottom<b.top&&b.bottom<=innerHeight}});
   assert.ok(geometry.fine,`clock or button clipped at ${width}×${height}`);
  }
  if(process.env.TABLOH_STANDBY_CAPTURE)await page.screenshot({path:process.env.TABLOH_STANDBY_CAPTURE});
  await page.keyboard.press('Escape');await saver.waitFor({state:'hidden'});
  // Escape closes the UI synchronously, but history.back() finishes asynchronously.
  await page.waitForFunction(()=>!history.state?.tablohAutoHomeStandby);
  await page.evaluate(()=>{const key='3al-tabloh:autohome:standby:v1',p=JSON.parse(localStorage.getItem(key));p.size='small';p.format='24';localStorage.setItem(key,JSON.stringify(p))});
  await page.reload();await page.getByRole('button',{name:'Open standby'}).click();await saver.waitFor();
  assert.ok(await saver.locator('.standby-time').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))<large);
  assert.equal(await saver.locator('.standby-period').isVisible(),false);
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:35}})));
  await saver.waitFor({state:'hidden'});
  assert.equal(await page.getByRole('button',{name:'Open standby'}).isDisabled(),true);
  await page.evaluate(()=>{
   window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{kmh:0}}));
   Capacitor.isNativePlatform=()=>false;
   Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async kind=>{
    calls.push(['browser-awake',kind]);return {release:async()=>{calls.push(['browser-release'])}};
   }}});
  });
  await page.getByRole('button',{name:'Open standby'}).click();
  await page.waitForFunction(()=>calls.some(x=>x[0]==='browser-awake'));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>calls.some(x=>x[0]==='browser-release'));
  await page.evaluate(()=>{
   Capacitor.isNativePlatform=()=>true;
   window.calls=[];
   const key='3al-tabloh:autohome:standby:v1',p=JSON.parse(localStorage.getItem(key));p.theme='night-tunnel';p.controls=true;p.date=true;
   localStorage.setItem(key,JSON.stringify(p));
  });
  await page.reload();
  await page.getByRole('button',{name:'Open standby'}).click();
  await saver.waitFor();
  const power=saver.getByRole('button',{name:'Turn off and lock screen'}),next=saver.getByRole('button',{name:'Next'}),play=saver.getByRole('button',{name:'Play',exact:true});
  assert.ok(await saver.getByRole('button',{name:'Previous'}).isDisabled());
  await next.click();await play.click();
  await saver.getByRole('button',{name:'Pause',exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.filter(x=>['next','play'].includes(x[0]))),[['next'],['play']]);
  for(const [width,height] of [[320,568],[390,844],[768,1024],[640,240],[1024,350],[1366,768]]){
   await page.setViewportSize({width,height});
   const [lock,clock,media]=await Promise.all([power.boundingBox(),saver.locator('.standby-watch').boundingBox(),saver.locator('.standby-transport').boundingBox()]);
   assert.ok(lock.width>=44&&lock.height>=44&&lock.y+lock.height<=height,'reachable lock at '+width+'×'+height);
   assert.ok(Math.abs(lock.x+lock.width/2-width/2)<=1,'centered lock at '+width+'×'+height);
   assert.ok(clock.y+clock.height<=media.y+1,'clock does not overlap media at '+width+'×'+height);
   assert.ok(media.y+media.height<=lock.y+1,'media does not overlap lock at '+width+'×'+height);
  }
  await page.keyboard.press('Escape');await saver.waitFor({state:'hidden'});
  await page.waitForFunction(()=>!history.state?.tablohAutoHomeStandby);
  await settings.locator('summary').click();
  await settings.getByRole('button',{name:'Customize standby'}).click();
  await page.evaluate(()=>{window.calls=[]});
  await config.getByRole('button',{name:'Preview full screen'}).click();await saver.waitFor();
  assert.equal(await power.isVisible(),false);
  assert.equal(await next.isDisabled(),true);
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  await saver.getByRole('button',{name:'Close preview'}).click();await saver.waitFor({state:'hidden'});
  await config.getByRole('button',{name:'Close',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>calls),[],'preview never wakes, controls media, or locks');
  assert.deepEqual(errors,[]);
  console.log('PASS Android-style history Back, blank tap, standby gesture, awake lifecycle, separate lock permission, saved clock size and time format, movement guard');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

