'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
test('offline updates are read-only until compatible download is confirmed',async t=>{
 const src=fs.readFileSync(path.join(__dirname,'../cockpit/hybrid-navigation.js'),'utf8');
 const block=src.split('  // Publisher metadata is independent of the download queue.')[1]?.split('  // Search indexes and routing graphs have independent')[0];
 assert.ok(block);
 const browser=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent('<main id="regions"></main>');
 await page.addScriptTag({content:`
  const doc=document,root=window,say=(_ar,en)=>en,regions=doc.querySelector('main');
  const button=(text,click,parent)=>{const b=doc.createElement('button');b.textContent=text;b.onclick=click;parent.append(b);return b};
  let guiding=false;
  const safe=()=>!guiding,isOffline=()=>false,formatPackageBytes=new Intl.NumberFormat('en',{maximumFractionDigits:2});
  window.actions=[];window.approve=false;window.confirm=()=>approve;
  window.rows=[];
  window.toggleGuidance=()=>{guiding=true;};
  const nativeTrip={offlineUpdates:async()=>({enabled:true,checkedAt:1,packages:rows}),
   checkOfflineUpdates:async()=>{actions.push('check');return {enabled:true,checkedAt:1,packages:rows}},
   setOfflineUpdateChecks:async enabled=>actions.push(['schedule',enabled]),
   downloadOfflineUpdate:async key=>actions.push(['download',key])};
  // Publisher metadata is independent of the download queue.${block}`});
 await page.getByText('Installed pack updates',{exact:true}).click();
 await page.getByRole('status').getByText('No update listed for installed packs.').waitFor();
 await page.evaluate(()=>{rows=[{kind:'map',key:'map:old:new',name:'Cairo',reason:'New streets',downloadBytes:15750000,targetId:'map-new'},{kind:'search',key:'search:old:new',name:'Giza',downloadBytes:2000000,targetId:null}]});
 await page.getByRole('button',{name:'Check now'}).click();
 await page.getByText('Map · Cairo · 15.75 MB',{exact:true}).waitFor();
 await page.getByText('New streets',{exact:true}).waitFor();
 await page.getByText('No release notes from the publisher.',{exact:true}).waitFor();
 await page.getByText('This release needs a compatible package catalog',{exact:false}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Download update'}).count(),1);
 assert.deepEqual(await page.evaluate(()=>actions),['check']);
 await page.getByRole('button',{name:'Download update'}).click();
 assert.deepEqual(await page.evaluate(()=>actions),['check']);
 await page.evaluate(()=>{approve=true});
 await page.getByRole('button',{name:'Download update'}).click();
 await page.getByText('Update queued for download.',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>actions),['check',['download','map:old:new']]);
 await page.getByRole('checkbox').uncheck();
 await page.waitForFunction(()=>actions.at(-1)?.[0]==='schedule');
 assert.deepEqual(await page.evaluate(()=>actions.at(-1)),['schedule',false]);
 await page.evaluate(()=>toggleGuidance());
 await page.getByRole('button',{name:'Check now'}).click();
 assert.equal((await page.evaluate(()=>actions)).filter(x=>x==='check').length,1);
});
