/* Reports visible Leaflet tile cycles and limits retries without replacing the map. */
(function(root){
'use strict';
const RETRY_DELAYS=[2000,6000],LOAD_LIMIT=10000;
const sized=box=>box.clientWidth===undefined||(box.clientWidth>0&&box.clientHeight>0);
function watch(layer,notify){
 let visible=false,loaded=false,failed=false,phase='loading',attempts=0,deadline=null,retry=null;
 const online=()=>root.navigator?.onLine!==false;
 function cancelTimers(){
  root.clearTimeout(deadline);root.clearTimeout(retry);deadline=retry=null;
 }
 function report(next){
  phase=next;
  if(visible)notify(online()?phase:'offline');
 }
 function retryFailed(){
  if(!visible||!online()||retry!==null||attempts>=RETRY_DELAYS.length)return;
  retry=root.setTimeout(()=>{
   retry=null;
   if(visible&&online()&&phase==='failed')layer.redraw();
  },RETRY_DELAYS[attempts++]);
 }
 function loading(){
  cancelTimers();loaded=false;failed=false;report('loading');
  if(visible)deadline=root.setTimeout(()=>{
   deadline=null;
   if(!loaded){report('failed');retryFailed()}
  },LOAD_LIMIT);
 }
 function success(){
  if(!loaded){
   loaded=true;root.clearTimeout(deadline);deadline=null;
   root.clearTimeout(retry);retry=null;attempts=0;
   report(failed?'partial':'ready');
  }
 }
 function error(){
  if(!failed){failed=true;if(loaded)report('partial')}
 }
 function complete(){
  root.clearTimeout(deadline);deadline=null;
  if(!loaded&&failed){report('failed');retryFailed()}
  else if(loaded)report(failed?'partial':'ready');
 }
 function networkLost(){cancelTimers();if(visible)notify('offline')}
 function networkBack(){
  if(!visible)return;
  attempts=0;
  if(phase!=='ready'){layer.redraw();return}
  report(phase);
 }
 const events={loading,tileload:success,tileerror:error,load:complete};
 layer.on(events);
 root.addEventListener('offline',networkLost);
 root.addEventListener('online',networkBack);
 return {
  setVisible(value){
   if(visible===value)return;
   visible=value;
   if(!visible){cancelTimers();return}
   report(phase);
   if(phase==='failed')retryFailed();
   else if(phase==='loading'&&layer.isLoading())deadline=root.setTimeout(()=>{
    deadline=null;if(!loaded){report('failed');retryFailed()}
   },LOAD_LIMIT);
  },
  dispose(){visible=false;cancelTimers();layer.off(events);root.removeEventListener('offline',networkLost);root.removeEventListener('online',networkBack)}
 };
}
const api=Object.freeze({sized,watch});
root.TablohMapTiles=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
