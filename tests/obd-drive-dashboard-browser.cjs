// Focused integration path using synthetic adapter responses, never a vehicle.
'use strict';

const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFile } = require('node:fs');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const root = resolve(__dirname, '..');
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = join(root, path);
    const type = file.endsWith('.js') ? 'application/javascript' :
      file.endsWith('.css') ? 'text/css' : 'text/html';
    readFile(file, (err, bytes) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': type });
      res.end(err ? 'missing' : bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.TABLOH_CHROMIUM_EXECUTABLE,
      headless: true,
      args: ['--no-sandbox']
    });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/tests/fixtures/functional-closure/obd.html');
    const find = id => page.locator('#' + id);
    const sensor = pid => page.locator('.obd-sensor-card[data-pid="' + pid + '"]');
    const button = name => page.getByRole('button', { name, exact: true });
    await page.getByText('Ready for manual connection', { exact: false }).last().waitFor();
    await page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open('3alTablohDB', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('vehicles', { keyPath: 'id' });
        request.result.createObjectStore('settings', { keyPath: 'id' });
      };
      request.onerror = reject;
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction(['vehicles', 'settings'], 'readwrite');
        tx.objectStore('vehicles').put({ id: 'obd-fixture', status: 'active' });
        tx.objectStore('vehicles').put({ id: 'other-vehicle', status: 'inactive' });
        tx.objectStore('settings').put({ id: 'activeVehicleId', value: 'obd-fixture' });
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = reject;
      };
    }));
    assert.equal(await page.evaluate(() => obdMock.connectCalls), 0);
    assert.equal(await sensor('04').isVisible(), false);
    await find('obdHost').fill('192.168.0.10');
    await find('obdConnect').click();
    await page.getByText('Wi-Fi TCP · Connected',{exact:true}).waitFor();
    await find('obdRead').click();
    await sensor('0C').getByText('2000 rpm').waitFor();
    assert.equal(await sensor('0D').getAttribute('data-quality'), 'live');
    await button('Detect vehicle sensors').click();
    await page.getByText('Advertised PIDs:', { exact: false }).waitFor();
    assert.equal(await sensor('04').isVisible(), true);
    await find('obdRead').click();
    await sensor('04').getByText('50.2 %').waitFor();
    await sensor('0B').getByText('101 kPa').waitFor();
    await button('Read advanced diagnostics').click();
    await find('obdDiagnosticReport').getByText('P0133', { exact: true }).first().waitFor();
    assert.equal(await find('obdDiagnosticReport').getByText('ON', { exact: true }).count(), 1);
    assert.equal(await page.getByRole('button', { name: /clear dtc/i }).count(), 0);
    assert.equal(await page.getByRole('combobox',{name:'Chart metric'}).locator('option[value="04"]').count(),1);
    await button('Save inspection').click();
    await page.getByText('Report saved to this vehicle’s history.').waitFor();
    await page.evaluate(()=>obdMock.storedReply='43 03 00');
    await button('Read advanced diagnostics').click();
    await find('obdDiagnosticReport').locator('dd').getByText('P0300',{exact:true}).waitFor();
    await button('Save inspection').click();
    await page.getByText('Report saved to this vehicle’s history.').waitFor();
    await page.getByText('Inspection history',{exact:true}).click();
    const list=page.locator('.obd-history-list');
    await list.getByRole('button',{name:'View report'}).first().click();
    await page.getByText('Newly reported: P0300',{exact:true}).waitFor();
    await page.getByText('No longer reported in this response: P0133',{exact:true}).waitFor();
    const local=await page.evaluate(async()=>{
     const db=await TablohActiveVehicle.open();
     try{
      const services=createTablohDataServices({database:()=>db,stores:['vehicles','settings'],now:()=>new Date().toISOString()});
      const backup=await services.snapshot();
      return {backupContains:backup.settings.some(row=>row.id.startsWith('obdInspection:')),
       sameCar:(await TablohObdProfiles.listInspections('obd-fixture')).length,otherCar:(await TablohObdProfiles.listInspections('other-vehicle')).length};
     }finally{db.close()}
    });
    assert.deepEqual(local,{backupContains:false,sameCar:2,otherCar:0});
    if (process.env.OBD_QA_SCREENSHOT) {
      await page.screenshot({ path: process.env.OBD_QA_SCREENSHOT, fullPage: true });
    }
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('tabloh-speed', { detail: { kmh: 30 } })));
    assert.equal(await button('Read advanced diagnostics').isVisible(), false);
    assert.equal(await page.getByText('Inspection history',{exact:true}).isVisible(),false);
    assert.equal(await find('obdConnect').isVisible(), false);
    assert.equal(await sensor('04').isVisible(), false);
    assert.equal(await sensor('0D').isVisible(), true);
    assert.equal(await find('obdDisconnect').isVisible(), true);
    const commands = await page.evaluate(() => obdMock.commands);
    assert.ok(commands.every(({ command, confirmed }) =>
      confirmed === undefined && /^(?:01[0-9A-F]{2}|020[25]00|020[CD]00|03|07|0A)$/.test(command)));
    await sensor('0C').getByText('Stale reading').waitFor({ timeout: 7000 });
    assert.equal(await sensor('0C').locator('strong').textContent(), '—');
    await find('obdDisconnect').click();
    await page.getByText('Wi-Fi TCP · Disconnected',{exact:true}).waitFor();
    assert.equal(await sensor('0C').getAttribute('data-quality'), 'disconnected');
    await page.reload();
    await page.getByText('Inspection history',{exact:true}).click();
    const history=page.locator('.obd-history-list');
    await history.getByRole('button',{name:'View report'}).nth(1).waitFor();
    page.once('dialog',dialog=>dialog.accept());
    await history.getByRole('button',{name:'Delete'}).first().click();
    await history.getByRole('button',{name:'View report'}).nth(1).waitFor({state:'detached'});
    assert.equal(await page.evaluate(async()=>(await TablohObdProfiles.listInspections('obd-fixture')).length),1);
    const cleanup=await page.evaluate(async()=>{
     const db=await TablohActiveVehicle.open();
     try{
      const services=createTablohDataServices({database:()=>db,stores:['vehicles','settings'],now:()=>new Date().toISOString()});
      const backup=await services.snapshot();
      await services.restore(backup,null,'fixture');
      const afterRestore=(await TablohObdProfiles.listInspections('obd-fixture')).length;
      await services.deleteVehicle('obd-fixture');
      const hasRecord=await new Promise((resolve,reject)=>{
       const req=db.transaction('settings').objectStore('settings').get('obdInspection:obd-fixture');
       req.onsuccess=()=>resolve(!!req.result);req.onerror=()=>reject(req.error);
      });
      return {afterRestore,hasRecord};
     }finally{db.close()}
    });
    assert.deepEqual(cleanup,{afterRestore:1,hasRecord:false});
    assert.deepEqual(errors, []);
    console.log('PASS OBD browser: no auto-connect, units and freshness, supported optional sensors, read-only DTC, while-moving safeguards, disconnect scrub, local per-vehicle inspection history, comparison and deletion');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
