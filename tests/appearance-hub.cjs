'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
});
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.addInitScript(()=>{
   localStorage.setItem('3at-lang','en');
   for(const mode of ['drive','autohome'])localStorage.setItem('3al-tabloh:cockpit:guide:v1:'+mode,'done');
  });
  await page.goto(origin+'/cockpit/index.html?mode=drive&appearance=1');
  const hub=page.locator('.appearance-hub'),live=page.locator('#live-design'),active='3al-tabloh:appearance-active:v1';
  const entry=id=>hub.locator('[data-appearance-entry='+id+']');
  const choice=(key,value)=>live.locator('[data-value="'+value+'"]').click();
  const changes=async(key,value)=>{await live.locator('.live-category').selectOption(key);await choice(key,value)};
  await hub.waitFor();
  assert.deepEqual(await hub.locator('[data-appearance-entry]').evaluateAll(nodes=>nodes.map(n=>n.dataset.appearanceEntry)),['theme','customize','standby','clocks']);
  await entry('theme').click();assert.equal(await live.locator('[data-value]').count(),5);
  await choice('theme','titanium');
  await changes('variant','red');
  await live.locator('.appearance-preset-name').fill('My red drive');
  await live.locator('.appearance-preset-save').click();
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),active),null,'custom preset does not apply a draft');
  await live.locator('.live-save').click();
  await entry('theme').click();await choice('theme','crystal');await live.locator('.live-save').click();
  await entry('theme').click();await choice('theme','titanium');
  await live.locator('.live-category').selectOption('variant');
  assert.equal(await live.locator('[data-value=red]').getAttribute('aria-pressed'),'true','per-theme draft restored');
  await live.locator('.live-footer button').first().click();
  await entry('theme').click();
  await live.locator('.appearance-custom-library summary').click();
  await live.getByRole('button',{name:'My red drive',exact:true}).click();
  assert.equal(await page.locator('body').getAttribute('data-p7-theme'),'titanium');
  await live.locator('.live-footer button').first().click();
  await entry('clocks').click();
  assert.equal(await live.locator('.live-category').inputValue(),'clock');
  assert.equal(await live.locator('.live-category option[value=theme]').getAttribute('hidden'),'');
  await live.locator('.live-footer button').first().click();
  await hub.getByRole('link',{name:'AutoHome',exact:true}).click();await hub.waitFor();
  await entry('theme').click();await choice('theme','titanium');
  await live.locator('.live-category').selectOption('variant');
  assert.notEqual(await live.locator('[data-value=red]').getAttribute('aria-pressed'),'true','different mode keeps independent themes');
  await live.locator('.live-footer button').first().click();
  await entry('standby').click();await page.locator('.standby-settings[open]').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS appearance entries, preset save, per-theme/per-mode restore, clock and standby');
 }finally{await browser?.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
