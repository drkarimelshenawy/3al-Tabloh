const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), http=require('node:http');
const fixture=path.resolve(process.env.TABLOH_COCKPIT_ROOT||'.'),out=process.env.TABLOH_COCKPIT_CAPTURE_DIR;
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const dest=path.resolve(fixture,'.'+new URL(req.url,'http://localhost').pathname);
 if(!dest.startsWith(fixture+path.sep))return res.writeHead(404).end();
 fs.readFile(dest,(e,data)=>res.writeHead(e?404:200,{'Content-Type':types[path.extname(dest)]||'application/octet-stream'}).end(e?'Not Found':data));
});
const points=[{lat:30.03,lon:31.20},{lat:30.03,lon:31.22},{lat:30.045,lon:31.226},{lat:30.045,lon:31.241}];
const summary={phase:'guidance',points,instruction:'انعطف يسارًا • طريق أبو المطامير، دمنهور',turnDirection:'left',turnLabel:'لف شمال • طريق أبو المطامير',distanceLabel:'٦٨٥ م',tripLabel:'٣٥٫٧ كم · ٤٤ دقيقة · الوصول ٨:٠٧ م',turnKey:'qa:1'};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.TABLOH_CHROMIUM_EXECUTABLE?{executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
 if(out)fs.mkdirSync(out,{recursive:true});
 for(const [w,h] of [[320,568],[390,844],[768,1024],[854,480],[1024,640],[1080,480]]){
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.route('https://**',r=>r.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=drive');
  await page.locator('.auto-stage').waitFor({timeout:9000});
  {
   assert.equal(await page.locator('body').getAttribute('data-pro-profile'),'legacy');
   await page.locator('.auto-dock [data-auto-action="settings"]').click();
   await page.locator('[data-settings-section=visual]').click();
   await page.getByRole('button',{name:'تخصيص شاشة القيادة'}).click();
   await page.locator('dialog.pro-layout-editor[open]').waitFor();
   const pattern=page.locator('[data-pro-layout-focus=pattern]');
   await pattern.selectOption('digital');
   assert.equal(await page.locator('body').getAttribute('data-pro-profile'),'legacy','preview must not change live surface');
   if(out&&(w===390||w===1024))await page.screenshot({path:out+'/editor-'+w+'.png'});
   await page.locator('.pro-layout-save').click();
   assert.equal(await page.locator('body').getAttribute('data-pro-profile'),'digital');
   assert.equal(await page.locator('body').getAttribute('data-cockpit-gauge'),'pro-digital');
   await page.locator('#driveLauncherPanel .runtime-close').click();
  }
  {
   assert(await page.evaluate(()=>!!window.TablohCockpitLayout));
   for(const m of ['navigation','digital','hybrid','focus']){
    // Same event bus and map summary as the real app. GPS/OBD values are fixtures.
    await page.evaluate((mode)=>window.TablohCockpitLayout.update(window.TablohCockpitLayout.preset(mode)),m);
    assert.equal(await page.locator('body').getAttribute('data-pro-layout'),m);
    await page.evaluate(s=>{
      dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:s}));
      dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'watch',kmh:84,timestamp:Date.now()}}));
      dispatchEvent(new CustomEvent('tabloh-obd-readings',{detail:{connected:true,rows:[{pid:'0C',reading:{value:2400,unit:'rpm'},timestamp:Date.now()},{pid:'05',reading:{value:90,unit:'°C'},timestamp:Date.now()}]}}));
    },summary);
    if(['digital','focus'].includes(m))await page.locator('.pro-drive-instruction').waitFor();
    const mode=m+'-'+w;
    const dom=await page.locator('.auto-stage').evaluate((n)=>({horizontal:n.scrollWidth<=n.clientWidth+2,stage:n.getBoundingClientRect().toJSON(),cards:[...n.children].filter(x=>x.matches('[data-pro-zone],.auto-nav,.auto-cluster,.auto-media')&&x.getClientRects().length).map(x=>[x.dataset.proZone||x.className,x.getBoundingClientRect().toJSON()])}));
    assert(dom.horizontal,JSON.stringify([mode,dom]));
    if(out&&(w===390||w===1024))await page.screenshot({path:out+'/'+mode+'.png'});
    console.log(mode,dom.cards.map(([key,b])=>[key,Math.round(b.width),Math.round(b.height)]));
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary',{detail:{phase:'idle'}})));
    await page.evaluate(()=>dispatchEvent(new CustomEvent('tabloh-speed-reading',{detail:{source:'gps',producer:'watch',kmh:0,timestamp:Date.now()}})));
   }
  }
  assert.deepEqual(errs,[]);
  await page.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
