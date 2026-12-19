(function(root){
 'use strict';
 const zoomSize=2**14;
 const validId=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
 const profiles=['economy','balanced','extended'];
 const owns=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 // Older bridges may not emit the two component flags. An explicit flag
 // from a newer bridge has to agree before offline routing is offered.
 const pairedPackage=(pack,profile)=>pack.mapOnly!==true&&profile.installed===true&&
  (!owns(pack,'roadsInstalled')||pack.roadsInstalled===true)&&
  (!owns(profile,'mapInstalled')||profile.mapInstalled===true);
 const validPoint=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&Math.abs(value[0])<=180&&Math.abs(value[1])<=85;
 // Package indexes are external metadata, not evidence until their tile ranges are valid.
 const validTileRange=range=>Array.isArray(range)&&range.length===2&&
  Number.isInteger(range[0])&&Number.isInteger(range[1])&&
  range[0]>=0&&range[0]<=range[1]&&range[1]<zoomSize;
 const x=lon=>Math.max(0,Math.min(zoomSize-1,Math.floor((lon+180)*zoomSize/360)));
 const y=lat=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)*zoomSize/2);

 // Each point of the buffered corridor must have corresponding published vector coverage.
 function covers(rows,points,margin){
  if(!rows||!Array.isArray(points)||points.length<2||!Number.isFinite(margin)||margin<0||margin>10000)return false;
  let previous;
  for(const current of points){
   if(!validPoint(current))return false;
   if(previous){
    if(Math.abs(current[0]-previous[0])>180)return false;
    const dy=margin/110574;
    const dx=margin/(111000*Math.cos((Math.max(Math.abs(previous[1]),Math.abs(current[1]))+dy)*Math.PI/180));
    const left=x(Math.min(previous[0],current[0])-dx),right=x(Math.max(previous[0],current[0])+dx);
    const top=y(Math.max(previous[1],current[1])+dy),bottom=y(Math.min(previous[1],current[1])-dy);
    for(let row=top;row<=bottom;row++){
     const ranges=Object.prototype.hasOwnProperty.call(rows,row)?rows[row]:null;
     if(!Array.isArray(ranges)||!ranges.some(range=>validTileRange(range)&&range[0]<=left&&right<=range[1]))return false;
    }
   }
   previous=current;
  }
  return true;
 }

 // An envelope is descriptive only; route selection still checks every tile.
 function coverageSummary(rows){
  if(!rows||typeof rows!=='object')return null;
  let x0=zoomSize,x1=-1,y0=zoomSize,y1=-1;
  for(const [key,ranges] of Object.entries(rows)){
   const row=Number(key);
   if(!Number.isInteger(row)||row<0||row>=zoomSize||!Array.isArray(ranges))continue;
   for(const range of ranges){
    if(!validTileRange(range))continue;
    const [first,last]=range;
    x0=Math.min(x0,first);x1=Math.max(x1,last);y0=Math.min(y0,row);y1=Math.max(y1,row);
   }
  }
  if(x1<0)return null;
  const lon=col=>col*360/zoomSize-180;
  const lat=row=>Math.atan(Math.sinh(Math.PI*(1-2*row/zoomSize)))*180/Math.PI;
  return [lon(x0),lat(y1+1),lon(x1+1),lat(y0)];
 }
 function packagesOf(info){
  const raw=info?.packages&&typeof info.packages==='object'?Object.entries(info.packages):validId(info?.id)?[[info.id,info]]:[];
  return raw.slice(0,64).flatMap(([packageId,pack])=>{
   if(!validId(packageId)||!pack?.profiles||typeof pack.profiles!=='object'||Array.isArray(pack.profiles))return [];
   const checked={};
   for(const profile of profiles){
    if(!Object.prototype.hasOwnProperty.call(pack.profiles,profile))continue;
    const candidate=pack.profiles[profile];
    if(!candidate||typeof candidate!=='object'||Array.isArray(candidate)||
      !Number.isSafeInteger(candidate.total)||candidate.total<=0)continue;
    checked[profile]={...candidate,installed:pack.mapOnly===true?candidate.mapInstalled===true:pairedPackage(pack,candidate),
     ...(Object.prototype.hasOwnProperty.call(candidate,'mapInstalled')?{mapInstalled:candidate.mapInstalled===true}:{}),
     received:Number.isSafeInteger(candidate.received)?Math.min(candidate.total,Math.max(0,candidate.received)):0};
   }
   if(!Object.keys(checked).length)return [];
   return [{...pack,id:packageId,name:String(pack.name||packageId),profiles:checked,
    installed:(pack.mapOnly===true||pack.installed===true)&&Object.values(checked).some(profile=>profile.installed),downloading:pack.downloading===true,
    ...(Object.prototype.hasOwnProperty.call(pack,'roadsInstalled')?{roadsInstalled:pack.roadsInstalled===true}:{})}];
  });
 }
 // GeoJSON ring membership includes shared borders; holes exclude their interiors.
 function ringLocation(point,ring){
  if(!Array.isArray(ring)||ring.length<4)return -1;
  const [x,y]=point;let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[j],b=ring[i];
   if(!validPoint(a)||!validPoint(b))return -1;
   const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
   if(length>0&&Math.abs((x-a[0])*dy-(y-a[1])*dx)<=1e-9*length&&
      x>=Math.min(a[0],b[0])-1e-9&&x<=Math.max(a[0],b[0])+1e-9&&y>=Math.min(a[1],b[1])-1e-9&&y<=Math.max(a[1],b[1])+1e-9)return 0;
   if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside?1:-1;
 }
 function polygonContains(point,geometry){
  if(!validPoint(point)||!geometry)return false;
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
  if(!Array.isArray(polygons))return false;
  return polygons.some(rings=>Array.isArray(rings)&&rings.length>0&&ringLocation(point,rings[0])>=0&&rings.slice(1).every(ring=>ringLocation(point,ring)!==1));
 }
 // Bounds only prefilter the exact polygon catalog when installed.
 const editionScope=id=>String(id||'').replace(/-20[0-9]{6}$/,'');
 function newestByScope(rows,idOf=row=>row.id){
  const chosen=new Map();
  for(const row of rows){const id=idOf(row),scope=editionScope(id),previous=chosen.get(scope);
   if(!previous||id>idOf(previous))chosen.set(scope,row);
  }
  return [...chosen.values()];
 }
 function governorateMap(packages,point,previous=null,polygons=null){
  if(!validPoint(point)||!Array.isArray(packages))return null;
  const available=packages.filter(p=>p.mapOnly===true&&p.profiles?.balanced?.mapInstalled===true&&validId(p.id))
   .map(p=>({id:p.id,name:p.name,profile:'balanced',bounds:p.profiles.balanced.bounds,mapOnly:true}))
   .filter(p=>Array.isArray(p.bounds)&&p.bounds.length===4&&p.bounds.every(Number.isFinite)&&p.bounds[0]<p.bounds[2]&&p.bounds[1]<p.bounds[3]);
  const inside=(p,pad=0)=>{
   if(polygons)pad=0;
   return point[0]>=p.bounds[0]-pad&&point[0]<=p.bounds[2]+pad&&point[1]>=p.bounds[1]-pad&&point[1]<=p.bounds[3]+pad&&
    (!polygons||polygonContains(point,polygons[p.id.split('-map-')[0]]));
  };
  const current=newestByScope(available);
  const prior=current.find(p=>p.id===previous?.id);
  if(prior&&inside(prior,.001))return prior;
  return current.filter(p=>inside(p)).sort((a,b)=>(a.bounds[2]-a.bounds[0])*(a.bounds[3]-a.bounds[1])-(b.bounds[2]-b.bounds[0])*(b.bounds[3]-b.bounds[1])||a.id.localeCompare(b.id))[0]||null;
 }
 function governorateTracker(){
  let current=null,pending=null,count=0,first=0,last=-Infinity;
  return {
   reset(){current=null;pending=null;count=0;first=0;last=-Infinity;},
   update(packages,point,at,force=false,polygons=null){
    if(!validPoint(point)||!Number.isFinite(at)||(!force&&at<=last))return current;
    last=Math.max(last,at);
    const installed=packages.some(p=>p.id===current?.id&&p.mapOnly===true&&p.profiles?.balanced?.mapInstalled===true);
    const next=governorateMap(packages,point,current,polygons);
    if(!installed||force){current=next;pending=null;count=0;return current;}
    if(next?.id===current?.id){pending=null;count=0;return current;}
    const key=next?.id||'missing';
    if(pending!==key){pending=key;count=1;first=at;}else count++;
    if(count>=3&&at-first>=2000){current=next;pending=null;count=0;}
    return current;
   }
  };
 }
 // Selection hints only: actual successful route geometry remains the acceptance test.
 // Prefer a smaller group covering every stop, then the national graph. Never
 // reject a graph solely on administrative boundaries (roads can cross them).
 function graphOrder(graphs,points,polygons){
  if(!Array.isArray(graphs)||!Array.isArray(points)||points.length<2||!points.every(validPoint))return [];
  const regions=polygons?points.map(point=>Object.entries(polygons).filter(([,geometry])=>polygonContains(point,geometry)).map(([code])=>code)):null;
  const rank=pack=>{
   const codes=new Set(Array.isArray(pack.governorates)?pack.governorates:[]);
   if(codes.size===27)return 1;
   if(regions&&regions.every(options=>options.some(code=>codes.has(code))))return 0;
   return 2;
  };
  const ranked=graphs.filter(p=>p?.installed===true&&validId(p.id)&&Number.isSafeInteger(p.bytes)&&p.bytes>0);
  return newestByScope(ranked).sort((a,b)=>rank(a)-rank(b)||a.bytes-b.bytes||a.id.localeCompare(b.id));
 }
 // Suggest data for the previewed path, not just its endpoints. Published
 // governorate polygons identify regions; this is not a Valhalla route proof.
 function tripDownloads(packages,graphs,points,polygons){
  const empty={maps:[],road:null,complete:false};
  if(!polygons||!Array.isArray(points)||points.length<2||points.length>50000||!points.every(validPoint))return empty;
  const mapsByCode=new Map();
  for(const pack of packages||[]){
   const profile=pack?.profiles?.balanced,code=pack?.id?.match(/^(eg-[a-z0-9]+)-map-/)?.[1];
   if(pack?.mapOnly!==true||!code||!polygons[code]||!Array.isArray(profile?.bounds)||profile.bounds.length!==4)continue;
   const installed=profile.mapInstalled===true,previous=mapsByCode.get(code);
   if(previous&&(previous.installed&&!installed||previous.installed===installed&&previous.id>pack.id))continue;
   mapsByCode.set(code,{code,id:pack.id,name:pack.name,profile:'balanced',bounds:profile.bounds,
    installed:profile.mapInstalled===true,bytes:profile.total,received:profile.received||0,
    installedBytes:profile.total,requiredBytes:profile.requiredBytes});
  }
  const selected=new Set();
  let complete=true,totalSamples=0;
  for(let i=1;i<points.length;i++){
   const [x0,y0]=points[i-1],[x1,y1]=points[i];
   const count=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/.008));
   if((totalSamples+=count)>55000)return empty;
   for(let k=i===1?0:1;k<=count;k++){
    const point=[x0+(x1-x0)*k/count,y0+(y1-y0)*k/count];
    const matches=[...mapsByCode.values()].filter(({bounds:[w,s,e,n],code})=>
     point[0]>=w-.0001&&point[0]<=e+.0001&&point[1]>=s-.0001&&point[1]<=n+.0001&&polygonContains(point,polygons[code]));
    if(!matches.length){complete=false;continue}
    // A point on a shared border can use an already selected or installed map.
    selected.add((matches.find(m=>selected.has(m.code))||matches.find(m=>m.installed)||matches[0]).code);
   }
  }
  const maps=[...selected].map(code=>mapsByCode.get(code));
  const found=complete&&selected.size?[...(graphs||[])].filter(p=>Array.isArray(p.governorates)&&
   [...selected].every(code=>p.governorates.includes(code))).sort((a,b)=>
    Number(!!b.installed)-Number(!!a.installed)||(a.bytes-(a.received||0))-(b.bytes-(b.received||0))||a.bytes-b.bytes)[0]:null;
  const road=found?{...found,requiredBytes:Math.max(0,found.bytes-(found.received||0))+found.installedBytes+8*1024*1024}:null;
  return {maps,road,complete};
 }
 function packageOffers(packages,points,margin,cover=covers){
  if(!Array.isArray(packages)||!Array.isArray(points)||points.length<2||!Number.isFinite(margin)||margin<0||margin>10000)return [];
  const preset=margin>=3000?'extended':margin>=1500?'balanced':'economy';
  const offers=[];
  for(const pack of packages){
   if(!pack?.profiles||pack.mapOnly===true)continue;
   for(const profile of profiles){
    const state=pack.profiles[profile];
    if(!state||!Number.isSafeInteger(state.total)||state.total<=0||!cover(state.coverageRows,points,margin,pack.id,profile))continue;
    const received=Number.isFinite(state.received)?Math.min(state.total,Math.max(0,state.received)):0;
    const installed=pairedPackage(pack,state);
    const remaining=installed?0:state.total-received;
    offers.push({state:installed?'installed':'available',region:{id:pack.id,name:pack.name,nativeTrip:true,profile},
     bytes:remaining,remaining,total:state.total,received});
   }
  }
  return offers.sort((a,b)=>Number(b.state==='installed')-Number(a.state==='installed')||
   Number(b.region.profile===preset)-Number(a.region.profile===preset)||a.remaining-b.remaining||a.total-b.total);
 }
 function selectPack(packages,points,margin,cover=covers){return packageOffers(packages,points,margin,cover)[0]||null;}
 // Restrict a selection to its current covering package/profile pairs.
 function areaPackageChoices(offers,packageId,requested){
  const ids=[...new Set(offers.map(o=>o.region.id))];
  const selected=ids.includes(packageId)?packageId:ids[0]||'';
  const matching=offers.filter(o=>o.region.id===selected);
  const options=profiles.filter(p=>matching.some(o=>o.region.profile===p));
  const profile=options.includes(requested)?requested:matching[0]?.region.profile||'';
  return {ids,selected,options,profile};
 }

 function packageProfileChoice(available,requested){
  const options=profiles.filter(profile=>available&&Object.prototype.hasOwnProperty.call(available,profile)&&available[profile]);
  return {options,selected:options.includes(requested)?requested:options.includes('balanced')?'balanced':options[0]||''};
 }
 function connect(cap,onChange){
  if(cap?.getPlatform?.()!=='android'||!cap.isPluginAvailable?.('TablohOfflineTrip'))return null;
  const plugin=root.TablohDriveNative?.plugin('TablohOfflineTrip')||cap.registerPlugin('TablohOfflineTrip');
  let state,refreshing,packages=[],catalogState='loading',graphPackages=[],boundaryPolygons=null;
  let cache=new WeakMap(),coverageVersion=null;
  const wifiKey='tabloh.offline-trip.wifi-only';
  let wifiOnly=false;
  try{wifiOnly=root.localStorage?.getItem(wifiKey)==='true';}catch{}
  function setWifiOnly(value){
   wifiOnly=!!value;
   try{root.localStorage?.setItem(wifiKey,String(wifiOnly))}catch{}
  }

  async function refresh(){
   if(!refreshing)refreshing=Promise.resolve().then(()=>plugin.info()).then(info=>{
    const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
    if(!record(info)||!record(owns(info,'packages')?info.packages:info.profiles))throw Error('invalid-offline-catalog');
    const next=packagesOf(info);
    // A bridge may refresh the coverage index under the same package ID.
    // Progress-only responses keep memoized route checks, but changed tile rows do not.
    let version=null;
    try{version=JSON.stringify(next.map(pack=>[pack.id,profiles.map(profile=>pack.profiles[profile]?.coverageRows??null)]))}catch{}
    if(version===null||version!==coverageVersion)cache=new WeakMap();
    coverageVersion=version;
    state=info;packages=next;catalogState='ready';
    return state;
   }).finally(()=>{refreshing=null});
   return refreshing;
  }
  let observerTimer;
  async function observeExisting(){
   clearTimeout(observerTimer);
   try{await refresh();}
   catch{
    if(!state){catalogState='error';onChange();}
    return;
   }
   onChange();
   if((state?.transferState||packages.some(pack=>pack.downloading))&&!root.document?.hidden)observerTimer=setTimeout(observeExisting,1500);
  }
  root.document?.addEventListener?.('visibilitychange',()=>{if(!root.document.hidden)void observeExisting()});
  void observeExisting();
  // Read once: do not attach large geometry to every download/progress response.
  if(typeof plugin.governorateBoundaries==='function')void Promise.resolve().then(()=>plugin.governorateBoundaries()).then(result=>{
   const catalog=result?.catalog,polygons=catalog?.polygons;
   if(catalog?.schema==='tabloh-governorate-boundaries/1'&&polygons&&typeof polygons==='object'&&Object.keys(polygons).length===27){
    boundaryPolygons=polygons;onChange();
   }
  }).catch(()=>{});
  const packageInfo=packageId=>packages.find(pack=>pack.id===packageId);
  function planOptions(points,margin){
   if(!Array.isArray(points)||!Number.isFinite(margin))return [];
   let cached=cache.get(points);
   if(!cached){cached={cover:new Map()};cache.set(points,cached)}
   return packageOffers(packages,points,margin,(rows,path,padding,id,profile)=>{
    const key=id+':'+profile+':'+padding;
    if(!cached.cover.has(key))cached.cover.set(key,covers(rows,path,padding));
    return cached.cover.get(key);
   });
  }
  return {
   get info(){return state;},
   get backgroundDownloads(){return state?.backgroundDownloads===true;},
   get catalogState(){return catalogState;},
   retryCatalog(){
    if(catalogState!=='error'||refreshing)return;
    catalogState='loading';void observeExisting();
   },
   get packages(){return packages;},
   get governorateBoundaries(){return boundaryPolygons;},
   get wifiOnly(){return wifiOnly;},
   setWifiOnly,packageInfo,coverageSummary,
   pause:()=>plugin.pause(),
   offlineUpdates:()=>plugin.offlineUpdates(),
   checkOfflineUpdates:()=>plugin.checkOfflineUpdates(),
   setOfflineUpdateChecks:enabled=>plugin.setOfflineUpdateChecks({enabled:enabled===true}),
   downloadOfflineUpdate:key=>plugin.downloadOfflineUpdate({key,wifiOnly}).finally(()=>void observeExisting()),

   async downloadSelection(rows){
    if(state?.backgroundDownloads!==true||!Array.isArray(rows)||!rows.length||rows.length>28||
      rows.some(row=>!validId(row?.id)||!['map','graph','search'].includes(row.kind)||
       (row.kind==='map'&&!packageInfo(row.id)?.profiles[row.profile])))throw Error('invalid-offline-selection');
    const work=plugin.downloadSelection({packs:rows.map(({kind,id,profile})=>({kind,id,profile:kind==='map'?profile:''})),wifiOnly});
    if(!root.document?.hidden)observerTimer=setTimeout(observeExisting,500);
    try{return await work}
    finally{await observeExisting()}
   },
   pauseSelection:()=>plugin.pauseSelection(),
   async searchCatalog(){
    const r=await plugin.searchCatalog();
    return {packages:Array.isArray(r?.packages)?r.packages.filter(p=>validId(p?.id)&&Number.isSafeInteger(p.bytes)&&p.bytes>0):[],busy:r?.busy===true,transferState:r?.transferState};
   },
   async graphCatalog(){
    const r=await plugin.graphCatalog();
    graphPackages=Array.isArray(r?.packages)?r.packages.filter(p=>validId(p?.id)&&Number.isSafeInteger(p.bytes)&&p.bytes>0):[];
    return {packages:graphPackages,busy:r?.busy===true,transferState:r?.transferState};
   },
   get graphPackages(){return graphPackages;},
   async checkDataAvailability({kind,id}={}){
    if(!['graph','search'].includes(kind)||!validId(id))return {state:'unknown'};
    try{
     const result=await plugin.checkDataAvailability({kind,id});
     return {state:['available','unavailable'].includes(result?.state)?result.state:'unknown'};
    }catch{return {state:'unknown'}}
   },
   downloadGraph:packageId=>plugin.graphDownload({packageId,wifiOnly}),
   pauseGraph:()=>plugin.graphPause(),
   removeGraph:packageId=>plugin.graphRemove({packageId}),
   downloadSearch:packageId=>plugin.searchDownload({packageId,wifiOnly}),
   pauseSearch:()=>plugin.searchPause(),
   removeSearch:packageId=>plugin.searchRemove({packageId}),
   async searchPlaces(query,origin){
    if(typeof query!=='string'||query.length>160)return {results:[],installedRegions:0};
    const r=await plugin.searchPlaces({query,...(validPoint(origin)?{origin}:{})});
    return {installedRegions:Number.isInteger(r?.installedRegions)?r.installedRegions:0,
     results:(Array.isArray(r?.results)?r.results:[]).filter(p=>validPoint(p?.location)&&typeof p.name==='string'&&p.name.length>0).slice(0,20)};
   },
   async checkAvailability(pack){
    if(typeof plugin.checkAvailability!=='function')return null;
    const result=await plugin.checkAvailability({packageId:pack.id,profile:pack.profile});
    return result?.published===true;
   },
   async remove(packageId){if(!packageInfo(packageId))throw Error('invalid-trip-package');await plugin.remove({packageId});return refresh();},
   plan(points,margin){return planOptions(points,margin)[0]||null;},
   planOptions,
   async download(signal,report,profile='balanced',requireWifi=false,packageId){
    if(!packageInfo(packageId)?.profiles[profile])throw Error('invalid-trip-package');
    signal.throwIfAborted();
    const pause=()=>{void plugin.pause().catch(()=>{})};
    signal.addEventListener('abort',pause,{once:true});
    const publish=()=>{const pack=packageInfo(packageId)?.profiles[profile];if(pack)report({received:pack.received,total:pack.total})};
    let busy=false;
    const progress=setInterval(async()=>{
     if(busy)return;
     busy=true;
     try{await refresh();publish()}catch{}finally{busy=false}
    },500);
    try{
     publish();
     await plugin.download({packageId,wifiOnly:requireWifi||wifiOnly,profile});
     await refresh();publish();
     return packageInfo(packageId)?.profiles[profile]?.installed===true;
    }finally{clearInterval(progress);signal.removeEventListener('abort',pause);await refresh().catch(()=>{})}
   },
   async route(from,to,alternatives,core,options={}){
    if(!validPoint(from)||!validPoint(to)||!options||typeof options!=='object'||Array.isArray(options))return null;
    const via=options.via===undefined?[]:options.via,costing=options.costing===undefined?'auto':options.costing;
    if(!Array.isArray(via)||via.length>10||!via.every(validPoint)||!['auto','motorcycle'].includes(costing))return null;
    const waypoints=[from,...via,to],extended=via.length>0||costing!=='auto';
    for(const pack of packages){
     if(pack.mapOnly===true)continue;
     const installed=profiles.map(profile=>pack.profiles[profile]).filter(p=>p?.installed===true&&
      waypoints.every(point=>covers(p.coverageRows,[point,point],0)));
     if(!installed.length)continue;
     try{
      const result=await plugin.route({packageId:pack.id,from,to,alternatives:via.length?false:alternatives,...(extended?{via,costing}:{})});
      if(result?.code!=='Ok'||(extended&&(result.tablohCosting!==costing||result.tablohWaypointCount!==waypoints.length)))continue;
      const normalized=[];
      for(const raw of (result.routes||[]).slice(0,4)){
       try{
        if(extended&&(!Array.isArray(raw.legs)||raw.legs.length!==waypoints.length-1||
         !raw.legs.every((leg,i)=>{
          const first=leg?.steps?.[0]?.maneuver?.location,last=leg?.steps?.at(-1)?.maneuver?.location;
          return validPoint(first)&&validPoint(last)&&core.meters(waypoints[i],first)<=300&&core.meters(waypoints[i+1],last)<=300;
         })))continue;
        const parsed=core.route(raw),points=parsed.geometry.coordinates;
        if(core.meters(from,points[0])<=300&&core.meters(to,points.at(-1))<=300&&
          installed.some(p=>covers(p.coverageRows,points,0)))
         normalized.push({...parsed,source:'downloaded',area:pack.name});
       }catch{}
      }
      if(normalized.length)return normalized;
     }catch{}
    }
    // Each graph group must produce a complete local route; no false map-only coverage.
    try{
     const catalog=await this.graphCatalog();
     for(const pack of graphOrder(catalog.packages,waypoints,boundaryPolygons).slice(0,32)){
      try{
       const result=await plugin.route({packageId:pack.id,from,to,via,costing,alternatives:via.length?false:alternatives});
       if(result?.code!=='Ok'||result.tablohCosting!==costing||result.tablohWaypointCount!==waypoints.length)continue;
       const normalized=[];
       for(const raw of (Array.isArray(result.routes)?result.routes:[]).slice(0,4)){
        try{
         if(!Array.isArray(raw.legs)||raw.legs.length!==waypoints.length-1||!raw.legs.every((leg,i)=>{
          const first=leg?.steps?.[0]?.maneuver?.location,last=leg?.steps?.at(-1)?.maneuver?.location;
          return validPoint(first)&&validPoint(last)&&core.meters(waypoints[i],first)<=300&&core.meters(waypoints[i+1],last)<=300;
         }))continue;
         const parsed=core.route(raw),points=parsed.geometry.coordinates;
         if(parsed.distance>0&&parsed.duration>0&&core.meters(from,points[0])<=300&&core.meters(to,points.at(-1))<=300)
          normalized.push({...parsed,source:'downloaded',area:pack.name,tablohGraphId:pack.id});
        }catch{}
       }
       if(normalized.length)return normalized;
      }catch{}
     }
    }catch{}
    return null;
   }
  };
 }
 root.TablohNativeTrip={connect,covers,selectPack,packageOffers,areaPackageChoices,packagesOf,coverageSummary,packageProfileChoice,governorateMap,governorateTracker,polygonContains,graphOrder,tripDownloads};
 if(typeof module==='object'&&module.exports)module.exports=root.TablohNativeTrip;
})(typeof globalThis!=='undefined'?globalThis:this);
