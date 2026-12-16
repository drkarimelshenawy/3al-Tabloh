/* Presentation only. All appearance changes go through the existing draft store. */
(function(root) {
  'use strict';
  const C=root.TablohDesignStudio, R=root.TablohStudioRender, I=root.TablohStudioInstruments, A=root.TablohProductionArt;
  const by=id=>document.getElementById(id);
  const svg=()=>document.createElementNS('http://www.w3.org/2000/svg','svg');
  const categories=[
    ['theme','الثيمات','Themes','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
    ['gauge','عداد السرعة','Speedometers',I.icons.rpm],
    ['rpmFace','دوران المحرك','RPM',I.icons.load],
    ['technicalFace','العدادات الفنية','Instruments',I.icons.battery],
    ['clock','الساعات','Clocks','M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2'],
    ['standby','شاشة الانتظار','Standby','M3 4h18v13H3zM8 21h8M12 17v4'],
    ['background','الخلفيات','Wallpapers','M3 4h18v16H3zM3 16l6-6 4 4 3-3 5 5'],
  ];
  const launcher=[
    ['الملاحة','Navigation','M12 2l8 18-8-4-8 4z'],
    ['الوسائط','Media','M9 17V6l12-3v12M9 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
    ['المركبة','Vehicle','M4 16v4m16-4v4M3 12l3-6h12l3 6v5H3zM5 13h3m8 0h3'],
    ['الصيانة','Maintenance','M5 21l9-9a5 5 0 0 0 6-6l-3 3-3-3 3-3a5 5 0 0 0-6 6l-9 9z'],
  ];
  function icon(d) {
    const g=svg(), path=document.createElementNS(g.namespaceURI,'path');
    g.setAttribute('viewBox','0 0 24 24'); g.setAttribute('aria-hidden','true');
    path.setAttribute('d',d); path.setAttribute('fill','none'); path.setAttribute('stroke','currentColor');
    path.setAttribute('stroke-width','1.7'); path.setAttribute('stroke-linecap','round'); path.setAttribute('stroke-linejoin','round');
    g.append(path); return g;
  }
  function button(label, fn, selected) {
    const b=document.createElement('button');
    b.type='button'; b.textContent=label;
    if(selected!==undefined) b.setAttribute('aria-pressed',String(selected));
    b.addEventListener('click',fn); return b;
  }
  function fill(host,nodes) {
    const old=document.activeElement;
    const key=host.contains(old)?old.dataset.control:undefined;
    host.replaceChildren(...nodes);
    if(key) for(const n of nodes) if(n.dataset.control===key) n.focus({preventScroll:true});
  }
  let active='theme', state, galleryKey='',detailKey='',tachKey='';
  function decorate(node,t) {
    for(const [k,v] of Object.entries({bg:t.background,surface:t.surface,ink:t.ink,muted:t.muted,accent:t.accent})) node.style.setProperty('--'+k,v);
    node.dataset.mode=t.mode;
  }
  function standby(host, p, t, tr, name) {
    decorate(host,t); A.surface(host,p,t); host.dataset.face=p.standby; host.dataset.background=p.background;
    const label=document.createElement('small');
    label.textContent=tr('معاينة الانتظار','Standby preview')+' · '+name('standby',p.standby);
    const content=document.createElement('div');
    if(p.standby==='vehicle'){
      const art=svg(); art.setAttribute('aria-hidden','true'); R.vehicle(art,p,t); content.append(art);
    } else if(['weather','prayer','media'].includes(p.standby)) {
      content.textContent=tr('غير متاح في المعاينة','Unavailable in preview');
    } else {
      const faces={analog:'luxury',sport:'sport',digital:'large',scenic:'future',minimal:'minimal'};
      R.clock(content,{...p,clock:faces[p.standby]},t);
    }
    host.replaceChildren(label,content);
  }
  function gallery() {
    const {p,tr,name,choose,dark,demo}=state;
    const more=by('theme-archive');
    more.hidden=active!=='theme';
    more.onchange=gallery;
    by('theme-archive-label').hidden=more.hidden;
    by('theme-archive-text').textContent=tr('إظهار باقي التصميمات · تحت التطوير','Include remaining designs · in development');
    const values={theme:more.checked?Object.keys(C.themes):C.featured,gauge:C.gauges,rpmFace:C.rpmFaces,technicalFace:I.faces,clock:C.clocks,standby:C.standbys,background:C.backgrounds}[active];
    const labelKey=active==='rpmFace'?'gauge':active;
    const query=by('gallery-search').value.trim().toLowerCase();
    const matches=values.filter(x=>name(labelKey,x).toLowerCase().includes(query)||x.includes(query));
    by('gallery-count').textContent=String(matches.length);
    // Selection alone does not require replacing decoded artwork or keyboard focus.
    const visual={...p};
    delete visual.layout;delete visual.technicalFace;
    if(active!=='standby'){delete visual.vehicle;delete visual.view;delete visual.color;delete visual.vehicleImage;}
    if(active==='theme'){delete visual.theme;delete visual.gauge;}
    if(active==='gauge')delete visual.gauge;
    if(active==='rpmFace')delete visual.rpmFace;
    if(active==='clock')delete visual.clock;
    if(active==='standby')delete visual.standby;
    if(active==='background')delete visual.background;
    const compactNative=root.TablohNativeApp===true&&root.matchMedia('(max-width: 700px)').matches;
    const key=JSON.stringify([active,matches,visual,dark,demo,document.documentElement.lang,compactNative]);
    const host=by('design-grid');
    if(key===galleryKey){for(const b of host.querySelectorAll('.design-card'))b.setAttribute('aria-pressed',String(b.dataset.control===active+':'+p[active]));return;}
    R.release(host);galleryKey=key;
    const category=active;
    fill(host,matches.map(value=>{
      const b=button('',()=>choose(active,value),p[active]===value);
      b.className='design-card'; b.dataset.control=active+':'+value;
      const art=document.createElement('div'); art.className='design-art';
      const composed=active==='theme'?(C.composition?.(p.surface,value)||{}):null;
      const previewP=active==='theme'?{...p,theme:value,...composed}:p;
      const t=C.resolve(previewP,dark);
      decorate(art,t);art.dataset.gallery=active;if(active==='theme'&&previewP.layout)art.dataset.layout=previewP.layout;
      if(active==='theme')art.dataset.theme=value;
      const draw=()=>{
      if(category==='background') A.surface(art,{...p,background:value},t);
      if(category==='theme') A.surface(art,previewP,t);
      if(category==='theme'&&previewP.surface==='autohome') {
        const clock=document.createElement('div'); R.clock(clock,previewP,t); art.append(clock);
      } else if(['theme','gauge','rpmFace'].includes(category)) {
        const g=svg(), tach=category==='rpmFace';
        g.setAttribute('aria-hidden','true');
        if(!((category==='theme'||category==='gauge'&&value==='theme'&&previewP.surface==='drive'&&previewP.layout==='hybrid')&&root.TablohSignatureDials?.preview(g,category==='theme'?value:p.theme,t)))R.gauge(g,category==='theme'?(previewP.gauge==='theme'?C.themes[t.theme].face:previewP.gauge):value==='theme'?C.themes[t.theme].face:value,t,
          tach?I.demo('rpm',demo).value:82,tach?7000:200,tach?'rpm':'km/h');
        art.append(g);
        if(category==='theme'){const vehicle=svg();vehicle.setAttribute('aria-hidden','true');R.vehicle(vehicle,{...p,vehicle:'sedan',view:'three-quarter',color:'silver'},t,true);art.append(vehicle);}
      } else if(category==='clock') {
        R.clock(art,{...p,clock:value},t);
      } else if(category==='standby') {
        standby(art,{...p,standby:value},t,tr,name);
      } else if(category==='background') {
        art.classList.add('preview'); art.dataset.background=value;
        const mark=document.createElement('span'); mark.textContent='12:45'; art.append(mark);
      } else {
        const tile=document.createElement('div'); tile.className='technical-sample';
        tile.textContent=demo?'62 %':'—';
        if(value!=='numeric'){
          const track=document.createElement('span'), indicator=document.createElement('i');
          track.className='technical-track'; track.dataset.face=value;
          indicator.style.setProperty('--fraction',demo?'0.62':'0');track.append(indicator);tile.append(track);
        }
        art.append(tile);
      }
        art.dataset.artReady='yes';
      };
      if(compactNative||(category==='theme'&&value.startsWith('cm-'))){art.dataset.artReady='pending';R.deferArt(art,draw);}else draw();
      const label=document.createElement('span'); label.textContent=name(labelKey,value);
      b.append(art,label); return b;
    }));
  }
  function render(next) {
    state=next;
    const {p,t,tr,name,choose,demo}=state;
    by('studio-title').textContent=tr('استوديو التصميم','Design Studio');
    by('gallery-search-label').textContent=tr('البحث في المكتبة','Search library');
    const [,,en]=categories.find(row=>row[0]===active);
    by('gallery-title').textContent=tr(categories.find(row=>row[0]===active)[1],en);
    by('studio-nav').setAttribute('aria-label',tr('أقسام الاستوديو','Studio sections'));
    fill(by('studio-nav'),categories.map(([id,ar,en,shape])=>{
      const b=button(tr(ar,en),()=>{
        active=id; by('gallery-search').value=''; render(state);
        by('design-library').scrollIntoView({block:'nearest'});
      },id===active);
      b.dataset.control=id;b.prepend(A.icon({theme:'customize',gauge:'speed',rpmFace:'rpm'}[id],icon(shape)));return b;
    }).concat(['vehicle-library','settings'].map((id,i)=>{
      const a=document.createElement('a');a.href='#'+id;
      a.textContent=i?tr('الإعدادات','Settings'):tr('مركبة المعاينة','Preview vehicle');
      a.prepend(A.icon(i?'settings':'garage',icon(i?I.icons.load:launcher[2][2])));return a;
    })));
    by('gallery-search').oninput=gallery;
    gallery();
    const surfaces={app:tr('نظرة عامة','Overview'),drive:'Drive Mode',autohome:'AutoHome'};
    const modes={light:tr('فاتح','Light'),'dark-blue':tr('داكن','Dark'),amoled:'AMOLED',automatic:tr('تلقائي','Auto')};
    fill(by('surface-controls'),[
      ...Object.entries(surfaces).map(([key,label])=>['surface',key,label]),
      ...Object.entries(modes).map(([key,label])=>['display',key,label])
    ].map(([group,key,label])=>{
      const b=button(label,()=>choose(group,key),p[group]===key);
      b.dataset.control=group+':'+key;return b;
    }));
    const rpm=I.demo('rpm',demo).value;
    const nextTach=JSON.stringify([p.rpmFace,t,rpm]);if(nextTach!==tachKey){R.gauge(by('tachometer'),p.rpmFace==='theme'?C.themes[p.theme].face:p.rpmFace,t,rpm,7000,'rpm');tachKey=nextTach;}
    by('expand-preview').textContent=tr('توسيع المعاينة','Expand preview');
    by('expanded-title').textContent=tr('معاينة موسعة','Expanded preview');
    by('close-expanded').textContent=tr('إغلاق','Close');
    const expanded=by('expanded-preview'),expand=by('expand-preview'),preview=by('preview');
    expand.onclick=()=>{
      if(expanded.open)return;
      // Move the original live preview; no cloned IDs, listeners or extra decoded images.
      const anchor=document.createComment('preview position');
      preview.before(anchor);by('expanded-content').append(preview);
      try{expanded.showModal();}catch{anchor.replaceWith(preview);throw Error('expanded preview unavailable');}
      expand.hidden=true;
      expanded.addEventListener('close',()=>{anchor.replaceWith(preview);expand.hidden=false;expand.focus({preventScroll:true});},{once:true});
    };
    by('open-standby').textContent=tr('انتظار بملء الشاشة','Full-screen standby');
    const dialog=by('standby-dialog');
    by('standby-title').textContent=tr('شاشة الانتظار','Standby');
    by('close-standby').textContent=tr('إغلاق','Close');
    by('open-standby').onclick=()=>{standby(by('standby-screen'),p,t,tr,name);dialog.showModal();};
    by('launcher-preview').replaceChildren(...launcher.map(([ar,en,shape], index)=>{
      const tile=document.createElement('div');tile.append(A.enabled(t)?A.icon(['navigation','music','car','settings'][index],icon(shape)):icon(shape),tr(ar,en));return tile;
    }));
    const vehicle=name('vehicle',p.vehicle);
    by('vehicle-detail-title').textContent=vehicle;
    by('vehicle-detail-note').textContent=tr('رسم عام · زوايا ثنائية الأبعاد','Generic artwork · 2D views');
    by('vehicle-detail-art').setAttribute('aria-label',vehicle);
    decorate(by('vehicle-detail-art'),t);const nextDetail=JSON.stringify([p.vehicle,p.view,p.color,t.mode,t.artwork]);if(nextDetail!==detailKey){R.vehicle(by('vehicle-detail-art'),p,t);detailKey=nextDetail;}
    by('vehicle-angles').setAttribute('aria-label',tr('زوايا العرض','View angles'));
    by('vehicle-swatches').setAttribute('aria-label',tr('ألوان المركبة','Vehicle colors'));
    fill(by('vehicle-angles'),C.views(p.vehicle).map(key=>{
      const b=button(name('view',key),()=>choose('view',key),p.view===key); b.dataset.control=key;return b;
    }));
    fill(by('vehicle-swatches'),Object.entries(C.colors).map(([key,color])=>{
      const label=name('color',key),b=button('',()=>choose('color',key),p.color===key);
      b.dataset.control=key;b.className='swatch';b.setAttribute('aria-label',label);b.title=label;
      b.style.setProperty('--paint',color);return b;
    }));
  }
  root.TablohPremium=Object.freeze({render,standby});
})(window);
