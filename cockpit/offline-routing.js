/* Local directed road graph routing. No map-tile prefetch or fabricated road data. */
(function(root){'use strict';
 const geo=()=>root.TablohNavigationCore||(typeof require==='function'?require('./navigation-core.js'):null);
 function validate(pack){
  if(!pack||pack.schema!=='tabloh-offline-roads/1'||pack.profile!=='motorcar-directed-turn-aware'||typeof pack.id!=='string'||!/^[a-z0-9_-]{1,64}$/.test(pack.id)||typeof pack.name!=='string'||pack.name.length>160||!/^https:\/\//.test(pack.source||'')||typeof pack.license!=='string'||!pack.license||pack.license.length>100||typeof pack.attribution!=='string'||!pack.attribution||pack.attribution.length>500||!/^\d{4}-\d{2}-\d{2}$/.test(pack.updated||''))throw Error('invalid-region-metadata');
  if(!Array.isArray(pack.nodes)||pack.nodes.length<2||pack.nodes.length>50000||!pack.nodes.every(geo().valid)||!Array.isArray(pack.edges)||pack.edges.length>200000)throw Error('invalid-road-graph');
  for(const e of pack.edges)if(!Array.isArray(e)||e.length<4||!Number.isInteger(e[0])||!Number.isInteger(e[1])||!pack.nodes[e[0]]||!pack.nodes[e[1]]||!Number.isFinite(e[2])||!Number.isFinite(e[3])||e[2]<0||e[3]<=0||e[2]>1e6||e[3]>1e6)throw Error('invalid-road-edge');
  return pack;
 }
 function nearest(pack,point){let selected=-1,distance=Infinity;pack.nodes.forEach((p,i)=>{const m=geo().meters(p,point);if(m<distance){selected=i;distance=m}});if(distance>200)throw Error('point-outside-loaded-roads');return selected}
 function route(pack,from,to){
  validate(pack);const start=nearest(pack,from),end=nearest(pack,to),adj=pack.nodes.map(()=>[]);
  pack.edges.forEach(e=>adj[e[0]].push(e));
  const distances=new Float64Array(pack.nodes.length);distances.fill(Infinity);distances[start]=0;const parents=new Map(),heap=[];
  function push(item){heap.push(item);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(heap[p][0]<=item[0])break;heap[i]=heap[p];i=p}heap[i]=item}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1][0]<heap[child][0])child++;if(heap[child][0]>=last[0])break;heap[i]=heap[child];i=child}heap[i]=last}return first}
  push([0,start]);while(heap.length){const [cost,node]=pop();if(cost!==distances[node])continue;if(node===end)break;for(const e of adj[node]){const next=cost+e[3];if(next<distances[e[1]]){distances[e[1]]=next;parents.set(e[1],e);push([next,e[1]])}}}
  if(!Number.isFinite(distances[end]))throw Error('no-offline-route');
  const edges=[];let node=end;while(node!==start){const e=parents.get(node);if(!e||edges.length>pack.nodes.length)throw Error('invalid-route-chain');edges.push(e);node=e[0]}edges.reverse();
  if(!edges.length)throw Error('already-at-destination');
  const coordinates=[pack.nodes[start],...edges.map(e=>pack.nodes[e[1]])];let distance=0;
  const steps=edges.map((e,i)=>{distance+=e[2];const a=coordinates[Math.max(0,i-1)],b=coordinates[i],c=coordinates[i+1];let modifier='straight';if(i>0){const angle=Math.atan2((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))*180/Math.PI;if(Math.abs(angle)>25)modifier=angle>0?'left':'right'}return {name:String(e[4]||''),distance:e[2],duration:e[3],maneuver:{location:b,type:i?'turn':'depart',modifier}}});
  steps.push({name:'',distance:0,duration:0,maneuver:{type:'arrive',location:coordinates.at(-1)}});
  return geo().route({distance,duration:distances[end],geometry:{type:'LineString',coordinates},legs:[{steps}],offlineRegion:pack.id});
 }
 const api={validate,route,nearest};root.TablohOfflineRouting=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
