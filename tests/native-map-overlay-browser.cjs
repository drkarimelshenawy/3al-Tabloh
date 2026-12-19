'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const src=fs.readFileSync('cockpit/hybrid-navigation.js','utf8');
const start=src.indexOf('  function showNativeMap(view){'),end=src.indexOf('  function trialReady()',start);
assert.ok(start>=0&&end>start);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--single-process','--disable-gpu','--disable-dev-shm-usage']});
 const page=await browser.newPage();
 try{
  for(const mode of ['drive','autohome'])for(const viewport of [{width:390,height:844},{width:873,height:403}]){
   await page.setViewportSize(viewport);
   await page.setContent(`<html lang="ar" dir="rtl"><style>#navigationPanel[open]{position:fixed;inset:0}</style><body class="precision-ui" data-runtime="${mode}" style="margin:0;background:#132434;color:white"><main id="cockpit"><header id="unifiedStatusBar" style="position:fixed;top:0;left:0;width:100%;height:54px">الحالة</header><div class="auto-stage" style="position:fixed;inset:45px 0 55px"><div class="auto-nav" style="position:absolute;inset:0"><div class="nav-compass" style="position:absolute;inset:-28px 4% -28px;background:#567"></div><div class="navigation-tools" style="position:absolute;display:flex;gap:4px;top:18px;right:5%"><button data-nav-live-toggle style="width:40px;height:40px">Eye</button><button data-nav-settings style="width:40px;height:40px">Settings</button><button data-choose-destination style="width:40px;height:40px">Search</button><button data-nav-expand-map style="width:40px;height:40px">Expand</button>${mode==='drive'?'<button class="drive-map-end-trip" style="width:40px;height:40px">End</button>':''}</div></div></div><details id="navigationPanel" class="runtime-menu"><div id="mapBox" style="position:absolute;inset:0"></div></details><details id="driveLauncherPanel" class="runtime-menu" style="position:fixed;inset:8px;background:#f6ecd5;color:#222;padding:15px"><summary>إعدادات Drive Mode</summary><h2>تصميم الشاشة</h2><p>المركبة والجراج</p><p>الخريطة والتوجيه</p><p>السرعة والاتصال</p></details></main><dialog id="navSettingsDialog">إعدادات الملاحة</dialog></body></html>`);
   await page.evaluate(source=>{
    const root=window,doc=document,panel=doc.getElementById('navigationPanel'),settingsDialog=doc.getElementById('navSettingsDialog'),mapBox=doc.getElementById('mapBox');
    let nativeMap,standby=false,liveCard=true,routeChoicesOpen=false,preferredMapStyle='liberty',viewMapPack=null,displayedTripPack=null,automaticGovernorate=null,offlineMode=false,destination=null,startPoint=null,latestHeading=0,chosenMarker='horizon',mapPerspective='flat',savedRouteOnly=false;
    const en=false,navBoxSize=null,picker=doc.createElement('div'),planBar={hidden:true},mapTools=doc.createElement('div'),capMapPreview={},subscriptions=[];
    const compactLayoutAllowed=()=>true,mapIsVisible=()=>panel.open,trialTheme=()=>'light',cockpitPalette=()=>'',say=(a,b)=>a,safe=()=>true;
    const resizeMap=()=>requestAnimationFrame(()=>nativeMap.layout()),announceMapVisibility=()=>{};
    const button=(label,fn)=>{const b=doc.createElement('button');b.textContent=label;b.onclick=fn;return b};
    const iconAction=(control,svg)=>{control.setAttribute('aria-label',control.textContent);control.innerHTML='<svg>'+svg+'</svg>';return control};
    const nativeSurface=doc.createElement('div');nativeSurface.id='native-surface';nativeSurface.textContent='خريطة أندرويد';nativeSurface.style.cssText='position:fixed;z-index:2147483647;background:#77b4a1;color:#123;display:none;pointer-events:auto';doc.body.append(nativeSurface);
    window.mapCalls=[];window.nativeEvents={};window.actionClicks=[];
    doc.querySelectorAll('.navigation-tools button').forEach(button=>button.addEventListener('click',()=>window.actionClicks.push(button.textContent)));
    const plugin={addListener:async(name,listener)=>{window.nativeEvents[name]=listener;return {remove(){delete window.nativeEvents[name]}}},updateMap:async data=>{window.mapCalls.push(data);if(data.operation==='hide'||data.operation==='dispose')nativeSurface.style.display='none';if(data.operation==='layout'){Object.assign(nativeSurface.style,{display:'block',left:data.left+'px',top:data.top+'px',width:(data.right-data.left)+'px',height:(data.bottom-data.top)+'px'});
      nativeSurface.replaceChildren();
      for(const item of data.cardControls){
       const node=doc.createElement('button');node.textContent=item.label;node.dataset.nativeCardAction=item.key;
       Object.assign(node.style,{position:'absolute',top:(item.top-data.top)+'px',left:(item.left-data.left)+'px',width:(item.right-item.left)+'px',height:(item.bottom-item.top)+'px'});
       node.onclick=()=>window.nativeEvents.mapCardAction?.({key:item.key});nativeSurface.append(node);
      }
     }return {}}};
    root.TablohDriveNative={plugin:()=>plugin};
    eval(source+';nativeMap=showNativeMap({});');nativeMap.layout();window.nativeMap=nativeMap;
   },src.slice(start,end));
   const surface=page.locator('#native-surface');await surface.waitFor({state:'visible'});
   const controls=await page.evaluate(()=>window.mapCalls.filter(x=>x.operation==='layout').at(-1));
   const keys=['live','settings','search','expand',...(mode==='drive'?['end']:[])];
   assert.deepEqual(controls.cardControls.map(x=>x.key),keys);
   // The placeholder is bigger than the card on purpose; all modes must respect the card's interior.
   const clipped=await page.evaluate(()=>{
    const card=document.querySelector('.auto-nav'),slot=card.querySelector('.nav-compass');
    const cardStyle=card.getAttribute('style'),slotStyle=slot.getAttribute('style');
    Object.assign(card.style,{inset:'24.25px 13.5px 22.75px 9.5px',border:'2px solid #fff',borderRadius:'18px'});
    Object.assign(slot.style,{inset:'-40px -24px -50px -22px'});
    window.nativeMap.layout();
    const bounds=card.getBoundingClientRect(),last=window.mapCalls.filter(x=>x.operation==='layout').at(-1);
    card.setAttribute('style',cardStyle);slot.setAttribute('style',slotStyle);
    window.nativeMap.layout();
    return {l:bounds.left+2,r:bounds.right-2,t:bounds.top+2,b:bounds.bottom-2,last};
   });
   assert.deepEqual([clipped.last.left,clipped.last.top,clipped.last.right,clipped.last.bottom],
    [clipped.l,clipped.t,clipped.r,clipped.b],'map follows inner bounds, not an overflowing placeholder');
   assert.equal(clipped.last.cornerRadius,16,'card border is not painted over at rounded corners');
   const toolbar=await page.locator('.navigation-tools').boundingBox();
   assert.ok(controls.top<toolbar.y,'native surface must extend above the compact tools');
   for(const key of keys)await page.locator('[data-native-card-action="'+key+'"]').click();
   assert.deepEqual(await page.evaluate(()=>window.actionClicks),['Eye','Settings','Search','Expand',...(mode==='drive'?['End']:[])]);
   if(mode==='drive'){
    await page.evaluate(()=>{
     const cue=document.createElement('div');cue.className='drive-next-turn';cue.textContent='Next turn';
     Object.assign(cue.style,{position:'absolute',bottom:'35px',left:0,width:'100%',height:'52px'});
     document.querySelector('.nav-compass').append(cue);window.nativeMap.layout();
    });
    const cue=await page.locator('.drive-next-turn').boundingBox(),byCue=await surface.boundingBox();
    assert.ok(byCue.y+byCue.height<=cue.y,'route surface excludes the dedicated instruction lane');
    assert.ok(await page.locator('[data-native-card-action="end"]').isVisible(),'end remains in native top tool row');
    await page.evaluate(()=>{document.querySelector('.drive-next-turn').remove();window.nativeMap.layout()});
   }
   await page.evaluate(()=>document.body.dataset.themeBoardEditing='true');
   await surface.waitFor({state:'hidden'});
   await page.evaluate(()=>window.nativeMap.layout());assert.equal(await surface.isVisible(),false);
   await page.evaluate(()=>window.nativeEvents.mapCardAction({key:'settings'}));
   assert.equal(await page.evaluate(()=>window.actionClicks.length),keys.length,'hidden map cannot reopen a covered control');
   await page.evaluate(()=>delete document.body.dataset.themeBoardEditing);
   await surface.waitFor({state:'visible'});
   if(mode==='drive'){
    const rect=await surface.boundingBox();assert.ok(rect.y>=54&&rect.y+rect.height<=viewport.height-55);
    await page.evaluate(()=>document.querySelector('.auto-stage').dataset.deck='trip');
    await surface.waitFor({state:'hidden'});
    await page.evaluate(()=>window.nativeMap.layout());assert.equal(await surface.isVisible(),false);
    await page.evaluate(()=>document.querySelector('.auto-stage').dataset.deck='navigation');
    await surface.waitFor({state:'visible'});
    await page.evaluate(()=>document.querySelector('.auto-nav').setAttribute('data-deck-off',''));
    await surface.waitFor({state:'hidden'});
    await page.evaluate(()=>document.querySelector('.auto-nav').removeAttribute('data-deck-off'));
    await surface.waitFor({state:'visible'});
   }
   for(const theme of ['titanium','neon-pulse','crystal','egyptian-gt','horizon-touring']){
    await page.evaluate(t=>document.body.dataset.p7Theme=t,theme);
    for(const expanded of [false,true]){
     await page.evaluate(open=>{document.getElementById('navigationPanel').open=open;document.getElementById('navigationPanel').classList.toggle('tabloh-map-expanded',open);window.nativeMap.layout()},expanded);
     await surface.waitFor({state:'visible'});
     await page.evaluate(()=>document.getElementById('driveLauncherPanel').open=true);await surface.waitFor({state:'hidden'});
     if(theme==='titanium'&&!expanded)await page.screenshot({path:'/tmp/native-map-menu-'+mode+'-'+viewport.width+'.png'});
     // Re-layout and native resume callbacks cannot raise a suppressed surface.
     await page.evaluate(()=>window.nativeMap.layout());assert.equal(await surface.isVisible(),false);
     await page.evaluate(()=>document.getElementById('driveLauncherPanel').open=false);await surface.waitFor({state:'visible'});
    }
   }
   for(const kind of ['garage','maintenance','diagnostics','design']){
    await page.evaluate(kind=>{const d=document.createElement('dialog');d.id='test-dialog';d.textContent=kind;document.body.append(d);d.showModal()},kind);await surface.waitFor({state:'hidden'});
    await page.evaluate(()=>document.getElementById('test-dialog').remove());await surface.waitFor({state:'visible'});
   }
   await page.evaluate(()=>{const n=document.createElement('div');n.id='sheet';n.className='sheet-shade';n.textContent='نافذة';document.body.append(n)});await surface.waitFor({state:'hidden'});
   await page.evaluate(()=>{document.getElementById('driveLauncherPanel').open=true;document.getElementById('sheet').remove()});assert.equal(await surface.isVisible(),false);
   await page.evaluate(()=>document.getElementById('driveLauncherPanel').open=false);await surface.waitFor({state:'visible'});
   await page.evaluate(()=>delete document.body.dataset.runtime);await surface.waitFor({state:'hidden'});
   await page.evaluate(()=>window.nativeEvents.mapResume());await page.evaluate(()=>window.nativeMap.layout());
   assert.equal(await surface.isVisible(),false,'a layout/resume after leaving the cockpit cannot restore the map');
   await page.evaluate(mode=>document.body.dataset.runtime=mode,mode);await surface.waitFor({state:'visible'});
   await page.evaluate(mode=>window.dispatchEvent(new Event(mode==='drive'?'tabloh-cockpit-leaving':'pagehide')),mode);await surface.waitFor({state:'hidden'});
   await page.evaluate(()=>window.nativeMap.layout());
   assert.equal(await surface.isVisible(),false,'a disposed map cannot be reopened by an old layout');
   console.log('PASS native overlay hide/restore: 5 themes, compact/full map, dialogs, card geometry, runtime exit and disposal',mode,viewport.width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
