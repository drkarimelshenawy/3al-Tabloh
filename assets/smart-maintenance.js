/* Optional, user-controlled maintenance estimates. No data is written by this module. */
(function (root) {
  'use strict';
  const RULES = Object.freeze([
    {key:'engineOil', ar:'زيت المحرك', en:'Engine oil', km:10000, months:6},
    {key:'oilFilter', ar:'فلتر الزيت', en:'Oil filter', km:10000, months:6},
    {key:'airFilter', ar:'فلتر الهواء', en:'Air filter', km:20000, months:12},
    {key:'cabinFilter', ar:'فلتر التكييف', en:'Cabin filter', km:20000, months:12},
    {key:'brakeInspection', ar:'فحص الفرامل', en:'Brake inspection', km:10000, months:12, action:'inspect'},
    {key:'brakeFluid', ar:'زيت الفرامل', en:'Brake fluid', km:40000, months:24},
    {key:'coolant', ar:'سائل التبريد', en:'Coolant', km:40000, months:24},
    {key:'tires', ar:'فحص الإطارات', en:'Tire inspection', km:10000, months:6, action:'inspect'},
    {key:'battery', ar:'فحص البطارية', en:'Battery check', km:20000, months:12, action:'inspect'},
    {key:'transmission', ar:'زيت الفتيس', en:'Transmission fluid', km:60000, months:36}
  ]);
  const MAX_KM = 9999999;
  const pad = x => String(x).padStart(2,'0');
  const isoDay = date => `${date.getUTCFullYear()}-${pad(date.getUTCMonth()+1)}-${pad(date.getUTCDate())}`;
  const norm = v => String(v||'').trim().toLowerCase().replace(/[\s_-]+/g,'').replace(/ة/g,'ه');
  const isKm = v => Number.isSafeInteger(v) && v>=0 && v<=MAX_KM;
  // Empty/missing meter readings are unknown, not evidence of an odometer at zero.
  const hasKmValue = v => v!==null && v!==undefined && String(v).trim()!=='' && isKm(Number(v));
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

  // Versioned verified schedule profiles. Match only cars with explicitly selected market,
  // model generation and supported model years. Other vehicles stay transparently estimated.
  const VERIFIED_PROFILES=Object.freeze([
    {id:'hyundai-eg-elantra-cn7-2021-2024',scope:'dealer-reference',make:['hyundai','هيونداي'],models:['elantra','النترا','إلنترا'],generation:'CN7',yearFrom:2021,yearTo:2024,market:'EG',
     provider:'Hyundai Egypt',source:'https://hyundai-egypt.net/wp-content/uploads/2021/09/Elantra-CN7-1.pdf',
     items:{engineOil:{km:10000,months:12},oilFilter:{km:10000,months:12},airFilter:{km:20000,months:24},brakeInspection:{km:10000,months:12},tires:{km:10000,months:12}}},
    {id:'hyundai-eg-sonata-g25-2024',scope:'engine-manual',make:['hyundai','هيونداي'],models:['sonata','سوناتا'],generation:'',engine:['G2.5 GDi','Smartstream G2.5 GDi'],yearFrom:2024,yearTo:2024,market:'EG',
     provider:'Hyundai Owners Manual',source:'https://ownersmanual.hyundai.com/full_webhelp/DN8/2024/en_GN/topic_ybb_1yh_lwb.html',
     items:{engineOil:{km:10000,months:12},oilFilter:{km:10000,months:12}}}
  ]);
  function profileFor(vehicle,config={}){
    const mode=config?.conditions==='severe'?'severe':'normal';
    const make=norm(vehicle?.make),model=norm(vehicle?.model),gen=norm(vehicle?.generation),year=Number(vehicle?.year),market=String(vehicle?.market||'');
    if(['bmw','بيامدبليو','بيإمدبليو'].includes(make))return {kind:'condition-based',provider:'BMW Egypt',source:'https://www.bmw-egypt.com/en/topics/offers-and-services/service-workshop/bmw-service-new0.html',items:{},reason:'CBS'};
    const match=VERIFIED_PROFILES.find(p=>p.make.some(x=>norm(x)===make)&&p.models.some(x=>norm(x)===model)&&norm(p.generation)===gen&&(!p.engine||p.engine.some(x=>norm(x)===norm(vehicle.engineCode)))&&Number.isSafeInteger(year)&&year>=p.yearFrom&&year<=p.yearTo&&p.market===market);
    if(match){if(mode==='severe')return {kind:'severe-unverified',provider:match.provider,source:match.source,items:{},reason:'severe-use-intervals-not-verified'};
      return {kind:'verified-partial',id:match.id,provider:match.provider,source:match.source,scope:match.scope,items:match.items};}
    return {kind:'estimated',items:{},reason:market?'no-verified-match':'market-not-selected'};
  }
  function recommendedRule(vehicle,config,key){
    const base=ruleFor(key);if(!base)return null;
    const p=profileFor(vehicle,config),match=p.items[key],o=safeOverrides(config,key),edited=['intervalKm','intervalMonths','nextKm','nextDay'].some(k=>o[k]!==undefined);
    return {...base,km:match?.km??base.km,months:match?.months??base.months,sourceKind:edited?'manual':match?(p.scope==='dealer-reference'?'reference':'manufacturer'):'estimated',source:p.source||'',profileId:match?p.id||'':''};
  }

  function buildPlans(vehicle,config,history=[],today=isoDay(new Date())){
    if(!config||config.enabled!==true||!Array.isArray(history))return [];
    return RULES.flatMap(original=>{
      const rule=recommendedRule(vehicle,config,original.key);
      const o=safeOverrides(config,rule.key);
      if(o.disabled===true)return [];
      if(profileFor(vehicle,config).kind==='condition-based' && !['intervalKm','intervalMonths','nextKm','nextDay'].some(k=>o[k]!==undefined))return [];
      const intervalKm=intervalKmValid(Number(o.intervalKm))?Number(o.intervalKm):rule.km;
      const intervalMonths=period(Number(o.intervalMonths))?Number(o.intervalMonths):rule.months;
      // An existing manual schedule is authoritative; never duplicate it.
      const matches=history.filter(row=>row && norm(row.type).includes(norm(rule.ar)));
      if(matches.some(row=>row.status==='planned'||(row.status==='completed' && (row.nextDueOdometer||row.nextDueDate))))return [];
      // A completed service can provide a date, an odometer, or both. Never fabricate the missing axis.
      const last=matches.filter(row=>row.status==='completed' && (hasKmValue(row.odometer) || validDay(String(row.recordedAt||'').slice(0,10))))
        .sort((a,b)=>String(b.recordedAt||'').localeCompare(String(a.recordedAt||'')))[0];
      const lastKm=last&&hasKmValue(last.odometer)?Number(last.odometer):null;
      const lastDay=last&&validDay(String(last.recordedAt||'').slice(0,10))?String(last.recordedAt).slice(0,10):null;
      // A one-off entry explicitly opts out of deriving another reminder from that service.
      if(last?.maintenanceKind==='oneoff'&&!hasKmValue(o.nextKm)&&!validDay(o.nextDay))return [];
      const predictedKm=lastKm!==null && lastKm+intervalKm<=MAX_KM?lastKm+intervalKm:null;
      const hasExactKm=hasKmValue(o.nextKm);
      const hasExactDay=o.nextDay!==undefined&&validDay(o.nextDay);
      // Activation is NOT proof that maintenance was performed. Due alerts require a recorded service or confirmed next due point.
      const calibrated=!!last||hasExactKm||hasExactDay;
      const nextKm=hasExactKm?Number(o.nextKm):predictedKm;
      const nextDay=hasExactDay?o.nextDay:(lastDay?plusMonths(lastDay,intervalMonths):null);
      if(calibrated&&nextKm===null&&!nextDay)return [];
      return [{id:'smart:'+rule.key,smartKey:rule.key,vehicleId:vehicle.id,type:rule.ar,maintenanceKind:'periodic',status:'smart',dueMode:'both',nextDueOdometer:nextKm,nextDueDate:nextDay,nextKm:intervalKm,nextMonths:intervalMonths,
        needsCalibration:!calibrated,serviceAction:rule.action||'replace',
        notes:calibrated?'Estimated or partial reference only; not an officially approved schedule for this car.':'General estimate only, not manufacturer approved or calibrated; record your actual last service.',
        estimated:true,officiallyApprovedForVehicle:false,scheduleClassification:rule.sourceKind==='manual'?'USER_CUSTOMIZED_UNAPPROVED':rule.sourceKind==='manufacturer'||rule.sourceKind==='reference'?'PARTIAL_REFERENCE_UNAPPROVED':'GENERAL_ESTIMATE_UNAPPROVED',sourceKind:rule.sourceKind,sourceUrl:rule.source,profileId:rule.profileId}];
    });
  }
  let catalogCache=null, catalogPromise=null;
  async function catalog(){
    if(catalogCache)return catalogCache;
    if(!catalogPromise)catalogPromise=fetch('assets/car-catalog.json?v=0.9.9.7').then(res=>{
      if(!res.ok)throw new Error('car-catalog-unavailable');return res.json();
    }).then(rows=>{
      if(!Array.isArray(rows)||rows.length<1||rows.length>200||rows.some(x=>!x.id||!x.en||!Array.isArray(x.models)))throw new Error('invalid-car-catalog');
      catalogCache=rows;return rows;
    }).catch(err=>{catalogPromise=null;throw err});
    return catalogPromise;
  }

  // Search aliases extend the catalog's supplied bilingual makes; model identity
  // remains the source's canonical value. These are lookup hints, never new models.
  const modelSearchAliases=Object.freeze({
    elantra:'النترا',accent:'اكسنت',corolla:'كورولا',sunny:'صني',cerato:'سيراتو',
    optra:'اوبترا',logan:'لوجان',sandero:'سانديرو',lancer:'لانسر',tucson:'توسان',
    sportage:'سبورتاج',tiggo:'تيجو',octavia:'اوكتافيا|اكتافيا',astra:'استرا',
    golf:'جولف',swift:'سويفت',polo:'بولو',captiva:'كابتيفا',corsa:'كورسا',
    civic:'سيفيك',camry:'كامري',yaris:'يارس'
  });
  function catalogNormalize(v){
    return String(v??'').normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ى/g,'ي').replace(/ة/g,'ه')
      .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632))
      .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).toLowerCase()
      .replace(/[^a-z0-9\u0621-\u064a]+/g,' ').trim();
  }
  function catalogMatches(query,...values){
    const q=catalogNormalize(query);
    if(!q)return true;
    const raw=catalogNormalize(values.join(' ')),whole=' '+raw+' ',more=[];
    for(const [en,ar] of Object.entries(modelSearchAliases)){
      const variants=ar.split('|');
      if(whole.includes(' '+en+' ')||variants.some(v=>whole.includes(' '+catalogNormalize(v)+' ')))
        more.push(en,...variants);
    }
    const search=catalogNormalize(raw+' '+more.join(' '));
    return q.split(/\s+/).every(part=>search.includes(part));
  }
  const catalogSort=(a,b,lang='ar')=>new Intl.Collator(lang==='en'?'en':'ar',
    {numeric:true,sensitivity:'base'}).compare(String(a),String(b));
  const sortCatalogMakes=(items,lang='ar')=>[...items].sort((a,b)=>
    catalogSort(lang==='ar'?(a.ar||a.en):a.en,lang==='ar'?(b.ar||b.en):b.en,lang));
  const sortCatalogModels=(items,lang='en')=>[...items].sort((a,b)=>catalogSort(a,b,lang));
  function findMake(rows,name){return rows.find(x=>norm(x.en)===norm(name)||norm(x.ar)===norm(name)||norm(x.id)===norm(name));}
  function options(target,values){target.replaceChildren();for(const entry of values){const o=document.createElement('option');o.value=entry.value;o.label=entry.label||entry.value;target.appendChild(o);}}
  // Optional enhancement only. If loading fails, original free-text fields remain usable.
  // Visible car picker for mobile browsers. Keep free-text fields as a fallback.
  async function bindCatalog(form,lang='ar'){
    const make=form?.querySelector('[name="make"]'),model=form?.querySelector('[name="model"]'),year=form?.querySelector('[name="year"]'),generation=form?.querySelector('[name="generation"]');
    if(!make||!model||!year)return false;
    const ar=lang==='ar';
    const t=(a,b)=>ar?a:b;
    const catalogButton=document.createElement('button');
    catalogButton.type='button'; catalogButton.className='car-catalog-launch';
    catalogButton.setAttribute('aria-label',t('افتح كتالوج السيارات لاختيار الماركة والموديل والجيل','Open vehicle catalog to choose make, model and generation'));
    const catalogTitle=document.createElement('strong'),catalogDetail=document.createElement('small');
    catalogTitle.textContent=t('اختر سيارتك من الكتالوج','Choose your car from the catalog');
    catalogDetail.textContent=t('جاري تحميل قاعدة السيارات...','Loading vehicle catalog...');
    catalogButton.append(catalogTitle,catalogDetail);
    catalogButton.disabled=true;
    const makeLabel=make.closest('label');
    if(makeLabel)makeLabel.before(catalogButton);
    else form.prepend(catalogButton);
    let rows;
    try{rows=await catalog()}catch{
      catalogDetail.textContent=t('تعذر تحميل القائمة. يمكنك الكتابة يدويًا','Catalog unavailable. Manual entry remains available');
      return false;
    }
    if(!make.isConnected||!model.isConnected||!catalogButton.isConnected)return false;
    catalogButton.disabled=false;
    const numModels=rows.reduce((total,r)=>total+r.models.length,0);
    catalogDetail.textContent=t(`${rows.length} ماركة • ${numModels.toLocaleString('en-US')} سجل موديل • بحث واختيار`,`Search ${rows.length} makes • ${numModels.toLocaleString('en-US')} model entries`);
    const base=(form.id||'vehicle')+'-catalog',makeName=base+'-makes',modelName=base+'-models',genName=base+'-generations';
    for(const id of [makeName,modelName,genName])form.querySelector('#'+id)?.remove();
    const mk=document.createElement('datalist'),md=document.createElement('datalist'),gd=document.createElement('datalist');
    mk.id=makeName;md.id=modelName;gd.id=genName;
    form.append(mk,md);if(generation)form.append(gd);
    make.setAttribute('list',makeName);model.setAttribute('list',modelName);
    if(generation)generation.setAttribute('list',genName);
    options(mk,sortCatalogMakes(rows,lang).flatMap(r=>[{value:r[ar?'ar':'en'],label:r.en},...(r.ar!==r.en?[{value:r[ar?'en':'ar'],label:r.en}]:[])]));
    const refresh=()=>{
      const match=findMake(rows,make.value),y=Number(year.value);
      const allModels=match?match.models:[];
      const unique=new Map();
      // Do not silently hide older models because the default year field is today's year.
      for(const m of allModels)if(!unique.has(m.n))unique.set(m.n,{value:m.n,label:m.n});
      options(md,[...unique.values()].sort((a,b)=>catalogSort(a.value,b.value,lang)));
      const found=new Map();
      for(const item of allModels.filter(item=>norm(item.n)===norm(model.value)&&item.g)){
        if(!found.has(item.g))found.set(item.g,{value:item.g,label:(item.f||'')+(item.t?'-'+item.t:'+')});
      }
      if(generation)options(gd,[...found.values()].sort((a,b)=>catalogSort(a.value,b.value,lang)));
    };
    for(const input of [make,model,year])for(const event of ['input','change'])input.addEventListener(event,refresh);
    refresh();

    const openPicker=()=>{
      if(!catalogButton.isConnected)return;
      let step='make',selectedMake=findMake(rows,make.value)||null,selectedModel=null,modelEntries=[];
      const overlay=document.createElement('div');overlay.className='car-catalog-overlay';
      overlay.setAttribute('role','presentation');
      overlay.innerHTML=`<div class="car-catalog-shade"></div><section class="car-catalog-sheet" role="dialog" aria-modal="true" aria-label="${t('كتالوج السيارات','Vehicle catalog')}"><header class="car-catalog-head"><button type="button" data-back class="car-catalog-back" aria-label="${t('رجوع','Back')}">${globalThis.TablohGarajProUI?.semanticIcon('back')||'←'}</button><div><h2>${t('اختيار السيارة','Choose a vehicle')}</h2><p data-crumb></p></div><button type="button" data-close class="car-catalog-close" aria-label="${t('إغلاق','Close')}">×</button></header><label class="car-catalog-search"><span>${t('البحث','Search')}</span><input data-search type="search" autocomplete="off" placeholder="${t('ابحث بالعربي أو الإنجليزي','Search in Arabic or English')}"></label><div class="car-catalog-results" data-results role="list"></div><footer><button type="button" data-manual>${t('الإدخال اليدوي','Enter manually')}</button><small>${t('المواعيد والموديلات الواردة من قاعدة مرجعية وقد تحتاج مراجعة','Catalog labels are reference data; verify your car specification')}</small></footer></section>`;
      document.body.appendChild(overlay);
      const search=overlay.querySelector('[data-search]'),result=overlay.querySelector('[data-results]'),crumb=overlay.querySelector('[data-crumb]'),back=overlay.querySelector('[data-back]');
      const priorOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
      const close=()=>{document.body.style.overflow=priorOverflow;document.removeEventListener('keydown',keyboard);overlay.remove();catalogButton.focus()};
      const keyboard=e=>{if(e.key==='Escape')close()};
      document.addEventListener('keydown',keyboard);
      overlay.querySelector('[data-close]').onclick=close;
      overlay.querySelector('[data-manual]').onclick=close;
      overlay.querySelector('.car-catalog-shade').onclick=close;
      const rangeLabel=m=>m.f?(m.f+(m.t?'–'+m.t:'+')):'';
      const apply=(gen)=>{
        make.value=ar?(selectedMake.ar||selectedMake.en):selectedMake.en;
        model.value=selectedModel;
        if(generation)generation.value=gen||'';
        for(const field of [make,model,generation].filter(Boolean))field.dispatchEvent(new Event('input',{bubbles:true}));
        close();
      };
      const show=(mode='make')=>{step=mode;search.value='';render();search.focus()};
      const button=(name,detail,onClick,brandName=null)=>{
        const item=document.createElement('button');item.type='button';item.className='car-catalog-result';
        const label=document.createElement('strong');label.textContent=name;
        const sub=document.createElement('small');sub.textContent=detail||'';
        const arrow=document.createElement('span');arrow.className='car-catalog-arrow';arrow.textContent='‹';
        item.append(label,sub,arrow);if(brandName&&globalThis.TablohBrand)item.prepend(TablohBrand.makeElement(brandName));item.onclick=onClick;result.appendChild(item);
      };
      const render=()=>{
        result.replaceChildren();
        const query=search.value;
        back.hidden=step==='make';
        crumb.textContent=step==='make'?t('اختر الماركة','Choose make'):step==='model'?`${selectedMake?.[ar?'ar':'en']||''} / ${t('اختر الموديل','Choose model')}`:`${selectedMake?.[ar?'ar':'en']||''} / ${selectedModel} / ${t('اختر الجيل','Choose generation')}`;
        const matches=(...fields)=>catalogMatches(query,...fields);
        if(step==='make'){
          for(const row of sortCatalogMakes(rows,lang).filter(x=>matches(x.ar,x.en,x.id))){
            button(ar?(row.ar||row.en):row.en,`${row.en} • ${row.models.length} ${t('موديل','models')}`,()=>{selectedMake=row;show('model')},row.en);
          }
        }else if(step==='model'){
          const names=new Map();
          for(const item of (selectedMake?.models||[])){
            if(!names.has(item.n))names.set(item.n,[]);
            names.get(item.n).push(item);
          }
          for(const name of sortCatalogModels(names.keys(),lang)){const variants=names.get(name);
            if(!matches(name,selectedMake?.ar,selectedMake?.en)&&!variants.some(v=>matches(v.g)))continue;
            button(name,variants.map(v=>v.g||rangeLabel(v)).filter(Boolean).slice(0,5).join(' • '),()=>{
              selectedModel=name;modelEntries=variants;const generations=[...new Map(variants.filter(v=>v.g).map(v=>[v.g,v])).values()].sort((a,b)=>catalogSort(a.g,b.g,lang));
              if(generation&&generations.length)show('gen');else apply('');
            });
          }
        }else{
          button(t('بدون تحديد الجيل','Skip generation'),t('يمكن تعديله لاحقًا','You can edit this later'),()=>apply(''));
          const gens=[...new Map(modelEntries.filter(v=>v.g).map(v=>[v.g,v])).values()].sort((a,b)=>catalogSort(a.g,b.g,lang));
          for(const v of gens.filter(v=>matches(v.g)||matches(rangeLabel(v)))){
            button(v.g,rangeLabel(v),()=>apply(v.g));
          }
        }
        if(!result.children.length){const empty=document.createElement('p');empty.className='car-catalog-empty';empty.textContent=t('لا توجد نتائج. عدّل البحث أو استخدم الإدخال اليدوي','No results. Change the search or enter details manually');result.appendChild(empty)}
      };
      back.onclick=()=>show(step==='gen'?'model':'make');
      search.addEventListener('input',render);
      // Open at the start of the hierarchy; the selected text fields are not altered until confirmed.
      render();search.focus();
    };
    catalogButton.addEventListener('click',openPicker);
    return true;
  }
  const API=Object.freeze({RULES,ruleFor,profileFor,recommendedRule,initial,buildPlans,plusMonths,isKm,validDay,catalog,bindCatalog,catalogNormalize,catalogMatches,catalogSort,sortCatalogMakes,sortCatalogModels});
  root.TablohSmart=API;
  if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof globalThis!=='undefined'?globalThis:this);