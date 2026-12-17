'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {plan}=require('../cockpit/pro-layout.js');
const css=names=>names.map(n=>fs.readFileSync('cockpit/'+n,'utf8')).join('\n');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [width,height] of [[390,844],[780,360]]){
  const wide=width>height,page=await browser.newPage({viewport:{width,height}});
  const p=plan({layout:'titanium-metal'},{wide,short:height<440,available:['navigation','cluster','obd','trip']});
  const tracks=wide?'wide':'narrow';
  await page.setContent(`<!doctype html><html lang=ar dir=rtl><style>html,body{margin:0}.automotive{display:flex;flex-direction:column;height:100dvh}.auto-stage{display:grid;flex:1}header{height:52px;flex:none}.auto-stage>article{border:1px solid #789;padding:6px}#driveLauncherPanel button{height:44px}
  ${css(['pro-layout.css','drive-settings-deck.css','unified-chrome.css'])}</style><body class="sovereign-ui precision-ui" data-runtime=drive data-pro-layout=titanium-metal>
  <main id=cockpit class=automotive><header>وضع القيادة</header>
  <section class=auto-stage data-pro-layout-stage style='--pro-${tracks}-columns:${p.columns};--pro-${tracks}-areas:${p.areas};--pro-${tracks}-rows:${p.tracks}'>
  <article class=auto-nav>الخريطة</article><article class=auto-cluster>السرعة</article>
  <article class=pro-drive-obd data-pro-zone=obd><h2>قراءات المركبة</h2><p>المحول غير متصل</p>
  <dl style="display:grid;grid-template-columns:1fr 1fr"><div><dt>دورات المحرك</dt><dd>غير متاح</dd></div><div><dt>حرارة سائل التبريد</dt><dd>غير متاح</dd></div><div><dt>الوقود</dt><dd>غير متاح</dd></div><div><dt>جهد وحدة التحكم</dt><dd>غير متاح</dd></div></dl></article>
  <article class=precision-trip>بدء الرحلة</article></section></main>
  <dialog id=driveLauncherPanel><div class=settings-deck-shell><button class=settings-deck-item><svg></svg><span class=settings-deck-copy><strong>المظهر والتصميم</strong><small>الثيم والتوزيع والبطاقات والعدادات</small></span></button></div></dialog></body></html>`);
  const boxes=await page.evaluate(()=>Object.fromEntries(['.auto-stage','.auto-nav','.auto-cluster','.precision-trip','.pro-drive-obd'].map(q=>{const n=document.querySelector(q),r=n.getBoundingClientRect();return [q,{top:r.top,bottom:r.bottom,height:r.height,overflow:getComputedStyle(n).overflowY}]})));
  assert.equal(boxes['.auto-stage'].overflow,'clip');
  for(const q of ['.auto-nav','.auto-cluster','.precision-trip','.pro-drive-obd']){assert.ok(boxes[q].height>0 && boxes[q].bottom<=height+1,JSON.stringify(boxes))}
  if(!wide)assert.ok(boxes['.auto-nav'].height>boxes['.auto-stage'].height/2);
  await page.locator('#driveLauncherPanel').evaluate(el=>el.showModal());
  await page.locator('.settings-deck-item').evaluate(el=>el.style.width='148px');
  const row=await page.locator('.settings-deck-item').boundingBox(), subtitle=await page.locator('.settings-deck-copy small').boundingBox();
  assert.ok(subtitle.y+subtitle.height<=row.y+row.height);
  await page.close();
 }
 const home=await browser.newPage();
 await home.setContent(`<style>${css(['unified-chrome.css'])}</style><body data-runtime=autohome data-unified-chrome><main id=cockpit><div id=autoFavorites>Legacy favorites</div><nav id=unifiedAppDock>New dock</nav></main></body>`);
 assert.equal(await home.locator('#autoFavorites').isVisible(),false);
 assert.equal(await home.locator('#unifiedAppDock').isVisible(),true);
 console.log('PASS fixed Titanium, Arabic category wrapping, and one AutoHome dock');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
