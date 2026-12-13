'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const project = path.resolve(__dirname, '..');
const bundled = path.join(project, 'dist-android');
const root = path.resolve(process.argv[2] || (fs.existsSync(bundled) ? bundled : project));
const runs = Number(process.env.TABLOH_REPLAY_RUNS || 5);
const mime = {'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server = http.createServer((request, response) => {
  const filename = path.resolve(root, '.' + new URL(request.url,'http://localhost').pathname);
  if (!filename.startsWith(root + path.sep)) return response.writeHead(404).end();
  fs.readFile(filename, (error, bytes) => response.writeHead(error ? 404 : 200, {'Content-Type': mime[path.extname(filename)] || 'application/octet-stream'}).end(bytes));
});
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');

async function replay(browser, base) {
  const context = await browser.newContext({ viewport: {width: 800, height: 480}, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({contentType: 'image/png', body: tile}));
    await page.addInitScript(() => {
      localStorage.setItem('3at-lang', 'en');
      localStorage.setItem('3al-tabloh:online-map-consent:v2', 'accepted');
      const log = window.replay = { resize: 0, pan: 0, tiles: 0, watches: 0, marker: 0, open: null, fix: null };
      navigator.geolocation.watchPosition = callback => {
        log.watches += 1;
        log.fix = (position, timestamp) => callback({ coords: { latitude: 30, longitude: position, accuracy: 8, heading: 90, speed: 14 }, timestamp });
        return 0;
      };
      navigator.geolocation.clearWatch = () => { log.fix = null; };
      document.addEventListener('DOMContentLoaded', () => {
        const originalMap = L.map;
        L.map = (element, ...args) => {
          const map = originalMap(element, ...args);
          if (element.classList.contains('tabloh-map')) {
            for (const [method, counter] of [['panTo','pan'], ['invalidateSize','resize']]) {
              const call = map[method];
              map[method] = function(...params) { log[counter]++; return call.apply(this, params); };
            }
          }
          return map;
        };
        const originalMarker = L.Marker.prototype.setLatLng;
        L.Marker.prototype.setLatLng = function(...args) {
          if (this._map?.getContainer().classList.contains('tabloh-map')) log.marker++;
          return originalMarker.apply(this, args);
        };
      });
    });
    await page.goto(base + '?mode=drive');
    await page.locator('.auto-stage').waitFor();
    const open = await page.evaluate(async () => {
      const start = performance.now();
      const observer = new MutationObserver(() => {
        if (document.querySelector('.tabloh-map .leaflet-tile-loaded')) {
          window.replay.open = performance.now() - start;observer.disconnect();
        }
      });
      observer.observe(document.getElementById('navigationPanel'), {subtree: true, childList: true, attributes: true, attributeFilter: ['class']});
      document.dispatchEvent(new CustomEvent('tabloh-open-navigation-map'));
      return start;
    });
    assert.ok(open > 0);
    await page.waitForFunction(() => window.replay.open !== null);
    const nav = page.locator('#navigationPanel');
    await nav.locator('.tabloh-map-recenter').click({force: true});
    await page.waitForFunction(() => !!window.replay.fix);
    await page.evaluate(() => window.replay.fix(31.21, Date.now() - 800));
    await nav.locator('.tabloh-map-back').click({force: true});
    await page.waitForFunction(() => !document.getElementById('navigationPanel').open);
    await page.waitForTimeout(100);
    const stats = await page.evaluate(async () => {
      const log = window.replay;
      const panBefore = log.pan, resizeBefore = log.resize, markerBefore = log.marker;
      for (let i = 1; i <= 6; i++) {
        log.fix(31.21 + i * .0005, Date.now());
        await new Promise(resolve => setTimeout(resolve, 170));
      }
      await new Promise(resolve => setTimeout(resolve, 950));
      const target = document.querySelector('.precision-ui .nav-compass');
      let routeRebuilt = 0;
      const observer = new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          if (node.nodeType === 1 && node.classList.contains('drive-route-line')) routeRebuilt++;
        }
      });
      observer.observe(target, {childList: true});
      const points = Array.from({length: 192}, (_, i) => ({lat: 30 + Math.sin(i/15)*.003, lon: 31 + i*.0002}));
      const start = performance.now();
      for (let i = 0; i < 120; i++) {
        window.dispatchEvent(new CustomEvent('tabloh-drive-navigation-summary', {detail: {phase:'guidance', points, turnDirection:'right', instruction:'Turn right', distanceLabel: i + ' m'}}));
      }
      const summaryMs = performance.now() - start;
      await Promise.resolve();
      observer.disconnect();
      return {tileVisibleMs: log.open, hiddenPan: log.pan - panBefore, hiddenResize: log.resize - resizeBefore, hiddenMarker: log.marker - markerBefore, routeRebuilt, summaryMs, browserWatches: log.watches};
    });
    assert.deepEqual(errors, []);
    return stats;
  } finally {
    await context.close();
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.TABLOH_CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
    const result = [];
    for (let i = 0; i < runs; i++) result.push(await replay(browser, 'http://127.0.0.1:' + server.address().port + '/cockpit/index.html'));
    console.log(JSON.stringify({browser: browser.version(), runs: result}, null, 2));
    if (process.env.TABLOH_REPLAY_BASELINE !== '1') for (const run of result) {
      assert.equal(run.hiddenPan, 0, 'the inactive map must stop panning');
      assert.equal(run.hiddenMarker, 0, 'the inactive map must stop animating its marker');
      assert.equal(run.routeRebuilt, 1, 'the same route must reuse its existing geometry');
      assert.equal(run.browserWatches, 1, 'closing the map must keep the existing guidance location stream');
    }
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
