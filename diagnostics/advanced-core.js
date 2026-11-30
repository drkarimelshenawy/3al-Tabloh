(function(root){'use strict';
 function payload(raw,prefix,bytes){
  if(typeof raw!=='string'||raw.length>4096)return null;
  for(const line of raw.toUpperCase().split(/[\r\n>]+/)){
   const clean=line.replace(/^\s*\d+:\s*/,'').replace(/\s+/g,'');
   if(!/^[0-9A-F]+$/.test(clean))continue;const at=clean.indexOf(prefix);if(at<0)continue;
   const value=clean.slice(at+prefix.length);if(bytes!==undefined&&value.length<bytes*2)continue;
   if(value.length%2)continue;return value.match(/../g)?.map(x=>parseInt(x,16))||[];
  }return null;
 }
 function supported(raw,base=0){const p=payload(raw,'41'+base.toString(16).padStart(2,'0').toUpperCase(),4);if(!p)return null;const out=[];for(let i=0;i<32;i++)if(p[Math.floor(i/8)]&(1<<(7-i%8)))out.push((base+i+1).toString(16).padStart(2,'0').toUpperCase());return out}
 function dtc(raw,mode='43'){
  const p=payload(raw,mode);if(!p)return null;const codes=[];
  for(let i=0;i+1<p.length;i+=2){const a=p[i],b=p[i+1];if(a===0&&b===0)continue;codes.push('PCBU'[a>>6]+((a>>4)&3).toString()+((a&15)*256+b).toString(16).toUpperCase().padStart(3,'0'))}
  return [...new Set(codes)];
 }
 function readiness(raw){const p=payload(raw,'4101',4);if(!p)return null;const [a,b,c,d]=p,compression=!!(b&8);
  const names=compression?['NMHC catalyst','NOx/SCR','Reserved','Boost pressure','Reserved','Exhaust gas sensor','PM filter','EGR/VVT']:['Catalyst','Heated catalyst','Evaporative system','Secondary air','A/C refrigerant','Oxygen sensor','Oxygen heater','EGR/VVT'];
  const monitors=['Misfire','Fuel system','Comprehensive components'].map((name,i)=>({name,supported:!!(b&(1<<i)),complete:!(b&(1<<(i+4)))}));
  names.forEach((name,i)=>{if(name!=='Reserved')monitors.push({name,supported:!!(c&(1<<i)),complete:!(d&(1<<i))})});
  return {mil:!!(a&128),dtcCount:a&127,ignition:compression?'compression':'spark',monitors};
 }
 const api={payload,supported,dtc,readiness};root.TablohAdvancedObd=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
