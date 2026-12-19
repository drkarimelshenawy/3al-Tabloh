/* Third-party AppWidgets are Android Views. The board owns layout; the native host owns binding. */
(function(root){
'use strict';
const doc=root.document,ids=Object.freeze(['app-widget-1','app-widget-2','app-widget-3']);
function widgetData(raw){
 if(!Number.isSafeInteger(raw?.id)||raw.id<1)return null;
 const size=k=>Number.isFinite(raw[k])?Math.max(0,Math.min(4096,raw[k])):0;
 return {id:raw.id,label:String(raw.label||raw.app||'Android widget').slice(0,120),minWidth:size('minWidth'),minHeight:size('minHeight'),
  minResizeWidth:size('minResizeWidth'),minResizeHeight:size('minResizeHeight'),
  maxResizeWidth:size('maxResizeWidth'),maxResizeHeight:size('maxResizeHeight'),resizeMode:Number(raw.resizeMode)&3};
}
function fits(raw,width,height){
 const x=(raw.resizeMode&1)&&raw.minResizeWidth>0?raw.minResizeWidth:raw.minWidth;
 const y=(raw.resizeMode&2)&&raw.minResizeHeight>0?raw.minResizeHeight:raw.minHeight;
 // Zero means the provider has not supplied a maximum. Ignore inconsistent metadata.
 const maxX=raw.maxResizeWidth>0&&raw.maxResizeWidth>=x?raw.maxResizeWidth:Infinity;
 const maxY=raw.maxResizeHeight>0&&raw.maxResizeHeight>=y?raw.maxResizeHeight:Infinity;
 return Number.isFinite(width)&&Number.isFinite(height)&&width+1>=x&&height+1>=y&&width-1<=maxX&&height-1<=maxY;
}
function placement(s,rect,bounds){
 const clipped={left:Math.max(0,rect.left,bounds.left),top:Math.max(0,rect.top,bounds.top),
  right:Math.min(s.width,rect.right,bounds.right),bottom:Math.min(s.height,rect.bottom,bounds.bottom)};
 // Don't scale or shift the provider UI if partly obscured. The original tile
 // remains under its normal board controls until fully visible again.
 if(clipped.right-clipped.left<rect.width-.75||clipped.bottom-clipped.top<rect.height-.75||
    clipped.right-clipped.left<12||clipped.bottom-clipped.top<12)return null;
 return {left:clipped.left,top:clipped.top,width:clipped.right-clipped.left,height:clipped.bottom-clipped.top,viewportWidth:s.width};
}
if(typeof module==='object'&&module.exports)module.exports={ids,widgetData,fits,placement};
if(!doc)return;
const native=()=>root.TablohDriveNative?.plugin('TablohWidgets');
const available=()=>root.Capacitor?.getPlatform?.()==='android'&&!!native();
const list=()=>native().listProviders();
const bind=key=>native().bind({key});
const preview=key=>native().preview({key});
const remove=id=>{try{void native()?.remove({id}).catch(()=>{})}catch{}};
let raf=0,last='',leaving=false,ready=false,observer,resize,sequence=0;
const nodes=new Map();
function sync(widgets,force=false){
 const key=JSON.stringify(widgets);
 if(!force&&key===last)return;
 last=key;const marker=++sequence;
 try{void native()?.sync({widgets}).then(result=>{
  if(marker!==sequence)return;
  const shown=new Set(result?.shown||[]),missing=new Set(result?.missing||[]);
  nodes.forEach((_,n)=>{const id=Number(n.dataset.androidWidget);n.toggleAttribute('data-hosted-widget',shown.has(id));n.toggleAttribute('data-missing-widget',missing.has(id));});
 }).catch(()=>{if(marker===sequence){last='';nodes.forEach((_,n)=>n.removeAttribute('data-hosted-widget'));}})}catch{last=''}
}
function hide(){if(raf){root.cancelAnimationFrame(raf);raf=0;}sync([]);}
const overlays='dialog[open],details.runtime-menu[open],#cockpit>details[open],.tabloh-map-expanded,[data-live-design],[data-theme-board-editing],.notification-layer,.sheet-shade,#tablohQuickNav:not([hidden]),#parked-video-panel:not([hidden])';
const covered=()=>[...doc.querySelectorAll(overlays)].some(n=>n.getClientRects().length>0&&root.getComputedStyle(n).visibility!=='hidden');
function paint(){
 raf=0;
 if(!ready||leaving||doc.hidden||doc.body.dataset.runtime!=='autohome'||covered()){hide();return}
 const stage=doc.querySelector('#cockpit>.auto-stage'),vb=stage?.getBoundingClientRect();
 if(!vb||!stage.getClientRects().length){hide();return}
 const widgets=[];
 for(const [n,item] of nodes){
  if(!n.isConnected||n.hidden||!n.getClientRects().length||root.getComputedStyle(n).visibility==='hidden')continue;
  const p=placement({width:root.innerWidth,height:root.innerHeight},n.getBoundingClientRect(),vb);
  if(p&&fits(item,p.width,p.height))widgets.push({...p,id:Number(n.dataset.androidWidget),radius:parseFloat(root.getComputedStyle(n).borderTopLeftRadius)||0,
   interactive:root.TablohProHomeAppearance?.canEdit?.()===true});
 }
 sync(widgets);
}
function schedule(){
 if(!available()||leaving)return;
 if(doc.hidden||covered()){hide();return}
 if(!raf)raf=root.requestAnimationFrame(paint);
}
function configureTile(n,value){
 const item=widgetData(value);
 if(!item)return;
 nodes.set(n,item);resize?.observe(n);
 n.dataset.androidWidget=String(item.id);
 if(n.dataset.widgetLabel!==item.label){
  n.dataset.widgetLabel=item.label;
  const label=doc.createElement('span');label.className='android-widget-caption';label.textContent=item.label;
  const status=doc.createElement('small');status.textContent=doc.documentElement.lang==='en'?'Widget unavailable':'الويدجت مش متاح';
  n.replaceChildren(label,status);
 }
 schedule();
}
function dismissTile(n){nodes.delete(n);resize?.unobserve(n);schedule();}
doc.addEventListener('tabloh-cockpit-visible',()=>{
 if(!available()||doc.body.dataset.runtime!=='autohome')return;
 ready=true;
 resize=new ResizeObserver(schedule);nodes.forEach((_,n)=>resize.observe(n));
 const stage=doc.querySelector('#cockpit>.auto-stage');if(stage)resize.observe(stage);
 observer=new MutationObserver(schedule);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,
  attributeFilter:['open','hidden','class','style','data-theme-board-editing','data-live-design','data-driving-safety','data-home-grid-hidden']});
 doc.addEventListener('visibilitychange',schedule);root.addEventListener('resize',schedule);root.addEventListener('scroll',schedule,true);
 for(const name of ['tabloh-speed','tabloh-drive-navigation-summary','tabloh-trip-summary'])root.addEventListener(name,schedule);
 root.visualViewport?.addEventListener('resize',schedule);root.visualViewport?.addEventListener('scroll',schedule);
 native()?.addListener?.('widgetsResume',()=>{last='';schedule()});
 root.addEventListener('tabloh-cockpit-leaving',()=>{leaving=true;hide()});
 root.addEventListener('pagehide',e=>{leaving=true;hide();if(!e.persisted){observer?.disconnect();resize?.disconnect();}});
 root.addEventListener('pageshow',e=>{if(e.persisted){leaving=false;last='';schedule()}});
 schedule();
},{once:true});
root.TablohAndroidWidgets=Object.freeze({ids,available,widgetData,fits,list,bind,preview,remove,configureTile,dismissTile,schedule});
})(globalThis);

