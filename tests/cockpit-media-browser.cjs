// Optional browser QA: TABLOH_CHROMIUM=/path/to/chrome node tests/cockpit-media-browser.cjs
// Requires Playwright in the Node environment. Tests a generated WAV; no external player, traffic or account.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const exact=path.resolve(__dirname,'..');
const root=process.env.TABLOH_COCKPIT_ROOT?path.resolve(process.env.TABLOH_COCKPIT_ROOT):exact;
const mimes={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const wave=Buffer.alloc(44+8000*8*2);wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost').pathname;
 const relative=u.replace(/^\//,'');
 if(relative.includes('..'))return res.writeHead(400).end();
 let file=path.join(exact,relative);
 if(!fs.existsSync(file)||!fs.statSync(file).isFile())file=path.join(root,relative);
 if(!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',mimes[path.extname(file)]||'application/octet-stream');
 fs.createReadStream(file).pipe(res);
});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({...(process.env.TABLOH_CHROMIUM?{executablePath:process.env.TABLOH_CHROMIUM}:{}),args:['--no-sandbox']});
 try {
 for(const mode of ['drive','autohome']){
  const carmate=mode==='autohome'&&process.env.TABLOH_TEST_CARMATE_MEDIA==='1';
  const portrait=carmate&&process.env.TABLOH_CARMATE_MEDIA_PORTRAIT==='1';
  const viewport=portrait?{width:541,height:902}:{width:820,height:380};
  const page=await browser.newPage({viewport,serviceWorkers:'block'});page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode='+mode;
  const carmateTheme=process.env.TABLOH_CARMATE_MEDIA_THEME||'cm-app-carmate';
  assert.match(carmateTheme,/^cm-(app-carmate|app-ice|ocean|pitlane|stone|lagoon|aurora|terracotta|alpine|app-ruby|app-copper)$/);
  if(carmate)await page.addInitScript(theme=>localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({
   version:1,surfaces:{autohome:{version:1,surface:'autohome',theme,display:'dark-blue',layout:'carmate'}}
  })),carmateTheme);
  const design=mode==='autohome'&&process.env.TABLOH_VISUAL_THEME;
  if(design){
   const C=require('../design-studio/core.js');
   const profile=C.normalize({surface:'autohome',theme:design,display:'dark-blue',...C.composition('autohome',design)});
   await page.addInitScript(profile=>localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{autohome:profile}})),profile);
  }
  await page.goto(url);
  await page.waitForSelector('.auto-media .precision-seek',{state:'attached'});
  if(carmate)await page.locator('body[data-pro-home-layout=carmate] .auto-media[data-no-selected-media=true]').waitFor();
  await page.locator('.auto-media .precision-media-source').click().catch(async error=>{console.error(await page.locator('.auto-stage').evaluate(el=>[...el.children].map(n=>({class:n.className,rect:n.getBoundingClientRect().toJSON(),grid:getComputedStyle(n).gridArea}))));throw error});await page.waitForSelector('.smart-media-dialog[open]');
  await page.locator('.smart-media-dialog button').filter({hasText:/اختيار ملف صوتي|Choose a local audio file/}).click();
  await page.locator('#mediaLocalFile').setInputFiles({name:'sample.wav',mimeType:'audio/wav',buffer:wave});
  const aud=page.locator('#mediaPlayer'),seek=page.locator('.precision-seek'),btn=page.locator('.auto-media [data-auto-action=play]');
  await page.waitForFunction(()=>document.querySelector('#mediaPlayer').duration===8);
  assert.equal(await page.locator('#autoTrack').textContent(),'sample.wav');
  if(carmate){
   await page.locator('.auto-media[data-no-selected-media=true]').waitFor({state:'detached'});
   assert.ok(await seek.isVisible(),'playback seek returns after loading a real file');
  }
  await page.locator('#localMediaPanel .runtime-close').click();
  const rects=await page.locator('.auto-media').evaluate(el=>{
   const bounds=el.getBoundingClientRect();
   const inside=node=>{const r=node.getBoundingClientRect();return r.height>0&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1};
   return [...el.querySelectorAll('.precision-media-source,[data-auto-action="play"]')].every(inside);
  });
  assert.ok(rects,mode+' media source and play button are fully visible at '+viewport.width+'×'+viewport.height);
  await btn.click();await page.waitForFunction(()=>!document.querySelector('#mediaPlayer').paused);
  await btn.click();assert.equal(await aud.evaluate(p=>p.paused),true);
  await seek.fill('50');assert.equal(await aud.evaluate(p=>p.currentTime),4);
  await page.locator('.auto-media .precision-media-repeat').click();assert.equal(await aud.evaluate(p=>p.loop),true);
  assert.equal(await page.locator('.auto-media .precision-media-next').isDisabled(),true);
  assert.equal(await page.locator('.auto-media .precision-media-previous').isDisabled(),true);
  assert.equal(await page.locator('.auto-media .precision-media-shuffle').isDisabled(),true);
  assert.deepEqual(errors,[]);
  console.log(mode+': real local WAV loaded; play, pause, seek, repeat and capability gates passed');
  await page.close();
 }
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
