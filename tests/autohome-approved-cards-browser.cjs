'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const host='https://cards.test',asset=name=>readFileSync(path.resolve(__dirname,'../assets',name),'utf8');
const width=width=>({width,height:Math.round(width*.75)});
const scriptFiles=['adhan-4.4.6.umd.min.js','autohome-prayer-card.js','autohome-weather-card.js'];
const styleFiles=['autohome-prayer-card.css','autohome-weather-card.css'];
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try {
  for(const lang of ['ar','en']){
   const page=await b.newPage({viewport:width(900)}),errs=[];page.on('pageerror',e=>errs.push(e.message));
   const pathFiles=[...scriptFiles,...styleFiles];
   await page.route(host+'/**',route=>{
    const name=new URL(route.request().url()).pathname.slice(1);
    if(pathFiles.includes(name))return route.fulfill({body:asset(name),contentType:scriptFiles.includes(name)?'text/javascript':'text/css'});
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><meta charset=utf-8>'+styleFiles.map(n=>'<link rel=stylesheet href="'+n+'">').join('')+
    '<style>.slot{container:autohome-card/size;width:360px;height:132px}.slot>article{height:100%;width:100%}</style><body><div class=slot id=pray><article></article></div><div class=slot id=weather><article></article></div>'+
    scriptFiles.map(n=>'<script src="'+n+'"></script>').join('')+'<script>TablohAutoHomeCards.prayer(document.querySelector("#pray>article"));TablohAutoHomeCards.weather(document.querySelector("#weather>article"))</script>'});
   });
   await page.route('https://api.open-meteo.com/**',route=>route.fulfill({headers:{'access-control-allow-origin':'*'},json:{timezone:'Africa/Cairo',current:{time:'2026-12-08T14:00',temperature_2m:24,weather_code:2,is_day:1},daily:{time:['2026-12-08'],temperature_2m_max:[26],temperature_2m_min:[17]}}}));
   await page.clock.setFixedTime(new Date('2026-12-08T12:00:00Z'));
   await page.addInitScript(()=>{
    localStorage.setItem('3al-tabloh:autohome:prayer-place:v1',JSON.stringify({kind:'city',id:'damanhur'}));
    localStorage.setItem('3al-tabloh:autohome:weather:location:v1',JSON.stringify({city:'cairo'}));
   });
   await page.goto(host);
   const prayer=page.locator('#pray .prayer-times'),wx=page.locator('#weather article');
   await wx.locator('.ah-weather-icon[data-kind=partly-day] .weather-cloud').waitFor();
   assert.equal(await prayer.locator('li:visible').count(),5);
   assert.equal(await prayer.locator('.prayer-next').count(),1);
   assert.equal(await prayer.evaluate(e=>new Set(Array.from(e.children).map(node=>node.getBoundingClientRect().top)).size),1);
   const [city,icon,measure]=await Promise.all(['.ah-weather-info','.ah-weather-icon','.ah-weather-measure'].map(s=>wx.locator(s).boundingBox()));
   assert.ok(lang==='ar'?measure.x<icon.x&&icon.x<city.x:city.x<icon.x&&icon.x<measure.x);
   assert.match(await wx.locator('.ah-weather-now').textContent(),/24|٢٤/);
   assert.equal(await wx.getByText('Open-Meteo').isVisible(),true);
   await page.locator('#pray').evaluate(e=>{e.style.width='214px';e.style.height='215px'});
   assert.equal(await prayer.evaluate(e=>new Set(Array.from(e.children).map(node=>node.getBoundingClientRect().top)).size),5);
   await page.locator('#pray').evaluate(e=>{e.style.width='146px';e.style.height='82px'});
   assert.equal(await prayer.isVisible(),false);
   const summary=page.locator('#pray .prayer-summary');
   await summary.click();
   const details=page.locator('.prayer-full[open]');
   assert.equal(await details.locator('.prayer-time:visible').count(),5);
   await details.locator('button').click();
   await page.locator('#pray .prayer-choose').click();
   const editor=page.locator('.autohome-prayer-settings[open]');
   assert.equal(await editor.locator('optgroup').count(),27);
   await editor.locator('select').selectOption('kafr-el-sheikh');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('3al-tabloh:autohome:prayer-place:v1')).id),'kafr-el-sheikh');
   await page.evaluate(()=>document.body.dataset.drivingSafety='active');
   await summary.click();
   assert.equal(await details.count(),0);
   assert.deepEqual(errs,[]);
   await page.close();
  }
  console.log('PASS responsive prayer and weather: live-source parts, RTL/LTR order, compact details and prayer city editor');
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
