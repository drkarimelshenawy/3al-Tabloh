(function(root){
 'use strict';
 const id='cairo-suez-balanced-v1', name='القاهرة – السويس / Cairo–Suez', zoomSize=2**14;
 const x=lon=>Math.floor((lon+180)*zoomSize/360);
 const y=lat=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*zoomSize/2);

 // Test every tile in the segment's buffered envelope against the actual archive index.
 function covers(rows,points,margin){
  if(!rows||!Array.isArray(points)||points.length<2||!Number.isFinite(margin)||margin<0)return false;
  let previous;
  for(const current of points){
   if(!Array.isArray(current)||current.length!==2||!current.every(Number.isFinite)||
      current[0]<31||current[0]>33||current[1]<29||current[1]>31)return false;
   if(previous){
    const dy=margin/110574;
    const dx=margin/(111000*Math.cos((Math.max(previous[1],current[1])+dy)*Math.PI/180));
    const left=x(Math.min(previous[0],current[0])-dx),right=x(Math.max(previous[0],current[0])+dx);
    const top=y(Math.max(previous[1],current[1])+dy),bottom=y(Math.min(previous[1],current[1])-dy);
    for(let row=top;row<=bottom;row++){
     if(!rows[row]?.some(([first,last])=>first<=left&&right<=last))return false;
    }
   }
   previous=current;
  }
  return true;
 }

 function connect(cap,onChange){
  if(cap?.getPlatform?.()!=='android'||!cap.isPluginAvailable?.('TablohOfflineTrip'))return null;
  const plugin=root.TablohDriveNative?.plugin('TablohOfflineTrip')||cap.registerPlugin('TablohOfflineTrip');
  let state,refreshing;
  const region={id,name,nativeTrip:true};
  const wifiKey='tabloh.offline-trip.wifi-only';
  let wifiOnly=false;
  try{wifiOnly=root.localStorage?.getItem(wifiKey)==='true';}catch{}
  function setWifiOnly(value){
   wifiOnly=!!value;
   try{root.localStorage?.setItem(wifiKey,String(wifiOnly));}catch{}
  }

  async function refresh(){
   if(!refreshing)refreshing=plugin.info().then(info=>{state=info;return state}).finally(()=>{refreshing=null});
   return refreshing;
  }
  refresh().then(onChange).catch(()=>{});
  return {
   get region(){return region;},
   get info(){return state;},
   get wifiOnly(){return wifiOnly;},
   setWifiOnly,
   async remove(){await plugin.remove();return refresh();},
   plan(points,margin){
    if(!state||!covers(state.coverageRows,points,margin))return null;
    return {state:state.installed?'installed':'available',region,bytes:state.installed?0:state.total,
     remaining:Math.max(0,state.total-state.received)};
   },
   async download(signal,report){
    signal.throwIfAborted();
    const pause=()=>{void plugin.pause().catch(()=>{})};
    signal.addEventListener('abort',pause,{once:true});
    let busy=false;
    const progress=setInterval(async()=>{
     if(busy)return;
     busy=true;
     try{const info=await refresh();report({received:info.received,total:info.total})}catch{}finally{busy=false}
    },500);
    try{await plugin.download({wifiOnly});await refresh();return !!state?.installed}
    finally{clearInterval(progress);signal.removeEventListener('abort',pause);await refresh().catch(()=>{})}
   },
   async route(from,to,alternatives,core){
    if(!state?.installed)return null;
    const result=await plugin.route({from,to,alternatives});
    if(result?.code!=='Ok')return null;
    const normalized=[];
    for(const raw of (result.routes||[]).slice(0,4)){
     try{
      const parsed=core.route(raw),points=parsed.geometry.coordinates;
      if(core.meters(from,points[0])<=300&&core.meters(to,points.at(-1))<=300)
       normalized.push({...parsed,source:'downloaded',area:name});
     }catch{}
    }
    return normalized.length?normalized:null;
   }
  };
 }
 root.TablohNativeTrip={connect,covers};
 if(typeof module==='object'&&module.exports)module.exports=root.TablohNativeTrip;
})(typeof globalThis!=='undefined'?globalThis:this);
