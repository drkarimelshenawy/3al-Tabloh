'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const text=f=>fs.readFileSync('cockpit/'+f,'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const css=['sovereign-ui.css','precision-ui.css','cockpit-menu-theme.css','drive-responsive.css','obsidian.css','silver-light.css','titanium-metal.css','drive-reference-themes.css','autohome-reference-themes.css','unified-chrome.css'].map(text).join('\n');
  const sizes=[[280,568],[320,640],[390,844],[568,280],[820,360],[1024,600],[1280,720]];
  const themes=['obsidian','silver-light','titanium-metal','crystal','egyptian-gt','titanium','neon-pulse','horizon-touring'];
  await page.route('https://header.test/**',route=>{
   const u=new URL(route.request().url());
   if(u.pathname.endsWith('.png'))return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==','base64')});
   const en=u.searchParams.get('lang')==='en',mode=u.searchParams.get('mode');
   return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><html lang="${en?'en':'ar'}" dir="${en?'ltr':'rtl'}"><meta name=viewport content="width=device-width,initial-scale=1"><style>${css}</style>
    <body class="sovereign-ui precision-ui" data-runtime="${mode}" style="--safe-area-inset-left:12px;--safe-area-inset-right:12px">
    <header class="runtime-bar auto-status"><button id=old onclick="calls.push('exit')">خروج</button></header><main id=cockpit class=automotive><section class=auto-stage></section><details id=driveLauncherPanel></details></main>
    <script>window.calls=[];window.TablohAppearanceRuntime={current:()=>({appearance:{seconds:true,clockFormat:'12',digits:document.documentElement.lang==='ar'?'arabic':'latin'}})};
    window.TablohProLayoutEditor={open:()=>calls.push('edit')};window.TablohCockpitLayout={canEdit:()=>true};
    window.TablohProHomeAppearance={canEdit:()=>true,editCards:()=>{calls.push('edit');return true}};
    window.TablohCockpitStandby={canOpen:()=>true,open:()=>calls.push('sleep')};
    window.TablohDriveNative={plugin:()=>({cockpitSignals:async()=>({network:window.testNetwork||'wifi',bluetooth:'connected',location:'enabled'}),openCockpitSystemSettings:async({kind})=>calls.push(kind)})};
    </script><script>${text('unified-chrome.js')}</script><script>document.dispatchEvent(new Event('tabloh-cockpit-ready'))</script></body></html>`});
  });
  let cases=0;
  for(const mode of ['autohome','drive'])for(const lang of ['ar','en']){
   await page.goto('https://header.test/?lang='+lang+'&mode='+mode);
   const bar=page.locator('#unifiedStatusBar');await bar.waitFor();
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const results=await page.evaluate(({themes,width})=>themes.flatMap(theme=>['light','dark'].map(palette=>{
     Object.assign(document.body.dataset,{p7Theme:theme,p7Mode:palette,driveSkin:palette==='light'?'pearl':'sovereign'});
     const bar=document.getElementById('unifiedStatusBar'),bounds=bar.getBoundingClientRect();
     document.dispatchEvent(new Event('tabloh-p7-appearance-changed'));
     const shown=[...bar.children].filter(n=>!n.classList.contains('unified-status-spacer'));
     const boxes=shown.map(n=>{const r=n.getBoundingClientRect();return [n.dataset.chromeAction||'logo',r.left,r.right,r.y,r.height]});
     const c=bar.querySelector('[data-chrome-action=clock]');
     const clockFits=c.scrollWidth<=c.clientWidth+1;
     const signals=[...bar.querySelectorAll('[data-signal]')].every(n=>{const d=getComputedStyle(n,'::after');return Number.parseFloat(d.bottom)>=0&&Number.parseFloat(d.width)<=n.clientWidth});
     return {theme,palette,boxes,header:bounds.toJSON(),stage:document.querySelector('.auto-stage').getBoundingClientRect().top,
       scroll:document.documentElement.scrollWidth,width,clock:c.textContent,clockFits,signals};
    })),{themes,width});
    for(const o of results){
     const detail=JSON.stringify({mode,lang,width,...o});
     const ids=['logo','settings','wifi','bluetooth','gps','edit','sleep','clock',...(mode==='drive'?['exit']:[])];
     assert.deepEqual(o.boxes.map(n=>n[0]),ids,detail);
     assert.ok(o.scroll<=o.width&&o.stage>=o.header.bottom-1&&o.clockFits&&o.signals,detail);
     assert.ok(o.boxes.every((b,i)=>b[1]>=o.header.left-1&&b[2]<=o.header.right+1&&b[3]>=o.header.top-1&&b[3]+b[4]<=o.header.bottom+1&&(!i||b[1]>=o.boxes[i-1][2]-1)),detail);
     assert.ok(o.boxes.slice(1).every(b=>b[4]>=43),detail);
     assert.equal((o.clock.match(/:/g)||[]).length,o.header.width>=(mode==='drive'?500:450)?2:1,detail);
     cases++;
    }
   }
   for(const action of ['wifi','bluetooth','gps','edit','sleep',...(mode==='drive'?['exit']:[])])await bar.locator('[data-chrome-action='+action+']').click();
   await bar.locator('[data-chrome-action=settings]').click();
   assert.ok(await page.locator('#driveLauncherPanel').evaluate(n=>n.open));
   const calls=await page.evaluate(()=>window.calls);
   for(const expected of ['network','bluetooth','location','edit','sleep',...(mode==='drive'?['exit']:[])])assert.ok(calls.includes(expected),calls.join(','));
   await page.evaluate(()=>{window.testNetwork='cellular';window.dispatchEvent(new Event('online'));});
   await page.waitForFunction(()=>document.querySelector('[data-chrome-action=wifi]').dataset.networkIcon==='cellular');
   await page.evaluate(()=>document.body.dataset.drivingSafety='active');
   await bar.locator('[data-chrome-action=edit]:disabled').waitFor();
  }
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS '+cases+' header cases: identity, order, clipping, clock, touch, network and driving lock');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
