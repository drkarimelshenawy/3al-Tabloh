'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {plan,fitDashboardTracks}=require('../cockpit/pro-layout.js');
const chrome=fs.readFileSync('cockpit/unified-chrome.css','utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 for(const mode of ['drive','autohome'])for(const [width,height] of [[320,640],[390,844],[820,360]])for(const dock of ['bottom','left','right','compact','hidden']){
  const wide=width>height;await page.setViewportSize({width,height});
  const layout=mode==='drive'?'on-the-road':'carmate',grid=plan({layout},{wide,guide:true,available:['trip']});
  const prefix=wide?'wide':'narrow', track=fitDashboardTracks(grid,{wide,emphasis:'map'});
  const areas=mode==='drive'?grid.areas:'"navigation" "companion" "trip"';
  await page.setContent(`<!DOCTYPE html><html dir=rtl><meta name=viewport content="width=device-width,initial-scale=1"><style>
    body{padding:7px 8px 9px;box-sizing:border-box}header.runtime-bar{min-height:44px;grid-row:1}.auto-stage{display:grid;grid-template-areas:${areas};grid-template-columns:${mode==='drive'?grid.columns:'1fr'};min-height:700px}.auto-stage article{border:1px solid;min-height:190px}
    .map{grid-area:navigation}.extras{grid-area:companion}.trip{grid-area:trip}.guide{grid-area:guidance}.rail{grid-area:rail}dialog{max-height:70dvh;overflow:auto}dialog p{height:1200px}
    ${chrome}</style><body class="sovereign-ui precision-ui" data-unified-chrome data-runtime="${mode}" data-unified-dock="${dock}" ${mode==='drive'?'data-pro-layout="on-the-road"':'data-pro-home-layout="carmate"'}>
    <header class="runtime-bar auto-status"><div id=unifiedStatusBar><button>◉</button><button>⚙</button><div class=unified-status-spacer></div><button>23:04</button></div></header>
    <main id=cockpit class=automotive><section class=auto-stage data-pro-layout-stage style="--pro-${prefix}-fit-rows:${track}">
     <article class="map auto-surface auto-nav">الخريطة</article><article class="extras auto-surface">الموسيقى</article><article class="trip auto-surface portrait-trip-bar"><button>ابدأ الرحلة</button></article>
     ${mode==='drive'?'<article class="guide auto-surface">التوجيه</article><article class="rail auto-surface">اختصارات</article>':''}
    </section><nav id=unifiedAppDock ${dock==='hidden'?'hidden':''}><button>Apps</button></nav></main><dialog><p>الإعدادات</p></dialog></body></html>`);
  const result=await page.evaluate(()=>{
   const box=q=>document.querySelector(q).getBoundingClientRect().toJSON();
   const stage=document.querySelector('.auto-stage');
   window.scrollTo(50,999);stage.scrollTo(50,999);
   return {w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,ox:window.scrollX,oy:window.scrollY,y:stage.scrollTop,s:box('.auto-stage'),m:box('.map'),tr:box('.trip'),bar:box('header'),viewport:innerHeight};
  });
  assert.ok(result.w<=width&&result.h<=height&&result.ox===0&&result.oy===0&&result.y===0,JSON.stringify({mode,dock,width,result}));
  assert.ok(result.s.top>=result.bar.bottom&&result.s.bottom<=height&&result.m.bottom<=result.s.bottom+1&&result.tr.bottom<=result.s.bottom+1,JSON.stringify({mode,dock,width,result}));
  if(mode==='drive'&&!wide)assert.ok(result.m.height>result.s.height/2,JSON.stringify(result));
  if(dock==='hidden'){await page.locator('dialog').evaluate(d=>{d.showModal();d.scrollTop=90});assert.ok(await page.locator('dialog').evaluate(d=>d.scrollTop>0))}
 }
 console.log('PASS 30 phone cases: no page/stage scroll, map & trip in bounds, settings scroll independently');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
