/* Optional OSM place packs. Suggestions never call a network provider. */
(function(root){
 'use strict';
 const kinds={
  pharmacy:'صيدليه صيدليات دوا',hospital:'مستشفي مستشفيات', clinic:'عياده', restaurant:'مطعم مطاعم اكل',
  cafe:'قهوه كافيه',fuel:'بنزينه بنزين وقود',atm:'صراف ماكينه',bank:'بنك', supermarket:'سوبر ماركت',bakery:'فرن مخبز',
  school:'مدرسه',university:'جامعه',place_of_worship:'',parking:'جراج ركنه',hotel:'فندق',station:'محطه',doctors:'دكتور طبيب'
 };
 function tokens(s){
  return String(s).toLowerCase().normalize('NFKD').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)%16))
   .replace(/[\p{M}ـ]/gu,'').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
   .match(/[\p{L}\p{N}]+/gu)?.map(w=>w.replace(/^ال(?=[ء-ي]{3})/,'')).filter(w=>!['ش','شارع','st','street'].includes(w))||[];
 }
 function near(a,b){
  if(a.length<4||b.length<4||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  if(a.length===b.length)return a.slice(i+1)===b.slice(i+1)||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
  return a.length>b.length?a.slice(i+1)===b.slice(i):a.slice(i)===b.slice(i+1);
 }
 function validate(pack,meta){
  if(pack?.schema!=='tabloh-search/1'||pack.id!==meta.id||!Array.isArray(pack.places)||pack.places.length!==meta.count||meta.count>25000)throw Error('invalid-place-pack');
  const [w,s,e,n]=meta.bounds;
  for(const r of pack.places){
   if(!Array.isArray(r)||r.length!==6||!r[0]||!r.slice(0,4).every(t=>typeof t==='string'&&t.length<=350)||
    !Number.isFinite(r[4])||!Number.isFinite(r[5])||r[4]<w||r[4]>e||r[5]<s||r[5]>n)throw Error('invalid-place');
  }
 }
 function index(pack,meta){
  validate(pack,meta);
  const area=tokens(meta.name+' '+meta.en+' '+(meta.en.includes('Alexandria')?'اسكندريه اسكندريا alex '+(meta.id==='poi-raml'?'ramleh':''):meta.id==='poi-tahrir'?'مصر وسط البلد downtown':''));
  const dictionary=new Map();
  const rows=pack.places.map(([name,aliases,kind,number,x,y],i)=>{
   const words=new Set(tokens(name+' '+number));
   for(const word of new Set([...words,...tokens(aliases+' '+kind+' '+(kinds[kind]||''))])){
    if(!dictionary.has(word))dictionary.set(word,[]);
    dictionary.get(word).push(words.has(word)?i:~i);
   }
   return {name,number,kind,area:meta.name,en:meta.en,location:[x,y]};
  });
  return {rows,dictionary,area};
 }
 // Keep ranking and dictionary order identical to the original linear scan.
 const lookupCache=new WeakMap();
 function termMatches(dictionary,term){
  let state=lookupCache.get(dictionary);
  if(!state){
   const ordered=[...dictionary.keys()],lengths=new Map();
   for(let i=0;i<ordered.length;i++){
    const size=ordered[i].length;
    if(!lengths.has(size))lengths.set(size,[]);
    lengths.get(size).push(i);
   }
   state={ordered,lengths,sorted:ordered.map((_,i)=>i).sort((a,b)=>ordered[a]<ordered[b]?-1:ordered[a]>ordered[b]?1:0),cache:new Map(),cachedWords:0};
   lookupCache.set(dictionary,state);
  }
  if(state.cache.has(term)){
   const hit=state.cache.get(term);state.cache.delete(term);state.cache.set(term,hit);return hit;
  }
  const {ordered,lengths,sorted}=state,candidates=new Map();
  const prefix=term.length>=2&&!/\d/.test(term);
  let lo=0,hi=sorted.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(ordered[sorted[mid]]<term)lo=mid+1;else hi=mid}
  for(let k=lo;k<sorted.length;k++){
   const i=sorted[k],word=ordered[i];
   if(word===term)candidates.set(i,16);
   else if(prefix&&word.startsWith(term))candidates.set(i,10);
   else break;
  }
  if(term.length>=4&&!/\d/.test(term)){
   for(let n=Math.max(4,term.length-1);n<=term.length+1;n++){
    for(const i of lengths.get(n)||[]){
     if(!candidates.has(i)&&near(term,ordered[i]))candidates.set(i,4);
    }
   }
  }
  const result=[...candidates].sort((a,b)=>a[0]-b[0]).map(([i,rank])=>[dictionary.get(ordered[i]),rank]);
  if(result.length<=2048){
   while(state.cache.size&&(state.cache.size>=48||state.cachedWords+result.length>8192)){
    const key=state.cache.keys().next().value;state.cachedWords-=state.cache.get(key).length;state.cache.delete(key);
   }
   state.cache.set(term,result);state.cachedWords+=result.length;
  }
  return result;
 }
 function search(groups,query,point,meters){
  if(query.length>160)return [];
  const terms=[...new Set(tokens(query))];
  if(!terms.length||terms.length>12)return [];
  const out=[];
  for(const {rows,dictionary,area} of groups){
   const scores=new Uint16Array(rows.length),weights=new Uint8Array(rows.length);
   let candidates=null;
   for(const term of terms){
    const prefix=term.length>=2&&!/\d/.test(term);
    const areaMatch=area.some(w=>w===term||(prefix&&w.startsWith(term)));
    weights.fill(areaMatch?3:0);
    const hits=[];
    for(const [ids,rank] of termMatches(dictionary,term)){
     for(const id of ids){
      const i=id<0?~id:id;
      if(weights[i]<=3)hits.push(i);
      const weight=id>=0?rank:rank===16?11:rank===10?7:4;
      if(weight>weights[i])weights[i]=weight;
     }
    }
    if(!areaMatch&&!candidates)candidates=hits;
    else if(candidates&&!areaMatch)candidates=candidates.filter(i=>weights[i]);
    if(candidates&&!candidates.length)break;
    // A district token can narrow results, but must not produce every address by itself.
    for(const i of hits)scores[i]+=weights[i];
   }
   for(const i of candidates||scores.keys()){
    if(!scores[i])continue;
    const row=rows[i],distance=point&&meters?meters(point,row.location):Infinity;
    out.push({row,score:scores[i],distance});
   }
  }
  out.sort((a,b)=>b.score-a.score||a.distance-b.distance);
  const seen=new Set(),results=[];
  for(const {row,distance} of out){
   const key=row.name+'|'+row.number+'|'+row.location.map(x=>x.toFixed(3));
   if(seen.has(key))continue;
   seen.add(key);results.push({...row,distance});if(results.length===8)break;
  }
  return results;
 }
 const loaded=new Map(),cacheName='tabloh-place-index-v1',key=m=>new URL('/__tabloh_places/'+m.id,root.location.origin).href;
 const download=()=>root.TablohRegionDownload;
 async function restore(meta){
  const cache=await root.caches.open(cacheName),saved=await cache.match(key(meta));
  if(!saved)return;
  const bytes=new Uint8Array(await saved.arrayBuffer());
  const pack=await download().verify(meta,bytes,p=>validate(p,meta));
  loaded.set(meta.id,index(pack,meta));
 }
 async function install(meta,options){
  const result=await download().transfer(meta,p=>validate(p,meta),options);
  const rows=index(result.pack,meta);
  await (await root.caches.open(cacheName)).put(key(meta),new Response(result.raw));
  loaded.set(meta.id,rows);await result.complete();
 }
 async function remove(meta){
  await (await root.caches.open(cacheName)).delete(key(meta));loaded.delete(meta.id);
 }
 // Longitude/latitude clipping with a small Egypt-specific margin for corridor discovery.
 function overlaps(bounds,points,rectangle=false){
  if(!Array.isArray(points)||points.length<2)return false;
  const [w,s,e,n]=bounds;
  if(rectangle){
   const [[x,y],[a,b]]=points;
   return Math.min(x,a)<=e&&Math.max(x,a)>=w&&Math.min(y,b)<=n&&Math.max(y,b)>=s;
  }
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[a,b]=points[i];
   let low=0,high=1;
   for(const [start,delta,min,max] of [[x,a-x,w-.0054,e+.0054],[y,b-y,s-.0045,n+.0045]]){
    if(delta===0){if(start<min||start>max)high=-1;continue}
    const u=(min-start)/delta,v=(max-start)/delta;
    low=Math.max(low,Math.min(u,v));high=Math.min(high,Math.max(u,v));
   }
   if(low<=high)return true;
  }
  return false;
 }
 const api={overlaps,tokens,index,search,restore,install,remove,has:id=>loaded.has(id),
  suggest:(query,point,meters)=>search(loaded.values(),query,point,meters)};
 root.TablohDistrictSearch=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
