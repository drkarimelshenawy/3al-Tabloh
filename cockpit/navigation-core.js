(function(root){'use strict';
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
 function meters(a,b){const r=Math.PI/180,x=(b[1]-a[1])*r,y=(b[0]-a[0])*r,s=Math.sin(x/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(y/2)**2;return 6371000*2*Math.atan2(Math.sqrt(s),Math.sqrt(Math.max(0,1-s)))}
 function route(raw){
  const coords=raw?.geometry?.coordinates;
  if(!Array.isArray(coords)||coords.length<2||coords.length>200000||!coords.every(valid)||!Number.isFinite(raw.distance)||!Number.isFinite(raw.duration)||raw.distance<0||raw.duration<0)throw Error('invalid-route');
  const steps=(raw.legs||[]).flatMap(leg=>leg.steps||[]);if(!steps.length||steps.some(x=>!valid(x.maneuver?.location)))throw Error('invalid-route-steps');
  let sum=0;const cumulative=[0];for(let i=1;i<coords.length;i++){sum+=meters(coords[i-1],coords[i]);cumulative.push(sum)}
  // The OSRM and local road engines put maneuvers at vertices. Measure
  // them in travel order so a hairpin or crossing doesn't skip a turn.
  const vertices=new Map();coords.forEach((point,i)=>{const key=point.join(',');if(!vertices.has(key))vertices.set(key,[]);vertices.get(key).push(i)});
  let cursor=0;
  const maneuverAlong=steps.map((step,i)=>{
   const m=step.maneuver;if(m.type==='arrive'&&i===steps.length-1)return sum;
   const indexes=vertices.get(m.location.join(','))||[];
   let lo=0,hi=indexes.length;while(lo<hi){const mid=(lo+hi)>>1;if(indexes[mid]<cursor)lo=mid+1;else hi=mid}
   const offset=Number(steps[i-1]?.distance)||0,target=cumulative[cursor]+Math.max(0,offset)*sum/(raw.distance||sum||1);
   if(indexes[lo]!==undefined){
    while(indexes[lo+1]!==undefined&&Math.abs(cumulative[indexes[lo+1]]-target)<Math.abs(cumulative[indexes[lo]]-target))lo++;
    cursor=indexes[lo];
   }else{
    // Tolerate rounding differences without crossing back over a prior leg.
    // Use the neighboring maneuver's route distance to bound the estimate.
    while(cursor+1<cumulative.length&&Math.abs(cumulative[cursor+1]-target)<Math.abs(cumulative[cursor]-target))cursor++;
   }
   return cumulative[cursor];
  });
  const waypointSteps=[];
  if(raw.tablohVia!==undefined){
   const via=raw.tablohVia,legs=raw.legs;
   if(!Array.isArray(via)||via.length>10||!via.every(valid)||!Array.isArray(legs)||legs.length!==via.length+1)throw Error('invalid-waypoint-legs');
   let offset=0;
   for(let i=0;i<via.length;i++){
    const leg=legs[i],last=leg?.steps?.at(-1);
    if(!last||last.maneuver.type!=='arrive'||meters(last.maneuver.location,via[i])>300)throw Error('invalid-waypoint-arrival');
    offset+=leg.steps.length;waypointSteps.push(offset-1);
   }
  }
  return {...raw,steps,cumulative,maneuverAlong,waypointSteps,length:sum,matchBlocks:buildMatchBlocks(coords)};
 }
 // Consecutive chunks keep crossings in travel order, but skip distant geometry
 // using a lower bound on its great-circle distance.
 function buildMatchBlocks(coords){
  const out=[];for(let from=0;from<coords.length-1;from+=48){
   const to=Math.min(from+48,coords.length-1),p=coords[from];let west=p[0],east=p[0],south=p[1],north=p[1];
   for(let i=from+1;i<=to;i++){const [x,y]=coords[i];west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y)}
   out.push({from,to,west,east,south,north,cos:Math.cos(Math.max(Math.abs(south),Math.abs(north))*Math.PI/180)});
  }return out;
 }
 function lowerDistance(block,point,cos){
  const d=(x,a,b)=>Math.max(0,a-x,x-b);
  const lat=d(point[1],block.south,block.north),lon=Math.min(d(point[0],block.west,block.east),d(point[0]+360,block.west,block.east),d(point[0]-360,block.west,block.east));
  const r=Math.PI/360,h=Math.sin(lat*r)**2+cos*block.cos*Math.sin(lon*r)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))-.001;
 }
 function progress(r,point,hint=null){
  if(!valid(point))throw Error('invalid-position');let index=0,away=Infinity,along=0,local=null;const coords=r.geometry.coordinates;
  const bounded=Number.isFinite(hint?.along),scale=Math.cos(point[1]*Math.PI/180);
  const minAlong=bounded?Math.max(0,hint.along-45):0,maxAlong=bounded?hint.along+(hint.forward||100):0;
  const blocks=r.matchBlocks||buildMatchBlocks(coords),bounds=new Float64Array(blocks.length);let seed=0;
  for(let j=0;j<blocks.length;j++){bounds[j]=lowerDistance(blocks[j],point,scale);if(bounds[j]<bounds[seed])seed=j}
  function project(block,lower){
   const possibleLocal=bounded&&r.cumulative[block.to]>=minAlong&&r.cumulative[block.from]<=maxAlong;
   if(lower>away&&(!possibleLocal||(local&&lower>local.away)))return;
   for(let i=block.from;i<block.to;i++){
    const a=coords[i],b=coords[i+1],dx=(b[0]-a[0])*scale,dy=b[1]-a[1],px=(point[0]-a[0])*scale,py=point[1]-a[1];
    const denominator=dx*dx+dy*dy,t=denominator?Math.max(0,Math.min(1,(px*dx+py*dy)/denominator)):0;
    const projected=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=meters(point,projected);
    const at=r.cumulative[i]+t*(r.cumulative[i+1]-r.cumulative[i]);
    if(d<away||(d===away&&i<index)){away=d;index=i;along=at}
    if(possibleLocal&&at>=minAlong&&at<=maxAlong&&(!local||d<local.away||(d===local.away&&i<local.index)))local={away:d,along:at,index:i};
   }
  }
  if(blocks.length){project(blocks[seed],bounds[seed]);for(let k=0;k<blocks.length;k++)if(k!==seed)project(blocks[k],bounds[k])}
  // Where roads run alongside or across themselves, prefer the continuous
  // fix unless it is clearly off-route. Do not jump ahead through the loop.
  if(local&&local.away<=Math.min(70,away+22)){({away,along,index}=local)}
  else if(bounded&&(along<hint.along-45||along>hint.along+(hint.forward||100))){away=Math.max(71,local?.away||71);along=hint.along}
  const remaining=Math.max(0,r.length-along),seconds=r.length?remaining/r.length*r.duration:0;return {index,away,along,remaining,seconds};
 }

 function upcoming(r,point,{along=null,lastPoint=null,stepIndex=1,accuracy=null,speed=null,confirmedStops=0}={}){
  const forward=valid(lastPoint)?Math.max(70,meters(lastPoint,point)*1.75+45):100;
  const p=progress(r,point,along===null?null:{along,forward});
  if(p.away>70)return {...p,offRoute:true};
  const last=r.steps.length-1;
  const waypoints=r.waypointSteps||[];
  const confirmed=Number.isInteger(confirmedStops)&&confirmedStops>=0&&confirmedStops<=waypoints.length?confirmedStops:0;
  const next=waypoints[confirmed]??last,minimum=confirmed?waypoints[confirmed-1]+1:0;
  let index=Math.min(next,Math.max(minimum,stepIndex));
  while(index<next&&p.along>r.maneuverAlong[index]+9)index++;
  const step=r.steps[index],arrival=step.maneuver.type==='arrive';
  const waypoint=confirmed<waypoints.length&&index===next;
  const metersToTurn=Math.max(0,r.maneuverAlong[index]-p.along);
  const reliable=accuracy===null||(Number.isFinite(accuracy)&&accuracy>0&&accuracy<=25);
  const near=arrival&&reliable&&meters(point,step.maneuver.location)<=25&&(!Number.isFinite(speed)||speed<=9);
  const waypointReached=waypoint&&near&&Math.abs(p.along-r.maneuverAlong[index])<=25;
  if(waypoint&&!waypointReached&&p.along>r.maneuverAlong[index]+35)return {...p,index,step,offRoute:true,missedWaypoint:true};
  const arrived=arrival&&!waypoint&&near&&p.remaining<=25;
  const stage=waypoint?(waypointReached?'waypoint':metersToTurn<=220?'waypoint-approach':null):arrived?'arrived':arrival?(metersToTurn<=220?'arrival-approach':null):metersToTurn<=22?'now':metersToTurn<=220?'advance':null;
  return {...p,index,step,metersToTurn,arrived,stage,waypoint,waypointReached};
 }
 function instruction(step,lang){const en=lang==='en',m=step.maneuver||{},modifier=m.modifier||'',words={left:['يسارًا','left'],right:['يمينًا','right'],'slight left':['قليلًا لليسار','slight left'],'slight right':['قليلًا لليمين','slight right'],'sharp left':['يسارًا بحدة','sharp left'],'sharp right':['يمينًا بحدة','sharp right'],straight:['مباشرة','straight'],uturn:['ارجع للخلف','make a U-turn']};
  const direction=words[modifier]?.[en?1:0]||(en?'ahead':'إلى الأمام'),name=String(step.name||'').slice(0,100);
  if(m.type==='arrive')return en?'You have arrived':'وصلت إلى الوجهة';
  if(m.type==='depart')return name?(en?'Head onto ':'ابدأ على ')+name:(en?'Head out':'انطلق');
  if(modifier==='uturn')return en?'Make a U-turn':'استدر للعودة';
  if(['merge','fork','on ramp','off ramp'].includes(m.type)){const lead={merge:['اندمج باتجاه ','Merge '],fork:['الزم الاتجاه ','Keep '],'on ramp':['اسلك المدخل ','Take the ramp '],'off ramp':['اسلك المخرج ','Take the exit ']}[m.type][en?1:0];return lead+direction+(name?' · '+name:'')}
  if(m.type==='roundabout'||m.type==='rotary')return (en?'At the roundabout take exit ':'عند الدوار اسلك المخرج ')+(m.exit||'')+(name?' · '+name:'');
  return (modifier==='straight'?(en?'Continue ':'استمر '):(en?'Turn ':'انعطف '))+direction+(name?' · '+name:'');
 }
 const api={valid,meters,route,progress,upcoming,instruction};root.TablohNavigationCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
