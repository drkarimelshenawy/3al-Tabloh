/* Optional, user-controlled maintenance estimates. No data is written by this module. */
(function (root) {
  'use strict';
  const RULES = Object.freeze([
    {key:'engineOil', ar:'زيت المحرك', en:'Engine oil', km:10000, months:6},
    {key:'oilFilter', ar:'فلتر الزيت', en:'Oil filter', km:10000, months:6},
    {key:'airFilter', ar:'فلتر الهواء', en:'Air filter', km:20000, months:12},
    {key:'cabinFilter', ar:'فلتر التكييف', en:'Cabin filter', km:20000, months:12},
    {key:'brakeInspection', ar:'فحص الفرامل', en:'Brake inspection', km:10000, months:12},
    {key:'brakeFluid', ar:'زيت الفرامل', en:'Brake fluid', km:40000, months:24},
    {key:'coolant', ar:'سائل التبريد', en:'Coolant', km:40000, months:24},
    {key:'tires', ar:'فحص الإطارات', en:'Tire inspection', km:10000, months:6},
    {key:'battery', ar:'فحص البطارية', en:'Battery check', km:20000, months:12},
    {key:'transmission', ar:'زيت الفتيس', en:'Transmission fluid', km:60000, months:36}
  ]);
  const MAX_KM = 9999999;
  const pad = x => String(x).padStart(2,'0');
  const isoDay = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;
  const norm = v => String(v||'').trim().toLowerCase().replace(/[\s_-]+/g,'').replace(/ة/g,'ه');
  const isKm = v => Number.isSafeInteger(v) && v>=0 && v<=MAX_KM;
  const period = v => Number.isSafeInteger(v) && v>0 && v<=120;
  const intervalKmValid = v => Number.isSafeInteger(v) && v>0 && v<=500000;
  const validDay = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && isoDay(new Date(d+'T00:00:00Z'))===d;
  function plusMonths(day,count){
    if(!validDay(day)||!period(count))return null;
    const [y,m,d] = day.split('-').map(Number);
    const first = new Date(Date.UTC(y,m-1+count,1));
    const last = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    first.setUTCDate(Math.min(d,last));
    return isoDay(first);
  }
  function initial(vehicle,today=isoDay(new Date())){
    return {enabled:true,baseKm:isKm(Number(vehicle.currentOdometer))?Number(vehicle.currentOdometer):0,baseDay:validDay(today)?today:isoDay(new Date()),overrides:{}};
  }
  function safeOverrides(config,key){
    const candidate=config?.overrides?.[key];
    return candidate && typeof candidate==='object' && !Array.isArray(candidate) ? candidate : {};
  }
  function ruleFor(key){return RULES.find(r=>r.key===key)||null;}
  function buildPlans(vehicle,config,history=[],today=isoDay(new Date())){
    if(!config||config.enabled!==true||!Array.isArray(history))return [];
    const baseKm=isKm(Number(config.baseKm))?Number(config.baseKm):Number(vehicle.currentOdometer||0);
    const baseDay=validDay(config.baseDay)?config.baseDay:today;
    return RULES.flatMap(rule=>{
      const o=safeOverrides(config,rule.key);
      if(o.disabled===true)return [];
      const intervalKm=intervalKmValid(Number(o.intervalKm))?Number(o.intervalKm):rule.km;
      const intervalMonths=period(Number(o.intervalMonths))?Number(o.intervalMonths):rule.months;
      // An existing manual schedule is authoritative; never duplicate it.
      const matches=history.filter(row=>row && norm(row.type).includes(norm(rule.ar)));
      if(matches.some(row=>row.status==='planned'||(row.status==='completed' && (row.nextDueOdometer||row.nextDueDate))))return [];
      const last=matches.filter(row=>row.status==='completed' && isKm(Number(row.odometer)) && validDay(String(row.recordedAt||'').slice(0,10)))
        .sort((a,b)=>String(b.recordedAt).localeCompare(String(a.recordedAt)))[0];
      const startKm=last?Number(last.odometer):baseKm;
      const startDay=last?String(last.recordedAt).slice(0,10):baseDay;
      const predictedKm=startKm+intervalKm<=MAX_KM?startKm+intervalKm:null;
      const nextKm=o.nextKm!==undefined&&o.nextKm!==null&&isKm(Number(o.nextKm))?Number(o.nextKm):predictedKm;
      const nextDay=o.nextDay!==undefined && validDay(o.nextDay)?o.nextDay:plusMonths(startDay,intervalMonths);
      if(nextKm===null && !nextDay)return [];
      return [{id:'smart:'+rule.key,smartKey:rule.key,vehicleId:vehicle.id,type:rule.ar,maintenanceKind:'periodic',status:'smart',dueMode:'both',nextDueOdometer:nextKm,nextDueDate:nextDay,nextKm:intervalKm,nextMonths:intervalMonths,
        notes:'Estimated schedule. Check the vehicle manual and edit dates to reflect previous services.',estimated:true}];
    });
  }
  let catalogCache=null, catalogPromise=null;
  async function catalog(){
    if(catalogCache)return catalogCache;
    if(!catalogPromise)catalogPromise=fetch('assets/car-catalog.json?v=0.9.9.3').then(res=>{
      if(!res.ok)throw new Error('car-catalog-unavailable');return res.json();
    }).then(rows=>{
      if(!Array.isArray(rows)||rows.length<1||rows.length>200||rows.some(x=>!x.id||!x.en||!Array.isArray(x.models)))throw new Error('invalid-car-catalog');
      catalogCache=rows;return rows;
    }).catch(err=>{catalogPromise=null;throw err});
    return catalogPromise;
  }
  function findMake(rows,name){return rows.find(x=>norm(x.en)===norm(name)||norm(x.ar)===norm(name)||norm(x.id)===norm(name));}
  function options(target,values){target.replaceChildren();for(const entry of values){const o=document.createElement('option');o.value=entry.value;o.label=entry.label||entry.value;target.appendChild(o);}}
  // Optional enhancement only. If loading fails, original free-text fields remain usable.
  async function bindCatalog(form,lang='ar'){
    const make=form?.querySelector('[name="make"]'),model=form?.querySelector('[name="model"]'),year=form?.querySelector('[name="year"]'),generation=form?.querySelector('[name="generation"]');
    if(!make||!model||!year)return false;
    let rows;try{rows=await catalog()}catch{return false;}
    if(!make.isConnected||!model.isConnected)return false;
    const base=(form.id||'vehicle')+'-catalog',makeName=base+'-makes',modelName=base+'-models',genName=base+'-generations';
    for(const id of [makeName,modelName,genName])form.querySelector('#'+id)?.remove();
    const mk=document.createElement('datalist'),md=document.createElement('datalist'),gd=document.createElement('datalist');
    mk.id=makeName;md.id=modelName;gd.id=genName;
    form.append(mk,md);if(generation)form.append(gd);
    make.setAttribute('list',makeName);model.setAttribute('list',modelName);
    if(generation)generation.setAttribute('list',genName);
    options(mk,rows.flatMap(r=>[{value:r[lang==='ar'?'ar':'en'],label:r.en},...(r.ar!==r.en?[{value:r[lang==='ar'?'en':'ar'],label:r.en}]:[])]));
    const refresh=()=>{
      const match=findMake(rows,make.value),y=Number(year.value);
      const models=match?match.models.filter(m=>!Number.isSafeInteger(y)||y<1950||((!m.f||y>=m.f)&&(!m.t||y<=m.t))):[];
      const names=new Map();
      for(const item of models)if(!names.has(item.n))names.set(item.n,{value:item.n,label:item.n});
      options(md,[...names.values()]);
      if(generation){
        const found=new Map();
        for(const item of models.filter(item=>norm(item.n)===norm(model.value)&&item.g)){
          if(!found.has(item.g))found.set(item.g,{value:item.g,label:(item.f||'')+(item.t?'-'+item.t:'+')});
        }
        options(gd,[...found.values()]);
      }
    };
    for(const input of [make,model,year])for(const event of ['input','change'])input.addEventListener(event,refresh);
    refresh();
    return true;
  }
  const API=Object.freeze({RULES,ruleFor,initial,buildPlans,plusMonths,isKm,validDay,catalog,bindCatalog});
  root.TablohSmart=API;
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);