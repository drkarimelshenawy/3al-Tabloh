const ATTRIBUTION = 'Powered by Geoapify · © OpenStreetMap contributors';
const AGE = 86400000;
const TURNS = Object.freeze({
 StartAt: ['depart'], StartAtRight: ['depart','right'], StartAtLeft: ['depart','left'],
 DestinationReached: ['arrive'], DestinationReachedRight: ['arrive','right'], DestinationReachedLeft: ['arrive','left'],
 Straight: ['continue','straight'], SlightRight: ['turn','slight right'], Right: ['turn','right'], SharpRight: ['turn','sharp right'],
 SharpLeft: ['turn','sharp left'], Left: ['turn','left'], SlightLeft: ['turn','slight left'],
 TurnAroundLeft: ['turn','uturn'], TurnAroundRight: ['turn','uturn'],
 ExitRight: ['off ramp','right'], ExitLeft: ['off ramp','left'],
 StayRight: ['fork','slight right'], StayLeft: ['fork','slight left'],
 Merge: ['merge'], MergeRight: ['merge','right'], MergeLeft: ['merge','left'],
 Roundabout: ['roundabout'], FerryEnter: ['notification'], FerryExit: ['notification']
});
const validCoordinate = point => Array.isArray(point) && point.length >= 2 &&
 Number.isFinite(point[0]) && Math.abs(point[0]) <= 180 && Number.isFinite(point[1]) && Math.abs(point[1]) <= 90;
const nonnegative = n => Number.isFinite(n) && n >= 0;
const clean = s => typeof s === 'string' ? s.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 150) : '';
const meters = (a, b) => {
 const rad = Math.PI / 180;
 const q = Math.sin((a[1] - b[1]) * rad / 2) ** 2 +
  Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((a[0] - b[0]) * rad / 2) ** 2;
 return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, q)));
};

function routeInput(data) {
 if (data?.costing !== 'auto' || !Array.isArray(data.locations) || data.locations.length !== 2 ||
     (data.alternates !== undefined && ![0, 1, 2].includes(data.alternates))) return null;
 const points = data.locations.map(p => [p?.lon, p?.lat]);
 if (!points.every(p => validCoordinate(p) && p[1] >= 21.5 && p[1] <= 32.5 && p[0] >= 24 && p[0] <= 37) ||
     meters(points[0], points[1]) < 5) return null;
 return points;
}

function normalize(body, points) {
 if (body?.type !== 'FeatureCollection' || !Array.isArray(body.features)) return [];
 return body.features.slice(0, 1).flatMap(feature => {
  const {geometry, properties} = feature || {};
  const coords = geometry?.type === 'MultiLineString' && geometry.coordinates?.length === 1 ? geometry.coordinates[0] : null;
  const leg = properties?.legs?.length === 1 ? properties.legs[0] : null;
  if (!Array.isArray(coords) || coords.length < 2 || coords.length > 50000 || !coords.every(validCoordinate) ||
      meters(points[0], coords[0]) > 300 || meters(points[1], coords.at(-1)) > 300 ||
      String(properties.distance_units).toLowerCase() !== 'meters' || !nonnegative(properties.distance) || properties.distance === 0 ||
      !nonnegative(properties.time) || !nonnegative(leg?.distance) || !nonnegative(leg?.time) ||
      !Array.isArray(leg?.steps) || leg.steps.length < 2 || leg.steps.length > 5000) return [];
  let prev = -1;
  const steps = [];
  const coordinates = coords.map(p => p.slice(0, 2));
  for (const step of leg.steps) {
   const from = step?.from_index, to = step?.to_index;
   if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from < prev ||
       to < from || to >= coords.length || !nonnegative(step?.distance) || !nonnegative(step?.time)) return [];
   prev = from;
   const instruction = step?.instruction;
   const turn = Object.hasOwn(TURNS, instruction?.type) ? TURNS[instruction.type] : null;
   if (!turn) {
    if (instruction?.type && instruction.type !== 'None') return [];
    continue;
   }
   const [type, modifier] = turn;
   const exit = instruction.roundabout_exit;
   steps.push({name: clean(step.name || instruction.streets?.[0]), distance: step.distance,
    duration: step.time, maneuver: {type, ...(modifier ? {modifier} : {}), location: coordinates[from],
      ...(type === 'roundabout' && Number.isInteger(exit) && exit > 0 && exit <= 20 ? {exit} : {})}});
  }
  if (steps[0]?.maneuver?.type !== 'depart' || steps.at(-1)?.maneuver?.type !== 'arrive' ||
      steps[0].maneuver.location !== coordinates[0] || steps.at(-1).maneuver.location !== coordinates.at(-1)) return [];
  return [{geometry: {type:'LineString',coordinates}, distance:properties.distance, duration:properties.time,
    legs:[{distance:leg.distance,duration:leg.time,steps}], attribution:ATTRIBUTION}];
 });
}

function requestGeoapify(points, apiKey) {
 const url = new URL('https://api.geoapify.com/v1/routing');
 url.search = new URLSearchParams({waypoints: points.map(([lon,lat]) => lat + ',' + lon).join('|'),
  mode:'drive',units:'metric',lang:'en',format:'geojson',details:'instruction_details',apiKey});
 return url;
}

async function readJson(stream, limit) {
 if (!stream) throw Error('empty');
 const reader=stream.getReader(),parts=[];
 let size=0;
 try {
  for (;;) {
   const {value,done}=await reader.read();
   if (done) break;
   size+=value.byteLength;
   if (size>limit) { void reader.cancel().catch(()=>{}); throw Error('size'); }
   parts.push(value);
  }
 } finally { reader.releaseLock(); }
 const bytes=new Uint8Array(size); let offset=0;
 for(const part of parts){ bytes.set(part,offset);offset+=part.byteLength; }
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

function createFetchHandler({apiKey,origin='https://localhost',fetcher=fetch,timeoutMs=3700,
 maxPerDay=300,now=Date.now,admit=null}={}) {
 if (typeof apiKey !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(apiKey)) throw Error('Missing or invalid Geoapify server secret');
 if (new URL(origin).origin !== origin || !origin.startsWith('https://')) throw Error('Expected exact HTTPS app origin');
 if (!Number.isInteger(maxPerDay)||maxPerDay<1||maxPerDay>300) throw Error('Invalid daily pilot request limit');
 let active=false,bucket=0,count=0,last=-Infinity,pausedUntil=0;
 return async function route(request){
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    Vary:'Origin','X-Content-Type-Options':'nosniff'});
  const reply=(status,body)=>new Response(body===null?null:JSON.stringify(body),{status,headers});
  const retry=seconds=>{headers.set('Retry-After',String(seconds));return reply(429,{error:'quota'});};
  if(request.headers.get('origin')!==origin)return reply(403,{error:'origin'});
  headers.set('Access-Control-Allow-Origin',origin);
  const u=new URL(request.url);
  if(u.pathname!=='/route'||u.search)return reply(404,{error:'not-found'});
  if(request.method==='OPTIONS'){
   headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
   headers.set('Access-Control-Allow-Headers','Content-Type');
   return reply(204,null);
  }
  if(request.method!=='POST')return reply(405,{error:'method'});
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply(415,{error:'type'});
  if(request.headers.has('content-encoding')||Number(request.headers.get('content-length')||0)>4096)return reply(413,{error:'size'});
  let points;
  try {points=routeInput(await readJson(request.body,4096));}
  catch(e){return reply(e.message==='size'?413:400,{error:'route-parameters'});}
  if(!points)return reply(400,{error:'route-parameters'});
  const t=now(),day=Math.floor(t/AGE);
  if(day!==bucket){bucket=day;count=0;}
  if(t<pausedUntil)return retry(Math.ceil((pausedUntil-t)/1000));
  if(count>=maxPerDay)return retry(Math.ceil(((bucket+1)*AGE-t)/1000));
  if(active||t-last<500)return retry(1);
  active=true;count++;last=t;
  const controller=new AbortController();
  const stop=()=>controller.abort();
  request.signal.addEventListener('abort',stop,{once:true});
  const timer=setTimeout(stop,timeoutMs);
  let rejectCanceled;
  const canceled=new Promise((_,reject)=>{rejectCanceled=()=>reject(Error('timeout'));});
  controller.signal.addEventListener('abort',rejectCanceled,{once:true});
  if(request.signal.aborted)stop();
  try{
   return await Promise.race([canceled,(async()=>{
    if(controller.signal.aborted)throw Error('timeout');
    if(admit){
     const reservation=await admit({now:now(),signal:controller.signal});
     if(controller.signal.aborted)throw Error('timeout');
     if(reservation!==true){
      const seconds=reservation?.retryAfter;
      if(!Number.isFinite(seconds)||seconds<1)throw Error('quota guard unavailable');
      return retry(Math.min(86400,Math.ceil(seconds)));
     }
    }
    // Workers with older compatibility dates reject redirect:'manual' before I/O.
    // Manual never follows a redirect; the non-OK branch below rejects the response.
    const remote=await fetcher(requestGeoapify(points,apiKey),{
     method:'GET',redirect:'manual',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
     headers:{Accept:'application/geo+json, application/json'}
    });
    if(controller.signal.aborted){void remote.body?.cancel().catch(()=>{});throw Error('timeout');}
    if(remote.status===429){
     const header=remote.headers.get('retry-after'),seconds=/^\d{1,5}$/.test(header||'')?Number(header):0;
     const date=Date.parse(header??'')-now(),delay=Math.min(AGE,Math.max(60000,seconds*1000,Number.isFinite(date)?date:0));
     pausedUntil=now()+delay;
     void remote.body?.cancel().catch(()=>{});
     return retry(Math.ceil(delay/1000));
    }
    if(!remote.ok){
     void remote.body?.cancel().catch(()=>{});
     if([401,403].includes(remote.status))pausedUntil=now()+60000;
     return [400,404,422].includes(remote.status)?reply(422,{error:'no-route'}):reply(503,{error:'provider-unavailable'});
    }
    const routes=normalize(await readJson(remote.body,2*1024*1024),points);
    if(!routes.length)return reply(422,{error:'no-route'});
    const payload={code:'Ok',provider:'geoapify',attribution:ATTRIBUTION,routes};
    return JSON.stringify(payload).includes(apiKey)?reply(503,{error:'provider-unavailable'}):reply(200,payload);
   })()]);
  }catch{
   return controller.signal.aborted?reply(504,{error:'timeout'}):reply(503,{error:'provider-unavailable'});
  }finally{
   clearTimeout(timer);active=false;
   request.signal.removeEventListener('abort',stop);
   controller.signal.removeEventListener('abort',rejectCanceled);
  }
 };
}

export {createFetchHandler,routeInput,normalize,ATTRIBUTION};
