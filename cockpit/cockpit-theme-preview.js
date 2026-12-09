/* Appearance previews: local illustrative diagrams, not live cockpit controllers. */
(function(root){
 'use strict';
 const palettes={
  drive:{
   original:['#10202d','#192d3b','#264d60','#e0ba7e','#edf8ff','#75d7ed'],
   'night-gt':['#050e17','#101e2b','#0a2234','#ecd4a9','#f3f7fa','#50e1ff'],
   'day-sport':['#e5e9ed','#f7f8f9','#e1e8eb','#aa4206','#101b27','#db5506']
  },
  autohome:{
   original:['#101c22','#203846','#2f5267','#e0bb82','#f5f2ef','#8dcadb'],
   lounge:['#14191d','#24282d','#282c31','#ecd1ac','#f1e7dc','#d4a980'],
   studio:['#e9edf1','#f8fafc','#e0e6ed','#175aae','#122338','#357cc7']
  }
 };
 const names={original:['التصميم الحالي','Current design'],'night-gt':['Night GT','Night GT'],'day-sport':['Day Sport','Day Sport'],lounge:['Lounge','Lounge'],studio:['Studio','Studio']};
 const labels={
  drive:['وضع القيادة','Drive Mode'],autohome:['أوتو هوم','AutoHome'],map:['الخريطة','Map'],media:['الميديا','Media'],trip:['الرحلة','Trip'],
  weather:['الطقس','Weather'],service:['الصيانة','Maintenance'],apps:['التطبيقات','Apps'],angle:['الوجهة','Destination'],
  time:['١٠:٤٢','10:42'],sample:['معاينة الشكل • بيانات توضيحية','Appearance preview • Sample data']
 };
 const symbols={
  house:'M1 7 8 1l7 6M3 6v8h4v-4h2v4h4V6',map:'M2 3l4-2 4 2 4-2v11l-4 2-4-2-4 2ZM6 2v10m4-9v10',
  music:'M6 12V3l7-2v9M6 6l7-2M6 12c0 3-5 3-5 0s5-3 5 0m7-2c0 3-5 3-5 0s5-3 5 0',
  gear:'M8 2v2m0 8v2m6-6h-2M4 8H2m10-4-2 2M6 10l-2 2m8 0-2-2M6 6 4 4M11 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  grid:'M2 2h5v5H2zm7 0h5v5H9zM2 9h5v5H2zm7 0h5v5H9z',
  dial:'M1 12a7 7 0 1 1 14 0m-7-1 3-5m-3 4v2',
  car:'M2 8l2-4h8l2 4v5H2Zm0 0h12M4 10h2m4 0h2m-8 3v2m8-2v2'
 };
 const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const clean=(mode,theme)=>has(palettes,mode)?[mode,has(palettes[mode],theme)?theme:'original']:null;
 function layout(mode,theme,portrait){
  if(mode==='drive'){
   if(portrait)return {map:[8,27,224,145],trip:[8,178,224,22],media:[8,206,107,100],gauge:[121,206,111,100]};
   if(theme==='original')return {map:[8,27,149,167],gauge:[164,27,106,106],media:[278,27,114,106],trip:[164,141,228,53]};
   return {map:[8,27,241,167],gauge:[257,27,135,85],media:[257,119,135,75]};
  }
  if(portrait){
   if(theme==='original')return {clock:[8,27,224,53],map:[8,87,224,72],service:[8,166,224,54],media:[8,228,224,78]};
   return {clock:[8,27,224,50],apps:[8,84,224,79],weather:[8,170,108,60],service:[124,170,108,60],media:[8,237,224,69]};
  }
  if(theme==='original')return {clock:[8,27,122,75],map:[138,27,254,75],service:[8,109,122,85],media:[138,109,254,85]};
  return {clock:[8,27,127,80],apps:[142,27,250,80],weather:[8,114,122,80],service:[138,114,122,80],media:[268,114,124,80]};
 }
 function illustration(mode,theme,portrait,ar){
  const [bg,card,secondary,accent,ink,active]=palettes[mode][theme],w=portrait?240:400,h=portrait?337:227,ss=layout(mode,theme,portrait);
  const t=key=>labels[key][ar?0:1];
  const rect=(x,y,width,height,fill,rx=3,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="'+rx+'" fill="'+fill+'" stroke="'+stroke+'"/>';
  const tx=(v,x,y,size,color=ink,align='start')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+color+'" font-size="'+size+'" font-weight="700">'+v+'</text>';
  const glyph=(id,x,y,scale=1,color=ink)=>'<path transform="translate('+x+' '+y+') scale('+scale+')" d="'+symbols[id]+'" fill="none" stroke="'+color+'" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>';
  let s=rect(0,0,w,h,bg,7)+rect(0,0,w,20,card,3)+tx(t(mode),ar?w-9:9,13,8,ink,ar?'end':'start')+tx(t('time'),ar?9:w-9,13,8,accent,ar?'start':'end');
  for(const id of Object.keys(ss)){
   let [x,y,a,b]=ss[id];if(ar)x=w-x-a;
   s+=rect(x,y,a,b,id==='map'?secondary:card,6,secondary);
   const own=(str,n,dy=12,size=7.5)=>tx(str,ar?x+a-n:x+n,y+dy,size,ink,ar?'end':'start');
   if(id==='map'){
    // The map is a diagram of the map card: no tile requests, service, or real coordinates.
    s+='<svg x="'+(x+1)+'" y="'+(y+1)+'" width="'+(a-2)+'" height="'+(b-2)+'" viewBox="0 0 240 150" preserveAspectRatio="none" overflow="hidden" aria-hidden="true">';
    s+='<path d="M-10 32 50 59 98 35 120 0m-124 50 79 32 24 64m-61-9 28-41 58-26 70 77m10-150-62 63 12 54 45 38m-7-140 57 38m-240 36 52 31 137-49 60 9m-89-66 11 56 65 45" fill="none" stroke="'+ink+'" opacity=".19" stroke-width="2.2"/>';
    s+='<path d="M124 133 124 93 145 68 145 40 172 21" fill="none" stroke="'+active+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="m124 91 8 14-8-3-8 3Z" fill="'+ink+'"/>';
    s+='</svg>'+rect(x+5,y+5,44,14,bg)+tx(t('map'),x+27,y+15,7.2,ink,'middle');
   }else if(id==='gauge'){
    const cx=x+a/2,cy=y+b/2+3;
    if(theme!=='day-sport'){
     const r=Math.min(a,b)*.38;
     s+='<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+bg+'" stroke="'+accent+'" stroke-width="2"/>';
     const angle=(Math.PI*101/180);
     s+='<path d="M'+(cx-r*.77)+' '+(cy+r*.51)+' A'+(r*.92)+' '+(r*.92)+' 0 0 1 '+(cx-r*.88)+' '+(cy-r*.2)+'" fill="none" stroke="'+active+'" stroke-width="2"/>';
     if(theme==='night-gt')s+='<path d="M'+cx+' '+cy+'l'+(-Math.sin(angle)*r*.83)+' '+(Math.cos(angle)*r*.83)+'" fill="none" stroke="'+accent+'" stroke-width="1.3"/>';
    }else s+=rect(x+a*.15,y+b*.78,a*.7,2,active,1);
    s+=tx('68',cx,cy+6,theme==='day-sport'?26:20,ink,'middle')+tx('km/h',cx,cy+16,6.4,ink,'middle');
   }else if(id==='clock'){
    s+=tx(t('time'),x+a/2,y+b*.57,b>55?26:20,accent,'middle')+tx(t('autohome'),x+a/2,y+b*.82,7,ink,'middle');
   }else if(id==='apps'){
    const rows=theme==='studio'?2:1,icons=['map','car','music','grid','dial','house','gear','car'];
    for(let i=0;i<rows*4;i++){
     const tw=(a-16)/4,th=(b-12)/rows,xx=x+6+(i%4)*tw,yy=y+6+Math.floor(i/4)*th;
     s+=rect(xx,yy,tw-3,th-3,secondary,4)+glyph(icons[i],xx+(tw-15)/2,yy+(th-15)/2,.75,i%2?accent:active);
    }
   }else{
    s+=own(t(id),8);
    if(id==='media'){
     s+=rect(x+8,y+21,Math.min(a*.29,32),Math.min(b*.32,24),secondary,4)+glyph('music',x+11,y+24,.65,accent);
     s+=rect(x+Math.min(a*.29,32)+13,y+24,Math.max(12,a-Math.min(a*.29,32)-23),2,accent,1);
     if(b>48)s+=rect(x+8,y+b-13,a-16,2,secondary,1)+rect(x+8,y+b-13,a*.27,2,active,1);
    }else if(id==='trip')s+=glyph('car',ar?x+9:x+a-22,y+5,.65,accent);
    else{
     s+=tx(id==='weather'?'24°':'1,200 km',x+a/2,y+b*.65,Math.min(a*.16,17),accent,'middle');
    }
   }
  }
  s+=rect(4,h-24,w-8,20,card,4);
  const dock=mode==='drive'?['house','dial','music','grid','gear']:['house','map','music','grid','gear'];
  for(let i=0;i<dock.length;i++){
   const dx=4+(i+.5)*(w-8)/dock.length;
   s+=glyph(dock[i],dx-5,h-19,.64,i===0?accent:ink);
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+names[theme][ar?0:1]+' — '+t('sample')+'" viewBox="0 0 '+w+' '+h+'" class="cockpit-preview-diagram cockpit-preview-'+(portrait?'portrait':'landscape')+'">'+s+'</svg>';
 }
 function render(host,options={}){
  if(!host?.ownerDocument)return false;
  const modeAndTheme=clean(options.mode,options.theme);
  if(!modeAndTheme)return false;
  const [mode,theme]=modeAndTheme,doc=host.ownerDocument;
  const ar=(options.lang||doc.documentElement.lang||'').split('-')[0]!=='en';
  const view=doc.createElement('figure');view.className='cockpit-theme-preview';view.dataset.mode=mode;view.dataset.theme=theme;
  if(['portrait','landscape'].includes(options.orientation))view.dataset.previewOrientation=options.orientation;
  const body=doc.createElement('div');body.className='cockpit-preview-body';
  body.innerHTML=illustration(mode,theme,false,ar)+illustration(mode,theme,true,ar);
  const title=doc.createElement('figcaption');title.className='cockpit-preview-caption';title.textContent=labels.sample[ar?0:1];
  view.append(body,title);host.replaceChildren(view);return view;
 }
 const api=Object.freeze({render});
 root.TablohThemePreview=api;
 if(typeof module==='object'&&module.exports)module.exports={clean,layout,illustration,render};
})(typeof globalThis!=='undefined'?globalThis:this);
