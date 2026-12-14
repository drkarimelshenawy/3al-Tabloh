'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

(async () => {
  const root = path.resolve(__dirname, '..', fs.existsSync(path.join(__dirname, '../dist-android/cockpit/index.html')) ? 'dist-android' : '.');
  const mime = {'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
  const server = http.createServer((req,res) => {
    const f = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!f.startsWith(root + path.sep)) return res.writeHead(404).end();
    fs.readFile(f, (e,b) => res.writeHead(e?404:200, {'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(e?'Not found':b));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
    for (const [width,height,lang] of [[320,690,'ar'],[390,844,'ar'],[390,844,'en'],[800,480,'en']]) {
      const page = await browser.newPage({viewport:{width,height}});
      const label = width+'x'+height+' '+lang;
      await page.route('**/*', r => r.request().url().startsWith('http://127.0.0.1:') ? r.continue() : r.abort());
      await page.addInitScript(lang => {
        localStorage.setItem('3at-lang',lang);
        localStorage.setItem('3al-tabloh:pro-layout:v1',JSON.stringify({selected:'focus',profiles:{}}));
      },lang);
      await page.goto('http://127.0.0.1:'+server.address().port+'/cockpit/index.html?mode=drive');
      await page.locator('body[data-pro-layout=focus]').waitFor();
      const dock = page.locator('.auto-dock');
      const gear = dock.locator('[data-auto-action=settings]');
      await gear.waitFor({state:'attached'});
      const bounds = await gear.boundingBox();
      assert.ok(bounds && bounds.width>=44 && bounds.height>=44 && bounds.x>=0 && bounds.y>=0 && bounds.x+bounds.width<=width+1 && bounds.y+bounds.height<=height+1, label+': settings must stay reachable in Focus');
      assert.equal(await dock.locator('[data-auto-action=launcher]').isVisible(),true,label+': Keep existing Home entry');
      assert.equal(await dock.locator('[data-auto-action=apps]').isVisible(),false,label+': Keep Focus minimal');
      await gear.click();
      const panel = page.locator('#driveLauncherPanel');
      await panel.locator('[data-settings-section=theme]').click();
      const themes = page.locator('#cockpit-settings-drive-theme');
      await themes.locator('[data-cockpit-choice=theme]').first().waitFor({state:'visible'});
      assert.equal(await panel.evaluate(el=>el.open),true,label+': Use existing settings owner');
      await page.evaluate(()=>{document.body.dataset.drivingSafety='active'});
      await themes.locator('[data-cockpit-choice=theme]').first().click({timeout:2000});
      assert.equal(await page.locator('.cockpit-preview-save:visible').count(),0,label+': Active safety must not open Apply');
      process.stdout.write('PASS Focus settings and safety '+label+'\n');
      await page.close();
    }
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
