(function(root){const api=(function instruments(){
 'use strict';
 const freeze=Object.freeze;
 const specs=freeze({rpm:freeze({ar:'دوران المحرك',en:'Engine speed',unit:'rpm',demo:2350}),temperature:freeze({ar:'حرارة المحرك',en:'Coolant',unit:'°C',demo:91}),battery:freeze({ar:'البطارية',en:'Battery',unit:'V',demo:13.8}),fuel:freeze({ar:'الوقود',en:'Fuel',unit:'%',demo:62}),tyre:freeze({ar:'الإطارات',en:'Tyre pressure',unit:'kPa',demo:230}),load:freeze({ar:'حمل المحرك',en:'Engine load',unit:'%',demo:37}),consumption:freeze({ar:'استهلاك الوقود',en:'Consumption',unit:'L/100km',demo:7.4}),intake:freeze({ar:'ضغط الهواء',en:'Intake pressure',unit:'kPa',demo:48})});
 const faces=freeze(['arc','bar','numeric','segment']);
 function sample(id,input,options={}){
  if(!Object.hasOwn(specs,id))throw Error('unknown-instrument');
  const v=typeof input?.value==='number'&&Number.isFinite(input.value)&&input.available===true&&input.stale!==true?input.value:null;
  const bounds=options.bounds,scale=Array.isArray(bounds)&&bounds.length===2&&bounds.every(Number.isFinite)&&bounds[1]>bounds[0]?bounds:null;
  const fraction=v===null||!scale?null:Math.max(0,Math.min(1,(v-scale[0])/(scale[1]-scale[0])));
  const state=v===null?'unavailable':['normal','warning','danger'].includes(input?.severity)?input.severity:'unknown';
  return freeze({id,value:v,unit:specs[id].unit,fraction,state,demo:options.demo===true,redline:id==='rpm'&&Number.isFinite(options.redline)&&options.redline>0?options.redline:null});
 }
 function demo(id,enabled){return sample(id,enabled?{available:true,value:specs[id].demo}:null,{demo:true,bounds:['fuel','load'].includes(id)?[0,100]:null})}
 function modelRows(cars,bikes){const rows=[];for(const row of Array.isArray(cars?.models)?cars.models:[]){if(typeof row.id!=='string'||typeof row.make!=='string'||typeof row.model!=='string')continue;rows.push(freeze({id:'car:'+row.id,make:row.make,model:row.model,year:Number.isInteger(row.model_year)?row.model_year:null,type:'car',source:'existing Egypt research metadata',visual:'none'}))}for(const row of Array.isArray(bikes?.models)?bikes.models:[]){if(typeof row.id!=='string'||typeof row.brand!=='string'||typeof row.name_en!=='string')continue;rows.push(freeze({id:'bike:'+row.id,make:row.brand,model:row.name_en,year:null,type:'motorcycle',source:'existing Egypt motorcycle metadata',visual:'none'}))}return freeze(rows)}
 const icons=freeze({rpm:'M4 17a8 8 0 1 1 16 0M12 13l4-4M8 17h8',temperature:'M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0zM12 9v9',battery:'M3 7h18v12H3zM7 4v3M17 4v3M6 13h4M15 13h4M17 11v4',fuel:'M4 3h10v18H4zM6 6h6v6H6zM14 9h3l3 4v5a2 2 0 0 1-4 0v-5',tyre:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v6M12 16v1',load:'M4 19V5h16v14zM7 15l3-4 3 2 4-5',consumption:'M12 3C9 8 5 12 5 16a7 7 0 0 0 14 0c0-4-4-8-7-13zM9 16h6',intake:'M3 7h10a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 17h7'});
 return freeze({specs,faces,sample,demo,modelRows,icons});
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohStudioInstruments=api;})(typeof globalThis==='object'?globalThis:this);
