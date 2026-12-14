'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1024,height:740},serviceWorkers:'block'});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'/diagnostics/index.html');
  await page.locator('#reference-profile-file').evaluate(node=>node.closest('details').open=true);
  const file=page.locator('#reference-profile-file'),query=page.locator('#reference-profile-search'),list=page.locator('#reference-profile-list bdi');
  const row=(sourceId,name,extra={})=>({sourceId,brand:'BMW',name,definitionCount:7,hasInit:false,status:'review-required',...extra});
  const choose=rows=>file.setInputFiles({name:'reference.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});
  await choose([row(1,'X10'),row(2,'X1 (diesel)'),row(3,'X1')]);
  await page.waitForFunction(()=>!document.getElementById('reference-profile-search').disabled);
  await query.fill('BMW X1');
  assert.deepEqual(await list.allTextContents(),['BMW — X1','BMW — X1 (diesel)','BMW — X10']);
  const inert=page.locator('#reference-profile-status');
  await choose([row(4,'X1',{command:'not executable'})]);
  await page.waitForFunction(()=>/غير صالح|Invalid file/.test(document.getElementById('reference-profile-status').textContent));
  assert.match(await inert.textContent(),/غير صالح|Invalid file/);
  assert.equal(await list.count(),3,'an invalid import must not replace the existing index');
  await page.locator('#reference-profile-clear').click();
  assert.equal(await list.count(),0);
  await page.reload();
  assert.ok(await query.isDisabled(),'reference index is not persisted');
  console.log('PASS packaged Smart OBD reference-only ordering, import validation, and no persistence');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
})().catch(err=>{console.error(err);process.exitCode=1});
