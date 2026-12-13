'use strict';
// CI only: this drives a disposable emulator, through the actual system picker and Media Center.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
const pkg='com.altabloh.app',fixture='Tabloh-QA-tone.wav';
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:20000}).trim();
async function until(label,fn,{ms=35000,interval=650}={}){
 const deadline=Date.now()+ms;let latest;
 while(Date.now()<deadline){
  try{const value=await fn();if(value)return value}catch(e){latest=e.message}
  await sleep(interval);
 }
 throw Error(label+(latest?': '+latest:''));
}
const launch=()=>adb('shell','am','start','-W','-n',pkg+'/.MainActivity');
function playbackStatesForApp(dump=adb('shell','dumpsys','media_session')){
 const states=[];
 let record=null;
 // Android 14 MediaSessionRecord prints a header ending in "(userId=N)", followed
 // by indented key/value fields. Only use state fields within an exact package record.
 for(const line of dump.split(/\r?\n/)){
  const indent=line.match(/^[ \t]*/)[0].length;
  if(/^[ \t]+\S.* \(userId=\d+\)[ \t]*$/.test(line)){
   record={indent,own:false};continue;
  }
  if(!record||!line.trim())continue;
  if(indent<=record.indent){record=null;continue}
  if(indent!==record.indent+2)continue;
  const field=line.trim();
  if(field.startsWith('package=')){record.own=field==='package='+pkg;continue}
  if(!record.own)continue;
  // API 34 serializes "PLAYING(3)"; older releases can emit just "3".
  const state=/^state=PlaybackState\s*\{\s*state=(?:[A-Z_]+\((\d+)\)|(\d+))(?=[,\s}])/.exec(field);
  if(state)states.push(Number(state[1]??state[2]));
 }
 return states;
}
function sessionPlaying(dump){return playbackStatesForApp(dump).includes(3)}
function sessionPaused(dump){
 const states=playbackStatesForApp(dump);
 return states.includes(2)&&!states.includes(3);
}
function hasTransportNotification(dump=adb('shell','dumpsys','notification')){
 const active=dump.split(/\n\s*(?:Enqueued Notification List|Snoozed notifications|Historical Notifications|Notification history):/i)[0];
 return active.split(/NotificationRecord\(/).slice(1).some(block=>
  /\bpkg=com\.altabloh\.app(?:\s|,|\))/.test(block)&&/\bcategory=transport\b/.test(block));
}
function readPicker(){
 adb('shell','uiautomator','dump','/data/local/tmp/tabloh-qa-picker.xml');
 const xml=adb('shell','cat','/data/local/tmp/tabloh-qa-picker.xml');
 const nodes=[...xml.matchAll(/<node\b[^>]+>/g)].map(([line])=>{
  const attributes=Object.fromEntries([...line.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v]));
  return attributes;
 }).filter(n=>/^(?:com\.google\.android|com\.android)\.documentsui$/.test(n.package));
 return nodes;
}
function tapNode(node){
 const b=node?.bounds?.match(/\d+/g)?.map(Number);
 if(b?.length!==4||b[2]<=b[0]||b[3]<=b[1])return false;
 adb('shell','input','tap',String(Math.round((b[0]+b[2])/2)),String(Math.round((b[1]+b[3])/2)));
 return true;
}
async function pickDownloads(){
 let attempts=0;
 await until('System picker did not select the synthetic audio file',()=>{
  const nodes=readPicker();
  const row=nodes.find(n=>n.text===fixture||n['content-desc']===fixture);
  if(tapNode(row))return true;
  const downloads=nodes.find(n=>n.text==='Downloads'&&/:id\/title$/.test(n['resource-id']||''));
  if(tapNode(downloads))return false;
  const drawer=nodes.find(n=>/Show roots|Open navigation drawer/.test(n['content-desc']||''));
  if(attempts++<3)tapNode(drawer);
  if(nodes.length&&attempts===4){
   const views=[...new Set(nodes.map(n=>n['resource-id']).filter(Boolean))].slice(0,16).map(n=>n.split('/').at(-1));
   console.log('Android document picker UI controls: '+views.join(', '));
  }
  return false;
 },{ms:70000,interval:900});
}
function selectTarget(targets,expectedUrl){
 if(!Array.isArray(targets))return null;
 return targets.find(x=>x?.type==='page'&&typeof x.url==='string'&&typeof x.webSocketDebuggerUrl==='string'&&
  /^https:\/\/localhost\//.test(x.url)&&(!expectedUrl||x.url.split('#')[0]===expectedUrl.split('#')[0]))||null;
}
async function connect(port,expectedUrl){
 const target=await until('No debuggable localhost WebView',async()=>{
  const res=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(3000)});
  return selectTarget(await res.json(),expectedUrl);
 });
 const remote=new URL(target.webSocketDebuggerUrl);
 assert.equal(remote.hostname,'127.0.0.1');
 assert.equal(remote.port,String(port));
 const ws=new WebSocket(remote),callbacks=new Map(),localErrors=[];
 let next=0;
 ws.addEventListener('message',({data})=>{
  const response=JSON.parse(data);
  if(response.method==='Runtime.exceptionThrown'){
   const d=response.params?.exceptionDetails||{};
   try{
    const u=new URL(d.url||d.stackTrace?.callFrames?.[0]?.url||'');
    if(u.hostname==='localhost'&&localErrors.length<12)localErrors.push({path:u.pathname,line:d.lineNumber,kind:d.exception?.className||'Exception'});
   }catch{}
  }
  const ready=callbacks.get(response.id);
  if(ready){callbacks.delete(response.id);ready(response)}
 });
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('CDP connection timed out')),7000);
  ws.addEventListener('open',()=>{clearTimeout(timer);resolve()},{once:true});
  ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('CDP connection failed'))},{once:true});
 });
 function call(method,params={},timeout=10000){
  return new Promise((resolve,reject)=>{
   const id=++next,timer=setTimeout(()=>{callbacks.delete(id);reject(Error('Chrome DevTools timed out: '+method))},timeout);
   callbacks.set(id,response=>{
    clearTimeout(timer);
    if(response.error)reject(Error(response.error.message||method+' failed'));
    else resolve(response.result);
   });
   ws.send(JSON.stringify({id,method,params}));
  });
 }
 const evaluate=async (expression,timeout=15000,{probe=false}={})=>{
  const result=await call('Runtime.evaluate',{expression,returnByValue:true,userGesture:!probe,awaitPromise:!probe},timeout);
  if(result?.exceptionDetails)throw Error(result.exceptionDetails.exception?.className||'WebView evaluation failed');
  return result?.result?.value;
 };
 // Page.navigate and Runtime.evaluate do not require Page.enable subscriptions.
 // A bounded round trip verifies that this socket actually belongs to a responsive WebView.
 try{
  await call('Runtime.enable',{},15000);
  if(await evaluate('location.hostname',15000,{probe:true})!=='localhost')throw Error('unexpected WebView origin');
 }catch(error){ws.close();throw error}
 return {evaluate,probe:(expression,timeout)=>evaluate(expression,timeout,{probe:true}),localErrors,navigate:async url=>{
  const r=await call('Page.navigate',{url},20000);
  if(r?.errorText)throw Error('Cockpit navigation: '+r.errorText);
 },close:()=>ws.close()};
}
async function main(){
 let cdp,port;
 try{
  // Only the disposable QA emulator is restarted. Never reset app data.
  let lastError;
  for(let attempt=1;attempt<=3&&!cdp;attempt++){
   try{
    if(attempt>1){adb('shell','am','force-stop',pkg);await sleep(1200)}
    launch();
    const pid=await until('Android app did not start',()=>adb('shell','pidof','-s',pkg));
    assert.match(pid,/^\d+$/);
    port=adb('forward','tcp:0','localabstract:webview_devtools_remote_'+pid);
    cdp=await connect(port);
    console.log('PASS Android WebView CDP responsive (attempt '+attempt+')');
   }catch(error){lastError=error;console.error('WebView handshake attempt '+attempt+': '+error.message);if(port){try{adb('forward','--remove','tcp:'+port)}catch{}port=null}}
  }
  if(!cdp){
   try{const lines=adb('logcat','-d','-t','250','-s','chromium:W','AndroidRuntime:E').split('\n').filter(x=>/chromium|AndroidRuntime/.test(x));console.error('Emulator-only WebView diagnostics: '+lines.slice(-15).join('\n'))}catch{}
   throw lastError||Error('No responsive Android WebView');
  }
  if(process.env.TABLOH_PHASE07_QA==='1'){
   const mode=process.env.TABLOH_PHASE07_CASE||'warm';
   assert.ok(['baseline','studio','cold','warm'].includes(mode),'Unknown appearance QA case');
   console.log('Phase 07 Android case: '+mode);
   // Wait for the Activity's initial document, then use the same local WebView target.
   await until('Initial Android document did not respond',()=>cdp.evaluate("document.readyState!=='loading'&&location.hostname==='localhost'",8000),{ms:90000});
   const navigateReady=async(url,expression,label)=>{
    console.log('Phase 07 Android: '+label+' navigation');
    await cdp.navigate(url);
    // Reattach to the new document without restarting or retrying a failed UI assertion.
    cdp.close();cdp=null;
    cdp=await connect(port,url);
    console.log('Phase 07 Android: '+label+' CDP reattached');
    await until(label+' not ready',()=>cdp.probe(expression,10000),{ms:90000,interval:1000});
    await until(label+' document not fully initialized',()=>cdp.probe("document.readyState==='complete'&&!document.hidden",10000),{ms:45000});
    console.log('Phase 07 Android: '+label+' ready');
   };
   await cdp.evaluate("localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done')");
   if(mode==='studio'||mode==='warm'){
   await navigateReady('https://localhost/design-studio/index.html?surface=drive',
    "location.pathname.includes('/design-studio/')&&!!document.querySelector('#field-theme')&&!!window.TablohDesignStudio&&!!window.TablohAppearanceIntegration",'Studio');
   console.log('Phase 07 Android: checking initialized Studio controls');
   assert.equal(await cdp.evaluate("document.querySelector('#field-surface').value"),'drive');
   console.log('Phase 07 Android: Studio surface verified; changing theme');
   await cdp.evaluate("(()=>{localStorage.setItem('3al-tabloh:cockpit:guide:v1:drive','done');const s=document.querySelector('#field-theme');setTimeout(()=>{s.value='luxury';s.dispatchEvent(new Event('change',{bubbles:true}));},100);return true})()",30000);
   await until('Android Studio theme change not applied',()=>cdp.evaluate("document.querySelector('#preview')?.dataset.theme==='luxury'",10000),{ms:45000});
   console.log('Phase 07 Android: theme rendered; saving profile');
   await cdp.evaluate("(()=>{const b=document.querySelector('#surface-save');setTimeout(()=>b.click(),100);return true})()",15000);
   await until('Saved Android profile missing',()=>cdp.evaluate("TablohAppearanceIntegration.loadProfile(localStorage,'drive')?.theme==='luxury'"),{ms:30000});
   console.log('Phase 07 Android: saved Studio profile verified');
    if(mode==='studio'){console.log('PASS isolated Studio theme render and save');return;}
   }
   await navigateReady('https://localhost/cockpit/index.html?mode=drive',
    "location.pathname.includes('/cockpit/')&&!!document.querySelector('[data-p7-controls]')&&window.TablohCockpitLayout?.canEdit?.()===true",'Drive');
   for(let i=1;i<=3;i++){
    const view=await cdp.probe("({path:location.pathname,mode:document.body.dataset.runtime,theme:document.body.dataset.p7Theme||null,hidden:document.hidden,ready:document.readyState})",10000);
    assert.equal(view.mode,'drive');assert.equal(view.hidden,false);assert.equal(view.ready,'complete');assert.equal(view.theme,null,'Drive must start without Pro activation');
    console.log('PASS '+mode+' original Drive heartbeat '+i+'/3');await sleep(700);
   }
   const visible=selector=>"(function(){const b=document.querySelector("+JSON.stringify(selector)+");return !!(b&&b.getClientRects().length&&!b.disabled&&!b.closest('[hidden]')&&getComputedStyle(b).visibility==='visible')})()";
   const clickVisible=async(selector,label)=>{
    await until(label+' control not visible',()=>cdp.evaluate(visible(selector),8000),{ms:30000});
    // Acknowledge CDP before the click triggers layout/native events.
    assert.equal(await cdp.evaluate("(()=>{const b=document.querySelector("+JSON.stringify(selector)+");if(!b||b.disabled)return false;setTimeout(()=>b.click(),100);return true})()",10000),true);
    console.log('Phase 07 Android: '+label+' click armed');
   };
   const panel='#driveLauncherPanel',applyButton='[data-p7-controls] [data-p7-action="apply"]';
   console.log('Phase 07 Android: checking settings state');
   if(mode!=='baseline'){
    assert.equal(await cdp.probe("TablohAppearanceIntegration.loadProfile(localStorage,'drive')?.theme",15000),'luxury');
    console.log('Phase 07 Android: Drive profile persisted');
   }
   if(!await cdp.evaluate("!!document.querySelector('#driveLauncherPanel')?.open"))await clickVisible('.auto-dock [data-auto-action=settings]','settings');
   await until('Drive settings not open',()=>cdp.evaluate("!!document.querySelector('#driveLauncherPanel')?.open"),{ms:30000});
   if(!await cdp.evaluate(visible(applyButton)))await clickVisible(panel+' [data-settings-section=theme]','theme section');
   if(mode==='baseline'){
    assert.equal(await cdp.probe("TablohAppearanceRuntime.active(localStorage,'drive')===null"),true);
    await clickVisible(panel+' .runtime-close','close original settings');
    await until('Original Drive settings did not close',()=>cdp.probe("!document.querySelector('#driveLauncherPanel')?.open"),{ms:30000});
    console.log('PASS isolated original Drive settings and responsive WebView');return;
   }
   await clickVisible(applyButton,'apply saved appearance');
   await until('Packaged Pro live surface did not activate',()=>cdp.evaluate("document.body.dataset.p7Surface==='drive'&&document.body.dataset.p7Theme==='luxury'&&TablohAppearanceRuntime.active(localStorage,'drive')?.appearance.theme==='luxury'",8000),{ms:45000});
   console.log('PASS Android activated persisted appearance');
   await clickVisible('[data-p7-controls] [data-p7-action="revert"]','revert appearance');
   await until('Packaged Pro rollback did not complete',()=>cdp.evaluate("!document.body.dataset.p7Theme&&TablohAppearanceRuntime.active(localStorage,'drive')===null",8000),{ms:45000});
   await clickVisible(panel+' .runtime-close','close settings');
   await until('Drive settings did not close',()=>cdp.evaluate("!document.querySelector('#driveLauncherPanel')?.open"),{ms:30000});
   console.log('PASS '+mode+' actual Drive appearance and rollback');
   if(process.env.TABLOH_PHASE07_ONLY==='1')return;
  }
  // Page.navigate acknowledges the real document request instead of racing a script's destroyed context.
  await cdp.navigate('https://localhost/cockpit/index.html');
  const evaluate=cdp.evaluate;
  let lastView=null;
  const inspect="(() => ({path:location.pathname,ready:document.readyState,host:!!document.getElementById('media-center'),controls:!!document.querySelector('#media-center button'),native:!!window.TablohNativeLocal,platform:window.Capacitor?.getPlatform?.()||null,plugin:window.Capacitor?.isPluginAvailable?.('TablohLocalPlayback')===true,available:window.TablohNativeLocal?.available?.()===true}))()";
  try{
   await until('Media Center and native playback bridge did not load',async()=>{
    lastView=await evaluate(inspect);
    return ['/cockpit','/cockpit/','/cockpit/index.html'].includes(lastView?.path)&&lastView?.controls&&lastView?.available;
   },{ms:60000});
  }catch(error){
   console.error('Last app-only boot state: '+JSON.stringify(lastView)+'; script errors on localhost: '+JSON.stringify(cdp.localErrors));
   throw error;
  }
  console.log('PASS launched Android build and loaded Media Center');
  // The visible-button listener opens Android ACTION_OPEN_DOCUMENT.
  // Let the WebView send the CDP acknowledgement before the native picker backgrounds it.
  const armPicker="(() => {const b=[...document.querySelectorAll('#media-center button')].find(b=>/Choose audio files|اختيار ملفات صوتية/.test(b.textContent)); if(!b || b.disabled)return false;setTimeout(()=>{const live=[...document.querySelectorAll('#media-center button')].find(x=>x.textContent===b.textContent);if(live&&!live.disabled)live.click()},250);return true})()";
  const armed=await until('No allowed local file picker button',()=>evaluate(armPicker));
  assert.equal(armed,true);
  console.log('PASS scheduled a Media Center click; waiting for Android document picker');
  await pickDownloads();
  await until('Picked audio did not enter the queue',()=>evaluate("window.TablohNativeLocal?.read()?.loaded"));
  const initial=await evaluate('window.TablohNativeLocal.read()');
  assert.equal(initial.playWhenReady,false,'Picker must not autoplay');
  assert.equal(initial.playing,false);
  assert.match(initial.title,/Tabloh-QA-tone/i,'Playback queue must contain the selected fixture');
  console.log('PASS actual Android picker loaded the synthetic file without autoplay');
  const play="document.querySelector('#media-center [data-media-transport=play]').click()";
  await evaluate(play);
  await until('Native player did not start',()=>evaluate("window.TablohNativeLocal?.read()?.playing"));
  try{await until('Android has no playing media session for the app',sessionPlaying)}
  catch(error){console.error('Android states for app package: '+JSON.stringify(playbackStatesForApp()));throw error}
  await until('Android has no active app media notification',hasTransportNotification);
  adb('shell','input','keyevent','KEYCODE_HOME');
  await sleep(1500);
  assert.equal(sessionPlaying(),true,'App media session stopped while in background');
  assert.equal(hasTransportNotification(),true,'App media notification disappeared in background');
  adb('shell','input','keyevent','KEYCODE_MEDIA_PAUSE');
  await until('System Media Pause did not report a paused app session',sessionPaused);
  console.log('PASS Android MediaSession, media notification, background playback and hardware Pause');
  launch();
  await until('UI did not reflect the paused session',()=>evaluate("!document.hidden && window.TablohNativeLocal?.read()?.loaded && !window.TablohNativeLocal.read().playWhenReady"));
  assert.equal(await evaluate("(() => {const b=[...document.querySelectorAll('#media-center button')].find(b=>/Stop local playback|إيقاف التشغيل المحلي/.test(b.textContent)); if(!b || b.disabled)return false;b.click();return true})()"),true,'No Stop button');
  await until('Stop did not clear local queue',()=>evaluate("window.TablohNativeLocal?.read()?.loaded===false"));
  await until('Stop did not remove active media notification',()=>!hasTransportNotification());
  console.log('PASS Stop cleared the local queue and removed the media notification');
 }finally{
  cdp?.close();
  if(port){try{adb('forward','--remove','tcp:'+port)}catch(error){console.error('QA forwarding cleanup: '+error.message)}}
 }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
else module.exports={playbackStatesForApp,sessionPlaying,sessionPaused,hasTransportNotification,selectTarget};
