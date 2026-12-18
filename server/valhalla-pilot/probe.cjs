'use strict';
const {performance}=require('node:perf_hooks');

const routes=[
 ['damanhur-car',{lat:31.198,lon:29.918},{lat:31.036,lon:30.468},'auto'],
 ['cairo-suez-car',{lat:30.0444,lon:31.2357},{lat:29.969,lon:32.548},'auto'],
 ['damanhur-motorcycle',{lat:31.198,lon:29.918},{lat:31.036,lon:30.468},'motorcycle']
];
async function main(endpointText,countText='3'){
 const endpoint=new URL(endpointText),count=Number(countText);
 if(endpoint.protocol!=='https:'||endpoint.pathname!=='/route'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash||
  !Number.isInteger(count)||count<1||count>5)throw Error('Supply the authorized HTTPS /route endpoint and optional repeat count 1–5.');
 const rows=[];
 for(let round=0;round<count;round++)for(const [name,start,end,costing] of routes){
  const began=performance.now();let status=null,success=false;
  try{
   const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5500),
    headers:{'Content-Type':'application/json','Origin':'https://localhost'},body:JSON.stringify({locations:[start,end],costing})});
   status=response.status;
   const payload=await response.json();
   const a=payload.routes?.[0];
   success=response.ok&&response.headers.get('access-control-allow-origin')==='https://localhost'&&a?.geometry?.coordinates?.length>1&&a.legs?.some(leg=>leg.steps?.length>0)&&a.distance>0&&a.duration>0;
  }catch{}
  rows.push({name,attempt:round+1,ms:Math.round(performance.now()-began),status,success:Boolean(success)});
  await new Promise(r=>setTimeout(r,350));
 }
 const minSuccess=rows.every(r=>r.success);
 const durations=rows.map(r=>r.ms).sort((a,b)=>a-b);
 const p95=durations[Math.ceil(durations.length*.95)-1];
 const acceptance=minSuccess&&p95<=5000&&rows[0].ms<=5000;
 console.log(JSON.stringify({firstRequestMs:rows[0].ms,p95Ms:p95,acceptance,rows},null,2));
 process.exitCode=acceptance?0:1;
}
main(process.argv[2],process.argv[3]).catch(e=>{console.error(e.message);process.exitCode=2});

