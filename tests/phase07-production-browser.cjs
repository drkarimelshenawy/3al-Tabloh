'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const assets=require('../design-studio/production-assets/manifest.json').assets;
const root=path.resolve(__dirname,'..');
const mime={'.json':'application/json','.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)) return res.writeHead(404).end();
  try{const b=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(b);}
  catch{res.writeHead(404).end();}
});
const pairs=[
  ['sedan','side'],['sedan','three-quarter'],['suv','side'],['suv','three-quarter'],
  ['coupe','side'],['coupe','three-quarter'],['pickup','side'],['hatchback','side'],
  ...['scooter','motorcycle','sportbike','cruiser','adventure'].map(key=>[key,'three-quarter'])
];

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
    const page=await browser.newPage({viewport:{width:1280,height:720},colorScheme:'dark',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const start=performance.now();
    const requests=new Set();
    page.on('response',response=>{if(response.ok()&&response.url().includes('/production-assets/'))requests.add(response.url());});
    await page.goto('http://127.0.0.1:'+server.address().port+'/design-studio/index.html');
    await page.waitForFunction(()=>document.querySelector('#vehicle').dataset.v3Vehicle==='sedan-side');
    const initialAppearanceMs=Math.round(performance.now()-start), initialAssetRequests=requests.size;
    const fetchAudit=await page.evaluate(async entries=>{
      for(const a of entries){
        const url='production-assets/'+a.path,img=new Image();img.src=url;await img.decode();
        const response=await fetch(url);if(!response.ok)throw Error('asset '+a.path);
        const checked=await window.TablohAssetManager.verifyBundled(a,await response.blob());
        if(!checked.verified)throw Error('integrity '+a.path);
        if(img.naturalWidth!==a.width||img.naturalHeight!==a.height)throw Error('dimensions '+a.path);
        const canvas=new OffscreenCanvas(a.width,a.height), ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
        const pixels=ctx.getImageData(0,0,a.width,a.height).data;
        let clear=false;for(let i=3;i<pixels.length;i+=4){if(pixels[i]<255){clear=true;break;}}
        if(clear!==a.alpha)throw Error('alpha '+a.path);
      }
      return entries.length;
    },assets);
    assert.equal(fetchAudit,assets.length);
    const shotDir=process.env.TABLOH_SCREENSHOTS;
    if(shotDir) await fs.mkdir(shotDir,{recursive:true});
    const details=page.locator('#vehicle-detail-art');
    const startPaint=performance.now();
    for(const [vehicle,view] of pairs){
      await page.selectOption('#field-vehicle',vehicle);
      await page.selectOption('#field-view',view);
      for(const paint of ['red','blue','black','white']){
        await page.selectOption('#field-color',paint);
        await page.waitForFunction(color=>document.querySelector('#vehicle-detail-art').dataset.v3Paint===color,paint);
        const id=await details.getAttribute('data-v3-vehicle');
        assert.ok(id===vehicle||id===vehicle+'-'+view);
        if(shotDir) await details.screenshot({path:path.join(shotDir,id+'-'+paint+'.png'),animations:'disabled'});
      }
    }
    const paintLoopMs=Math.round(performance.now()-startPaint);
    await page.selectOption('#field-view','rear');
    assert.equal(await details.getAttribute('data-v3-vehicle'),null);
    assert.ok(await details.locator('path').count()>0);
    await page.selectOption('#field-vehicle','sedan');
    await page.selectOption('#field-view','side');
    await page.selectOption('#field-performance','performance');
    assert.equal(await details.getAttribute('data-v3-vehicle'),null);
    await page.selectOption('#field-performance','balanced');
    await page.selectOption('#field-display','amoled');
    assert.equal(await details.getAttribute('data-v3-vehicle'),null);
    await page.selectOption('#field-display','dark-blue');
    await page.selectOption('#field-clock','luxury');
    await page.waitForFunction(()=>document.querySelector('#clock').dataset.v3Clock==='luxury');
    assert.match(await page.locator('#clock svg').getAttribute('aria-label'),/12:45/);
    await page.selectOption('#field-background','mountain');
    assert.equal(await page.locator('#preview').getAttribute('data-v3-wall'),'mountain-sunset');
    await page.selectOption('#field-surface','drive');
    assert.match(await page.locator('#tachometer').getAttribute('aria-label'),/unavailable/);
    await page.locator('#technical-demo').check();
    assert.match(await page.locator('#tachometer').getAttribute('aria-label'),/2350|2,350/);
    let blocked;
    const maskBlocked=new Promise(resolve=>{blocked=resolve;});
    await page.route('**/production-assets/paint/hatchback-side.webp',async r=>{await r.abort();blocked();});
    await page.selectOption('#field-vehicle','hatchback');
    await page.selectOption('#field-view','side');
    await maskBlocked;
    assert.equal(await details.getAttribute('data-v3-vehicle'),null);
    assert.ok(await details.locator('path').count()>0);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({assetDecodes:fetchAudit,paintPairs:pairs.length*4,initialAppearanceMs,initialAssetRequests,paintLoopMs}));
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
