'use strict';
const {createHash}=require('node:crypto');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),http=require('node:http'),path=require('node:path');
const stageWeather=page=>page.locator('.auto-stage > [data-reference-card=weather]');
const root=path.resolve(process.env.TABLOH_TEST_SITE||'dist-android');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!f.startsWith(root+path.sep))return res.writeHead(404).end();
 try{const b=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(b)}catch{res.writeHead(404).end()}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox']});
  const {referenceLayouts}=require('../cockpit/pro-autohome-layout.js');
  const paperOverride=process.env.TABLOH_PAPER_CASE||'';
  const paperTheme=process.env.TABLOH_PAPER_THEME||'app-carmate';
  const clockFixture=process.env.TABLOH_CLOCK_FIXTURE==='1';
  const prayerFixture=process.env.TABLOH_PRAYER_FIXTURE==='1';
  const weatherFixture=process.env.TABLOH_WEATHER_FIXTURE||'';
  assert.match(weatherFixture,/^(?:fresh|expired|unset)?$/);
  const cases=[[320,700,'ar'],[541,902,'ar'],[810,398,'ar'],[1152,634,'en']].map(([w,h,lang])=>({w,h,lang,theme:'app-carmate',mini:false,checkExpiry:w===320}));
  for(const key of Object.keys(referenceLayouts).filter(key=>key!=='cm-app-carmate')){
   cases.push({w:541,h:902,lang:'ar',theme:key.slice(3),mini:true},{w:810,h:398,lang:'ar',theme:key.slice(3),mini:false});
  }
  if(paperOverride){assert.match(paperOverride,/^(personal|performance|amoled)$/);assert.ok(referenceLayouts['cm-'+paperTheme]);cases.splice(0,cases.length,{...cases[process.env.TABLOH_PAPER_WIDE==='1'?2:1],theme:paperTheme});}
  const clockTheme=process.env.TABLOH_CARMATE_THEME||'app-carmate';
  if(clockFixture){
   if(clockTheme==='app-carmate')cases.splice(0,cases.length,{...cases[0],checkExpiry:false},{...cases[3]});
   else{
    assert.ok(['app-cockpit','summit','app-ice','app-ivory','alpine','signal','app-ruby','lagoon'].includes(clockTheme));
    const wideCase={...cases[2],lang:'en',theme:clockTheme};
    const tallCase={...cases[1],theme:clockTheme};
    cases.splice(0,cases.length,...(clockTheme==='alpine'?[tallCase]:['app-ice','app-ivory','signal','app-ruby'].includes(clockTheme)?[tallCase,wideCase]:[wideCase]));
   }
  }
  if(prayerFixture){
   const theme=process.env.TABLOH_CARMATE_THEME||'app-carmate';
   assert.ok(referenceLayouts['cm-'+theme]);
   cases.splice(0,cases.length,{...cases[1],theme},{...cases[2],theme});
  }
  if(weatherFixture){
   const theme=process.env.TABLOH_CARMATE_THEME||'app-carmate';
   assert.ok(referenceLayouts['cm-'+theme]);
   cases.splice(0,cases.length,{...cases[1],theme},{...cases[2],theme});
  }
  const onlyTheme=process.env.TABLOH_CARMATE_THEME||'';
  if(onlyTheme){
   assert.ok(referenceLayouts['cm-'+onlyTheme]);
   const matching=cases.filter(c=>c.theme===onlyTheme);
   assert.ok(matching.length,'the selected theme has browser fixtures');
   cases.splice(0,cases.length,...matching);
  }
  const part=Number(process.env.TABLOH_TEST_PART||0),parts=Number(process.env.TABLOH_TEST_PARTS||1);
  assert.ok(Number.isSafeInteger(part)&&Number.isSafeInteger(parts)&&part>=0&&part<parts);
  for(const {w,h,lang,theme,mini,checkExpiry} of cases.filter((_,i)=>i%parts===part)){
   const config=referenceLayouts['cm-'+theme][w<h?'tall':'wide'];
   const matchingImages=process.env.TABLOH_MATCH_CARMATE==='1';
   const display=paperOverride==='amoled'?'amoled':matchingImages&&['alpine','app-ice','app-ivory','light','mint','pearl','terracotta'].includes(theme)?'light':'dark-blue';
   const page=await browser.newPage({viewport:{width:w,height:h},serviceWorkers:'block',reducedMotion:'reduce',timezoneId:'Africa/Cairo'});
   if(matchingImages||weatherFixture)await page.clock.setFixedTime(new Date(w<h?'2026-12-06T15:16:00Z':'2026-12-06T15:15:00Z'));
   page.setDefaultTimeout(7000);
   let weatherRequests=0;
   await page.route('**/*', req=>{
    const url=req.request().url();
    if(url.includes('open-meteo'))weatherRequests++;
    return url.startsWith(origin)?req.continue():req.abort();
   });
   await page.addInitScript(({lang,theme,mini,display,matchingImages,paperOverride,prayerFixture,clockFixture,weatherFixture})=>{
    localStorage.setItem('3at-lang',lang);
    localStorage.setItem('3al-tabloh:cockpit:guide:v1:autohome','done');
    if(weatherFixture!=='unset')localStorage.setItem('3al-tabloh:autohome:weather:location:v1',JSON.stringify({city:'cairo'}));
    if(weatherFixture==='fresh'||weatherFixture==='expired'){
     const freshness=weatherFixture==='fresh'?5:181;
     localStorage.setItem('3al-tabloh:autohome:weather:cache:v1',JSON.stringify({
      key:'cairo',zone:'Africa/Cairo',day:'2026-12-06',modelTime:weatherFixture==='fresh'?'2026-12-06T17:15':'2026-12-06T14:00',
      fetchedAt:Date.now()-freshness*60e3,temp:21,max:25,min:16,code:0,isDay:true
     }));
    }
    if(prayerFixture)localStorage.setItem('3al-tabloh:autohome:prayer-place:v1',JSON.stringify({kind:'city',id:'cairo'}));
    if(mini)localStorage.setItem('3al-tabloh:autohome:pro-mini-map:v1','yes');
    const profile={version:1,surface:'autohome',theme:'cm-'+theme,display,layout:'carmate',date:matchingImages||clockFixture,clock:clockFixture?'dual':'digital',seconds:clockFixture,clockFormat:clockFixture?'12':'24',digits:clockFixture&&lang==='ar'?'arabic':'western',background:paperOverride==='personal'?'personal':'none',performance:paperOverride==='performance'?'performance':'balanced'};
    localStorage.setItem('3al-tabloh:appearance-active:v1',JSON.stringify({version:1,surfaces:{autohome:profile}}));
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',isPluginAvailable:()=>false,Plugins:{}};
   },{lang,theme,mini,display,matchingImages,paperOverride,prayerFixture,clockFixture,weatherFixture});
   await page.goto(origin+'/cockpit/index.html?mode=autohome');
   await page.locator('body[data-pro-home-layout=carmate]').waitFor();
   const names=['.precision-home-clock','.auto-vehicle','.auto-media','[data-reference-card=weather]','[data-reference-card=prayer]',mini?'.auto-nav':'.pro-home-open-map','.ah-reference-shortcuts'];
   await page.locator('.auto-stage[data-cm-grid]').waitFor();
   for(const name of names)await page.locator('.auto-stage > '+name).waitFor();
   if(process.env.TABLOH_CARMATE_CAPTURES){
    const out=process.env.TABLOH_CARMATE_CAPTURES;
    await fs.mkdir(out,{recursive:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('.auto-stage[data-cm-grid]').screenshot({path:path.join(out,theme+'-'+w+'-'+h+'-'+lang+'-initial.png'),animations:'disabled'});
   }
   // Snapshot all geometry in one actual frame; independently sampled boxes
   // could span the RTL font loading or responsive layout's settling frame.
   const boxes=await page.evaluate(async names=>{
    await document.fonts.ready;
    return new Promise(resolve=>requestAnimationFrame(()=>resolve(names.map(name=>{
     const {x,y,width,height}=document.querySelector('.auto-stage > '+name).getBoundingClientRect();
     return {x,y,width,height};
    }))));
   },names);
   boxes.forEach((b,i)=>assert.ok(b.width>=44&&b.height>=44,names[i]+' unavailable or too small '+JSON.stringify(b)));
   for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const [a,b]=[boxes[i],boxes[j]];
    assert.ok(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)<=1||Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)<=1,names[i]+' overlaps '+names[j]+JSON.stringify([a,b]));
   }
   assert.equal(await page.locator('[data-reference-card=prayer] .autohome-prayer-card').count(),1);
   const clock=page.locator('.precision-home-clock');
   if((w>h&&['app-cockpit','summit'].includes(theme))||['app-ice','app-ivory','signal','app-ruby'].includes(theme)||(w<h&&theme==='alpine')){
    const sizes=await clock.evaluate(el=>{
     const digital=el.querySelector('#time'),analog=el.querySelector('.pro-home-analog');
     return {text:digital.textContent,client:digital.clientWidth,scroll:digital.scrollWidth,digital:digital.getBoundingClientRect().x,analog:analog.getBoundingClientRect().x};
    });
    assert.ok(sizes.client>0&&sizes.scroll<=sizes.client+1,'the reference digital time must not cut off: '+JSON.stringify(sizes));
    assert.ok(theme==='summit'?sizes.digital>sizes.analog:sizes.digital<sizes.analog,'keep the analog face on its reference side');
   }
   const stage=page.locator('.auto-stage[data-cm-grid]');
   const metrics=await stage.evaluate(e=>({cols:getComputedStyle(e).gridTemplateColumns.split(/\s+/).map(parseFloat),width:e.clientWidth,scroll:e.scrollWidth}));
   assert.equal(metrics.cols.length,12,'reference tracks may not fall into implicit columns');
   assert.ok(metrics.cols.every(w=>w>0),'reference tracks cannot collapse into implicit zero-width columns');
   if(theme==='aurora'){
    const columns=w>h?[78.5,78.5,78.5,78.5,9,93,93,8,70.75,70.75,70.75,70.75]:[52,52,52,52,52,11,43.333333333,43.333333333,43.333333333,43.333333333,43.333333333,43.333333333];
    const rows=w>h?[73.5,73.5,8,12,9,10,8,15.5,15.5,9,31,31]:[78,78,78,11,83,83,11,100,100,11,83.5,83.5];
    const actualRows=await stage.evaluate(e=>getComputedStyle(e).gridTemplateRows.split(/\s+/).map(parseFloat));
    for(const [actual,expected] of [[metrics.cols,columns],[actualRows,rows]]){
     assert.equal(actual.length,12,'Aurora uses twelve explicit tracks including spacer tracks');
     const a=actual.reduce((x,y)=>x+y,0),b=expected.reduce((x,y)=>x+y,0);
     actual.forEach((v,i)=>assert.ok(Math.abs(v/a-expected[i]/b)<.002,'Aurora measured track '+i+' differs'));
    }
   }else if(w>h&&['app-cockpit','summit','app-ivory','signal','app-ruby'].includes(theme)){
    const groups=theme==='summit'?[4,4,4]:[3,5,4], expectedShare={'app-cockpit':.205,summit:.257,'app-ivory':.280,signal:.202,'app-ruby':.202}[theme];
    const total=metrics.cols.reduce((x,y)=>x+y,0);
    const left=metrics.cols.slice(0,groups[0]).reduce((x,y)=>x+y,0)/total;
    assert.ok(Math.abs(left-expectedShare)<.01,theme+' must match the reference utility bay width: '+left);
    for(let i=0,start=0;i<groups.length;start+=groups[i++]){
     const band=metrics.cols.slice(start,start+groups[i]);
     assert.ok(Math.max(...band)-Math.min(...band)<1,theme+' bay uses explicit proportional tracks');
    }
   }else assert.ok(Math.max(...metrics.cols)-Math.min(...metrics.cols)<1,
    theme+' must have twelve equally sized tracks, not six overridden plus implicit ones: '+metrics.cols.join(','));
   assert.equal(await stage.getAttribute('data-cm-paper'),['personal','performance'].includes(paperOverride)?null:'');
   const surfacePaper=await stage.evaluate(el=>{
    const visual=getComputedStyle(el,'::before');return {display:visual.display,image:visual.backgroundImage};
   });
   if(paperOverride==='amoled')assert.equal(surfacePaper.display,'none');
   if(theme==='aurora'&&display==='dark-blue'&&!paperOverride){
    assert.match(surfacePaper.image,/carmate-aurora-paper\.svg/);
    const gap=await stage.evaluate(e=>getComputedStyle(e).gap);
    assert.equal(gap,'0px','Aurora spacer tracks already contain the gaps');
   }else if(theme==='ocean'&&display==='dark-blue'&&!paperOverride){
    assert.match(surfacePaper.image,/carmate-ocean-paper\.svg/,'Ocean loads the built-in local shoreline');
    const radius=await stage.locator(':scope > .auto-media').evaluate(el=>parseFloat(getComputedStyle(el).borderTopLeftRadius));
    assert.ok(radius>=30,'Ocean slots use the rounded reference profile');
   }else{
    assert.doesNotMatch(surfacePaper.image,/carmate-(?:ocean|aurora)-paper\.svg/,'personal, performance and AMOLED keep their original paper behavior');
    if(!paperOverride)assert.ok(surfacePaper.image.includes('radial-gradient(')&&!surfacePaper.image.includes('url('),'other themes keep their own procedural paper');
   }
   if(w>h&&['app-cockpit','summit'].includes(theme)){
    const paint=theme==='app-cockpit'?/rgb\(209, 109, 72\)/:/rgb\(117, 141, 193\)/;
    if(!paperOverride&&display==='dark-blue')assert.match(surfacePaper.image,paint);
    else assert.doesNotMatch(surfacePaper.image,paint,'theme paper must not replace personal, performance or AMOLED');
   }
   if(['signal','app-ruby'].includes(theme)){
    const gauge=await stage.locator('.pro-home-reference-speed').evaluate(el=>{
     const tick=getComputedStyle(el,'::after'), ink=el.querySelector('strong').getBoundingClientRect();
     return {ticks:tick.backgroundImage,transform:tick.transform,valueBelow:ink.top>=el.getBoundingClientRect().top+parseFloat(tick.top)+parseFloat(tick.height)-1};
    });
    assert.match(gauge.ticks,/repeating-linear-gradient/);
    assert.notEqual(gauge.transform,'none','Signal uses the slanted reference segments');
    assert.ok(gauge.valueBelow,'the live number must not overlap the decorative segments');
   }
   if(theme==='app-ice'){
    if(!paperOverride&&display==='light')assert.match(surfacePaper.image,/rgb\(146, 168, 207\)/);
    else assert.doesNotMatch(surfacePaper.image,/rgb\(146, 168, 207\)/,'Ice retains a personal, performance or AMOLED background');
    if(w<h){
     const height=await stage.evaluate(e=>e.clientHeight);
     assert.ok(boxes[0].height/height>=.26&&boxes[0].height/height<.29,'Ice top band follows the tall reference: '+JSON.stringify([boxes[0],height,boxes[0].height/height]));
    }
   }
   if(theme==='alpine'){
    if(w<h){
     const height=await stage.evaluate(e=>e.clientHeight);
     assert.ok(boxes[0].height/height>=.26&&boxes[0].height/height<.29,'Alpine keeps the tall top band of its original');
    }
   }
   if(['app-ivory','lagoon'].includes(theme)){
    const color=theme==='app-ivory'?/rgb\(108, 130, 83\)/:/rgb\(153, 180, 199\)/;
    if(!paperOverride&&display===(theme==='app-ivory'?'light':'dark-blue'))assert.match(surfacePaper.image,color);
    else assert.doesNotMatch(surfacePaper.image,color,'new default paper does not alter personal, performance, or AMOLED choices');
   }
   if(theme==='ocean'&&w<h){
    const height=await stage.evaluate(e=>e.clientHeight);
    assert.ok(boxes[2].height/height>=.26&&boxes[2].height/height<.29,'Ocean top band should occupy about 27%');
    assert.ok(boxes[0].height/height>=.16&&boxes[0].height/height<.21,'Ocean clock belongs to the shorter third band');
   }

   if(['stone','app-ivory'].includes(theme)){
    if(w<h){
     for(const [a,b] of (theme==='stone'?[[0,4],[3,5],[1,2]]:[[0,4],[3,5],[1,6]])){
      assert.ok(Math.abs(boxes[a].y-boxes[b].y)<=1&&Math.abs(boxes[a].height-boxes[b].height)<=1,
        theme+' uses equal-height portrait pairs '+JSON.stringify([a,b,boxes[a],boxes[b]]));
     }
    }
    if(theme==='stone'&&w<h&&mini){
     assert.ok(await stage.locator('.auto-nav header').isVisible(),'the real map header is visible in the Stone portrait mini-map');
     const titleWhenLive=await stage.locator('.auto-nav').evaluate(nav=>{
      const map=nav.querySelector('.nav-compass'),prior=map.getAttribute('data-live-map');
      try{map.setAttribute('data-live-map','true');return getComputedStyle(nav.querySelector('header')).display}
      finally{if(prior===null)map.removeAttribute('data-live-map');else map.setAttribute('data-live-map',prior)}
     });
     assert.equal(titleWhenLive,'none','the inactive card heading must not cover an active map');
    }
    if(theme==='stone'&&!paperOverride&&display==='dark-blue'){
     assert.match(surfacePaper.image,/rgb\(211, 162, 106\)/,'built-in Stone keeps the amber and slate paper');
    }else assert.doesNotMatch(surfacePaper.image,/rgb\(211, 162, 106\)/);
   }

   if(theme==='pitlane'){
    if(display==='dark-blue'&&!paperOverride){
     const material=await stage.locator(':scope > .auto-media').evaluate(el=>{
      const c=getComputedStyle(el);
      return {radius:parseFloat(c.borderTopLeftRadius),fill:c.backgroundImage};
     });
     assert.ok(material.radius<=6,'Pitlane uses the low-radius reference tile shape');
     assert.match(material.fill,/rgba\(37, 49, 49,/,'Pitlane uses its own smoky panel instead of a shared teal surface');
    }
    if(paperOverride)assert.doesNotMatch(surfacePaper.image,/rgb\(67, 63, 105\)/,'Pitlane paper must not override personal, performance or AMOLED');
    if(w<h){
     const height=await stage.evaluate(e=>e.clientHeight);
     assert.ok(boxes[1].height/height>.30&&boxes[1].height/height<.35,'Pitlane starts with the tall vehicle band');
     assert.ok(boxes[0].height/height>=.16&&boxes[0].height/height<.21,'Pitlane has the reference short clock band');
    }
   }

   const matte={
    'dark-blue':{'app-lime':'#181c18','app-silver':'#151517','app-emerald':'#102321','dark':'#111b2e','app-violet':'#18232f','app-rose':'#231e2c','signal':'#31191f','app-copper':'#231e1c','app-amber':'#2a1b11'},
    'light':{'alpine':'#e7f0f6','mint':'#d8e8df','light':'#e5e6d9','app-ivory':'#f3f5f6'},
   }[display]?.[theme];
   const palette=await stage.evaluate(el=>{
    const st=getComputedStyle(el),bodyStyle=getComputedStyle(document.body);
    const visible=getComputedStyle(el.querySelector('.ah-reference-shortcuts'));
    return {matte:st.getPropertyValue('--cm-matte').trim(),surface:visible.backgroundColor,edge:st.getPropertyValue('--p7-edge').trim(),rootEdge:bodyStyle.getPropertyValue('--p7-edge').trim()};
   });
   if(matte&&!paperOverride){
    assert.equal(palette.matte,matte);
    const rgb=matte.slice(1).match(/../g).map(channel=>parseInt(channel,16)).join(', ');
    assert.equal(palette.surface,'rgb('+rgb+')','shortcut surface uses the rendered matte token');
    assert.equal(palette.edge,palette.rootEdge,'interactive controls retain their border token');
   }else assert.equal(palette.matte,'');

   if(w<h&&theme==='summit'){
    const hgt=await stage.evaluate(el=>el.clientHeight);
    assert.ok(boxes[6].height/hgt>.18&&boxes[6].height/hgt<.24,'the bottom bay matches its reference weight');
   }
   if(theme==='app-carmate'&&w<h){
    const height=await stage.evaluate(e=>e.clientHeight);
    assert.ok(boxes[0].height/height>.15&&boxes[0].height/height<.21,'default portrait uses the reference short header');
   }
   assert.ok(metrics.scroll<=metrics.width+1,'reference tracks must fit the stage '+JSON.stringify(metrics));
   for(const [i,selector] of ['.precision-home-clock','[data-reference-card=weather]','[data-reference-card=prayer]','.auto-vehicle',mini?'.auto-nav':'.pro-home-open-map','.auto-media','.ah-reference-shortcuts'].entries()){
    assert.equal(await stage.locator(':scope > '+selector).evaluate(el=>getComputedStyle(el).gridArea.replaceAll(' ','')),config[i],theme+' position '+selector);
   }
   assert.ok(await clock.locator('.pro-home-analog').isVisible());
   assert.ok(await clock.locator('#time').isVisible(),'mini analog and digital time are both visible');
   for(const clockPart of ['.pro-home-analog','#time']){
    const [card,part]=await Promise.all([clock.boundingBox(),clock.locator(clockPart).boundingBox()]);
    assert.ok(part&&card&&part.x>=card.x-1&&part.x+part.width<=card.x+card.width+1,theme+' clock face must remain inside its card');
   }

   if(theme==='lagoon'&&w>h&&!paperOverride){
    const [analogue,digital,date]=await Promise.all(['.pro-home-analog','#time','#today'].map(x=>clock.locator(x).boundingBox()));
    assert.ok(analogue&&digital&&analogue.x+analogue.width<=digital.x+1,'Lagoon puts the analogue face beside the digital time');
    if(date)assert.ok(date.y>=digital.y+digital.height-1,'Lagoon keeps the date below the digital time');
    const map=page.locator('.pro-home-open-map');
    if(await map.isVisible()){
     const [tile,action]=await Promise.all([map.boundingBox(),map.locator('.pro-home-map-cta').boundingBox()]);
     assert.ok(action?.height>=44&&action.width>=tile.width*.6,'Lagoon map action legible at short heights');
    }
   }

   if(clockFixture){
    const secondary=clock.locator('.pro-home-secondary-clock');
    assert.ok(await secondary.isVisible());
    assert.match(await secondary.textContent(),/^UTC /);
    for(const part of ['#time','.pro-home-secondary-clock']){
     const rect=await clock.locator(part).evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));
     assert.ok(rect.width>=rect.scroll-1,lang+' seconds and time format are not truncated: '+JSON.stringify(rect));
    }
   }

   assert.equal(await page.locator('article[data-reference-card=weather].ah-weather').count(),1);
   const weatherButton=await page.locator('[data-reference-card=weather] .ah-weather-settings').boundingBox();
   const prayerButton=await page.locator('[data-reference-card=prayer] .prayer-choose').boundingBox();
   assert.ok(weatherButton?.height>=44&&prayerButton?.height>=44,'compact cards preserve usable settings');
   const weather=stageWeather(page);
   if(weatherFixture){
    const main=weather.locator('.ah-weather-main'),empty=weather.locator('.ah-weather-empty');
    assert.equal(await main.isVisible(),weatherFixture==='fresh');
    assert.equal(await empty.isVisible(),weatherFixture!=='fresh');
    if(weatherFixture==='expired')assert.match(await empty.textContent(),/البيانات منتهية/);
    if(weatherFixture==='unset')assert.match(await empty.textContent(),/اختار مدينة/);
    if(weatherFixture==='fresh')assert.match(await main.locator('.ah-weather-now').textContent(),/٢١°/);
    const control=weather.getByRole('button',{name:'اختيار موقع الطقس'});
    const [tile,btn]=await Promise.all([weather.boundingBox(),control.boundingBox()]);
    assert.ok(btn&&tile&&btn.width>=44&&btn.height>=44&&btn.x>=tile.x-1&&btn.y>=tile.y-1&&
      btn.x+btn.width<=tile.x+tile.width+1&&btn.y+btn.height<=tile.y+tile.height+1);
    await control.focus();await page.keyboard.press('Enter');
    const dialog=page.locator('.ah-weather-dialog[open]');
    await dialog.waitFor();
    assert.equal(await dialog.locator('select').inputValue(),weatherFixture==='unset'?'':'cairo');
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   }
   if(mini){
    const emptyMap=page.locator('.auto-nav .nav-compass:not([data-live-map=true])');
    if(await emptyMap.count())assert.ok(!await emptyMap.locator(':scope > svg:not(.drive-route-line)').isVisible(),'an inactive map must not present the decorative locator as live');
   }
   if(!mini){
    const map=stage.locator('.pro-home-open-map');
    const label=lang==='ar'?'عرض الخريطة':'Open map';
    assert.equal(await map.getAttribute('aria-label'),label);
    const target=await map.boundingBox();
    assert.ok(target&&target.width>=44&&target.height>=44,'the whole tile is the existing map action');
    if(theme==='app-carmate'){
     const [heading,status,action]=await Promise.all(['.pro-home-map-title','.pro-home-map-status','.pro-home-map-cta'].map(sel=>map.locator(sel).boundingBox()));
     assert.ok(heading&&status&&action&&heading.y+heading.height<=status.y+1&&status.y+status.height<action.y,
      'map caption belongs just below the heading and the action stays at the bottom');
     assert.equal(await map.locator('.pro-home-map-cta svg').getAttribute('aria-hidden'),'true');
     assert.ok(await map.locator('.pro-home-map-cta svg').isVisible());
    }
    for(const sel of ['.pro-home-map-title','.pro-home-map-status','.pro-home-map-cta']){
     const [tile,text]=await Promise.all([map.boundingBox(),map.locator(sel).boundingBox()]);
     assert.ok(tile&&text&&text.y>=tile.y&&text.y+text.height<=tile.y+tile.height+1,theme+' '+sel+' fits '+JSON.stringify([tile,text]));
    }
   }
   const prayer=stage.locator('[data-reference-card=prayer]');
   if(prayerFixture){
    const next=prayer.locator('.prayer-summary');
    assert.ok(await next.isVisible()&&(await next.boundingBox()).height>=44);
    assert.match(await next.locator('time').getAttribute('datetime'),/^\d{4}-\d{2}-\d{2}T/);
    assert.equal(await prayer.locator('.prayer-times').isVisible(),false);
    const [tile,settings,summary,clock]=await Promise.all([
     prayer.boundingBox(),prayer.locator('.prayer-choose').boundingBox(),next.boundingBox(),next.locator('time').boundingBox()
    ]);
    assert.ok(settings&&settings.width>=44&&summary&&summary.width>=44);
    for(const box of [settings,summary,clock]){
     assert.ok(box&&tile&&box.x>=tile.x-1&&box.y>=tile.y-1&&box.x+box.width<=tile.x+tile.width+1&&
       box.y+box.height<=tile.y+tile.height+1,JSON.stringify({box,tile}));
    }
    await next.click();
    const panel=page.locator('dialog.prayer-full[open]');
    await panel.waitFor();
    assert.equal(await panel.locator('.prayer-times time').count(),5);
    await panel.evaluate(el=>el.close());
   }else{
    assert.equal(await prayer.locator('.prayer-summary').isVisible(),false);
    assert.ok(await prayer.locator('.prayer-empty').isVisible());
   }
   if((w>h&&['app-carmate','pitlane','lagoon','aurora','terracotta','alpine','app-ruby','app-copper'].includes(theme))||(w<h&&['ocean','pitlane','stone','aurora','terracotta','app-ice','app-ruby','app-copper'].includes(theme))){
    const idle=stage.locator('.auto-media[data-no-selected-media=true]');
    await idle.waitFor();
    assert.equal(await idle.locator('.precision-seek').isVisible(),false);
    assert.equal(await idle.locator('.precision-media-next').isVisible(),false);
    const source=idle.locator('.precision-media-source');
    const sourceBox=await source.boundingBox();
    const idleBox=await idle.boundingBox();
    const titleBox=await idle.locator('#autoTrack').boundingBox();
    assert.ok(titleBox&&idleBox&&titleBox.y>=idleBox.y-1&&titleBox.y+titleBox.height<=idleBox.y+idleBox.height+1,'idle title must not be clipped out of its card');
    assert.ok(sourceBox&&sourceBox.width>=44&&sourceBox.height>=44);
    if(theme==='aurora'&&display==='dark-blue'&&!paperOverride){
     const playBox=await idle.locator('[data-auto-action=play]').boundingBox();
     assert.ok(playBox&&playBox.width>=44&&playBox.height>=44);
     assert.ok(await idle.locator(':scope > header').isVisible());
     assert.ok(sourceBox.x>=playBox.x+playBox.width-1,'Aurora separates source and playback actions');
    }
    if(w<h){
     const playBox=await idle.locator('[data-auto-action=play]').boundingBox();
     assert.ok(await idle.locator(':scope > header').isVisible(),'portrait idle media keeps its real heading');
     assert.ok(playBox&&playBox.width>=44&&playBox.height>=44);
     assert.ok(sourceBox.x+sourceBox.width<=playBox.x+1||playBox.x+playBox.width<=sourceBox.x+1,'idle touch targets must not overlap');
    }
    assert.ok(sourceBox.x>=idleBox.x-1&&sourceBox.y>=idleBox.y-1&&
      sourceBox.x+sourceBox.width<=idleBox.x+idleBox.width+1&&
      sourceBox.y+sourceBox.height<=idleBox.y+idleBox.height+1,
      'idle source action must remain inside the media card');
    if(!clockFixture&&!prayerFixture&&!paperOverride){
      await source.click();
      const dialog=page.locator('.smart-media-dialog[open]');
      await dialog.waitFor();
      await dialog.evaluate(el=>el.close());
    }
   }
   if(theme==='app-carmate'){
    const artStyles=await stage.locator('.auto-media .media-art').evaluate(el=>{
     const img=document.createElement('img');
     img.className='integration-live-art';img.alt='';img.hidden=true;el.append(img);
     const hidden=getComputedStyle(el).backgroundImage;
     img.hidden=false;const active=getComputedStyle(el).backgroundImage;
     img.hidden=true;const cleared=getComputedStyle(el).backgroundImage;
     img.remove();return {hidden,active,cleared};
    });
    assert.ok(artStyles.hidden.includes('repeating-radial-gradient('));
    assert.equal(artStyles.active,'none');
    assert.equal(artStyles.cleared,artStyles.hidden);
   }
   assert.equal(weatherRequests,0,'selecting the layout must not start a new weather request');
   const speed=page.locator('.auto-vehicle .pro-home-reference-speed strong');
   await speed.waitFor();assert.equal(await speed.textContent(),'—');
   const meter=await speed.evaluate(el=>{
    const face=el.closest('.pro-home-reference-speed');
    return {style:face.dataset.referenceMeter,art:getComputedStyle(face,'::after').backgroundImage,
     rim:getComputedStyle(face,'::before').backgroundImage,clip:getComputedStyle(face,'::after').maskComposite};
   });
   assert.match(meter.style,/^(arc|wing|bar)$/);
   if(theme==='aurora'&&display==='dark-blue'&&!paperOverride){
    assert.match(meter.art,/carmate-aurora-dial\.svg/);
    assert.equal(meter.rim,'none');
    const unit=await speed.locator('..').locator('small').first().evaluate(el=>({whiteSpace:getComputedStyle(el).whiteSpace,wrap:getComputedStyle(el).overflowWrap}));
    assert.equal(unit.whiteSpace,'nowrap','Aurora speed unit stays on one line');
    assert.equal(unit.wrap,'normal');
   }else{
    assert.ok(meter.art.startsWith(meter.style==='arc'?'repeating-conic-gradient(':'repeating-linear-gradient('),'decorative meter tracks must render');
   }
   if(meter.style==='arc'&&!(theme==='aurora'&&display==='dark-blue'&&!paperOverride)){
    const framed=(w<h?['terracotta','app-emerald']:['lagoon','app-ivory','light']).includes(theme);
    assert.equal(meter.rim.startsWith('conic-gradient('),!framed);
    assert.match(meter.clip,/intersect/);
   }
   const inside=await page.evaluate(()=>{
    const card=document.querySelector('.auto-vehicle');
    const box=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
    return [box(card.querySelector('.pro-home-reference-speed')),box(card.querySelector(':scope > :is(svg,.garage-photo,.vehicle-fallback)')),box(card.querySelector('.vehicle-open')),box(card)];
   });
   const [dial,car,garage,card]=inside;
   assert.ok(w<h?dial.bottom<=car.y+1:dial.right<=car.x+1,'reference speed and Garage image must be side by side in landscape, stacked in portrait: '+JSON.stringify(inside));
   assert.ok(garage.width>=44&&garage.height>=44&&garage.bottom<=card.bottom+1,'Garage remains reachable '+JSON.stringify(inside));
   // Sample synchronously with the event so startup's asynchronous vehicle
   // identity clearing cannot race the assertion between Playwright calls.
   const reading=(source,kmh)=>page.evaluate(({source,kmh})=>{
    window.dispatchEvent(new CustomEvent('tabloh-speed',{detail:{source,kmh}}));
    return document.querySelector('.auto-vehicle .pro-home-reference-speed strong').textContent;
   },{source,kmh});
   assert.equal(await reading('unverified',81),'—');
   assert.equal(await reading('gps',0),await page.evaluate(()=>new Intl.NumberFormat(document.documentElement.lang).format(0)));
   await page.evaluate(()=>window.dispatchEvent(new CustomEvent('tabloh-active-vehicle',{detail:{vehicleId:'other-test-vehicle'}})));
   assert.equal(await speed.textContent(),'—');

   assert.equal(await page.locator(".auto-vehicle.autohome-slot-custom").count(),0,"do not replace the default vehicle with maintenance in the CarMate layout");
   assert.notEqual(await reading('obd',23),'—');
   if(checkExpiry)await page.waitForFunction(()=>document.querySelector('.auto-vehicle .pro-home-reference-speed strong')?.textContent==='—');
   if(process.env.TABLOH_CARMATE_CAPTURES){
     // Keep real package rendering, but use a reproducible QA input and
     // never rely on the last test's transient reading for the visual fixture.
     if(matchingImages)await reading('gps',0);
     await fs.mkdir(process.env.TABLOH_CARMATE_CAPTURES,{recursive:true});
     const stem=theme+'-'+w+'-'+h+'-'+lang+'-stage';
     const stagePath=path.join(process.env.TABLOH_CARMATE_CAPTURES,stem+'.png');
     const fixture=await stage.evaluate(root=>{
      const shown=selector=>{const node=root.querySelector(selector);return !!node&&!node.hidden&&node.getClientRects().length>0};
      return {
       theme:document.body.dataset.p7Theme,display:document.body.dataset.p7Mode,
       language:document.documentElement.lang,
       viewport:[innerWidth,innerHeight],
       map:shown('.auto-nav')?(root.querySelector('.nav-compass[data-live-map=true]')?'live':'preview'):'off',
       weather:shown('.ah-weather-main')?'forecast':'unavailable',
       prayer:shown('.prayer-summary')||shown('.prayer-times')?'configured':'unavailable',
       media:root.querySelector('.auto-media[data-no-selected-media=true]')?'idle':'selected',
       reading:root.querySelector('.pro-home-reference-speed small:last-child')?.textContent==='GPS'?'gps-fixture':'none'
      };
     });
     const captured=await stage.screenshot({path:stagePath,animations:'disabled'});
     await fs.writeFile(path.join(process.env.TABLOH_CARMATE_CAPTURES,stem+'.json'),JSON.stringify({
      schema:'promax-browser-capture/1',imageSha256:createHash('sha256').update(captured).digest('hex'),...fixture
     }));
     await page.screenshot({path:path.join(process.env.TABLOH_CARMATE_CAPTURES,theme+'-'+w+'-'+h+'-'+lang+'.png'),animations:'disabled'});
   }
   if(!mini&&theme==='app-carmate'){
    const map=stage.getByRole('button',{name:lang==='ar'?'عرض الخريطة':'Open map',exact:true});
    await page.evaluate(()=>document.addEventListener('tabloh-open-navigation-map',e=>{
     document.body.dataset.qaMapTrigger=String(e.detail.trigger.matches('.pro-home-open-map'));
    },{once:true}));
    await map.focus();await page.keyboard.press('Enter');
    assert.equal(await page.locator('body').getAttribute('data-qa-map-trigger'),'true','keyboard invokes the existing map action');
    const consentPanel=page.locator('#navigationPanel[open].tabloh-map-consent-only');
    const prompt=consentPanel.locator('.tabloh-search-consent');
    const decline=prompt.getByRole('button',{name:lang==='ar'?'مش دلوقتي':'Not now'});
    const allow=prompt.getByRole('button',{name:lang==='ar'?'اعرض الخريطة':'Show the map'});
    const noConsent=()=>page.evaluate(()=>localStorage.getItem('3al-tabloh:online-map-consent:v2'));
    await consentPanel.waitFor();
    await decline.waitFor();
    assert.equal(await decline.evaluate(e=>document.activeElement===e),true,'keyboard focus must move to the non-consenting choice');
    assert.equal(await noConsent(),null,'opening a preview must not store consent');
    assert.equal(await consentPanel.locator('.tabloh-map').isVisible(),false,'the consent prompt must not open live map tiles');
    await page.keyboard.press('Escape');
    await consentPanel.waitFor({state:'hidden'});
    assert.equal(await map.evaluate(e=>document.activeElement===e),true,'Escape returns focus to the map tile');
    assert.equal(await noConsent(),null);
    await page.keyboard.press('Enter');
    await allow.waitFor();
    await decline.click();
    await consentPanel.waitFor({state:'hidden'});
    assert.equal(await map.evaluate(e=>document.activeElement===e),true,'Not now returns focus to the map tile');
    assert.equal(await noConsent(),null,'canceling twice never grants consent');
   }
   await page.reload();await page.locator('body[data-pro-home-layout=carmate]').waitFor();
   await page.evaluate(()=>{TablohAppearanceRuntime.deactivate('autohome');document.dispatchEvent(new CustomEvent('tabloh-p7-appearance-changed',{detail:{surface:'autohome'}}));});
   await page.locator('[data-reference-card=prayer]').waitFor({state:'hidden'});
   assert.equal(await page.locator('[data-reference-card=prayer] .autohome-prayer-card').count(),0,'widget disposed when leaving layout');
   assert.equal(await page.locator('.auto-stage[data-cm-grid]').count(),0,'variant override clears on leaving');
   assert.equal(await page.locator('.auto-stage[data-cm-paper]').count(),0,'procedural paper clears on leaving');

   console.log('PASS CarMate AutoHome '+theme+' '+w+'x'+h+' '+lang+' actual cards, no overlap, offline-safe activation and revert');
   await page.close();
  }
 } finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
