/* Original vector artwork. Only enum IDs, validated colors and numeric inputs reach SVG. */
(function(root){'use strict';
let gradientId=0;const c=root.TablohDesignStudio,L=root.TablohStudioLibrary,ns='http://www.w3.org/2000/svg';
const el=(tag,attrs={},text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n};
const path=(d,stroke,fill='none',w=2)=>el('path',{d,stroke,fill,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round'});
const text=(x,y,s,size=12,fill='currentColor')=>el('text',{x,y,'text-anchor':'middle','font-size':size,fill,'font-variant-numeric':'tabular-nums'},s);
const point=(cx,cy,r,a)=>[cx+r*Math.cos(a*Math.PI/180),cy+r*Math.sin(a*Math.PI/180)];
function arc(cx,cy,r,a,b){const p=point(cx,cy,r,a),q=point(cx,cy,r,b);return 'M'+p.join(' ')+' A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+q.join(' ')}
const A=root.TablohProductionArt;
function raster(location, x,y,width,height) {
 return el('image',{href:location,x,y,width,height,'aria-hidden':'true'});
}
const deferred=new WeakMap();
const observer=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting&&target.isConnected) continue;
  observer.unobserve(target);
  const draw=deferred.get(target);deferred.delete(target);
  if(isIntersecting&&target.isConnected)draw?.();
 }
},{rootMargin:'160px'});
function deferArt(node,draw){deferred.set(node,draw);observer.observe(node);}
function photoVehicle(g,p,t,lazy) {
 const id=A?.vehicleId(p.vehicle,p.view);
 if(!id||!(A.vehicleEnabled?.(t)??A.enabled(t))) return;
 const fallback=el('g');
 fallback.append(...g.childNodes);
 g.append(fallback);
 const art=el('g',{visibility:'hidden'});
 g.append(art);
 const mount=()=>{
  const base=raster(A.url('vehicles',id),6,7,318,141);
  let pending=2;
  const loaded=()=>{
   if(--pending||!art.isConnected) return;
   art.removeAttribute('visibility');
   fallback.setAttribute('display','none');
   g.dataset.v3Vehicle=id;
   g.dataset.v3Paint=p.color;
  };
  base.addEventListener('load',loaded,{once:true});
  art.append(base);
  const paint=raster(A.url('paint',id),6,7,318,141);
  const color=c.colors[p.color], filterId='paint-v3-'+(++gradientId);
  const filter=el('filter',{id:filterId,'color-interpolation-filters':'sRGB',x:0,y:0,width:1,height:1});
  const transfer=el('feComponentTransfer');
  for(const [i,axis] of ['R','G','B'].entries()){
   const pigment=parseInt(color.slice(1+i*2,3+i*2),16)/255;
   transfer.append(el('feFunc'+axis,{type:'table',tableValues:[.025,.32*pigment+.025,.8*pigment+.06,.94*pigment+.06,1].join(' ')}));
  }
  filter.append(transfer);
  const defs=el('defs');defs.append(filter);art.append(defs,paint);
  paint.setAttribute('filter','url(#'+filterId+')');
  paint.addEventListener('load',loaded,{once:true});
 };
 if(lazy)deferArt(g,mount);else mount();
}
function gauge(g, face, t, value=82, max=200, unit='km/h', auxiliary=null) {
 // Use the actual approved renderer, not a substitute generic illustration.
 if(unit==='km/h'){
  if(root.TablohSignatureDials?.preview(g,face,t))return;
  if(root.TablohApprovedSpeedometers?.ids.includes(face)){
   const width=face==='blue-hud'?328:240,height=face==='blue-hud'?191:240;
   g.replaceChildren();delete g.dataset.v3Frame;g.dataset.face=face;
   g.setAttribute('viewBox','0 0 '+width+' '+height);
   g.setAttribute('aria-label',face+' '+(Number.isFinite(value)?value+' km/h (sample)':'speed unavailable'));
   const holder=el('foreignObject',{x:0,y:0,width,height});
   const host=document.createElementNS('http://www.w3.org/1999/xhtml','div');
   host.className='studio-approved-face';holder.append(host);g.append(holder);
   root.TablohApprovedSpeedometers.mount(face,host)?.setSpeed(value);
   return;
  }
  face=({'classic':'analog','hybrid':'ring','sport-bar':'linear','legacy-digital':'digital'})[face]||face;
 }
 const valid=Number.isFinite(value), scaled=valid&&Number.isFinite(max)&&max>0;
 const fraction=scaled?Math.max(0,Math.min(1,value/max)):0;
 const tach=unit==='rpm', shown=valid?new Intl.NumberFormat('en',{maximumFractionDigits:0}).format(value):'—';
 const accent=t.accent, dark=t.mode!=='light';
 g.replaceChildren(); g.setAttribute('viewBox','0 0 320 190');
 g.setAttribute('aria-label',valid?shown+' '+unit+' (sample)':unit+' unavailable');
 g.dataset.face=face;delete g.dataset.v3Frame;
 const analog=['ring','analog','luxury-analog','retro-analog','dual','motorcycle'].includes(face);
 const cx=160,cy=94,start=135,sweep=270;
 const id='instrument-'+(++gradientId);
 if(analog) {
  const ivory=face==='retro-analog', metal=ivory||face==='luxury-analog';
  const ink=ivory?'#362818':t.ink, subdued=ivory?'#684b27':t.muted;
  const defs=el('defs'), grad=el('radialGradient',{id,cx:'48%',cy:'39%',r:'70%'});
  grad.append(el('stop',{offset:'0%','stop-color':ivory?'#fff2d2':t.surface}),
    el('stop',{offset:'100%','stop-color':ivory?'#d8b579':t.background}));
  defs.append(grad); g.append(defs);
  g.append(el('circle',{cx,cy,r:88,fill:'url(#'+id+')',stroke:metal?accent:t.muted,'stroke-opacity':metal?'.9':'.36'}),
    el('circle',{cx,cy,r:83,fill:'none',stroke:accent,'stroke-opacity':metal?'.82':'.34','stroke-width':metal?2:1}));
  const frame=A.frame(face,t);
  let scale;
  if(frame){
   const dynamic=el('g',{transform:'translate(160 94) scale(.78) translate(-160 -94)'});
   const staticFrame=raster(A.url('gauge-frames',frame),64,1,192,186);
   staticFrame.addEventListener('load',()=>{
    if(!dynamic.isConnected) return;
    dynamic.setAttribute('transform','translate(160 94) scale(.78) translate(-160 -94)');
    g.dataset.v3Frame=frame;
   },{once:true});
   dynamic.removeAttribute('transform');
   g.append(staticFrame,dynamic);
   scale=dynamic;
  } else scale=g;
  scale.append(path(arc(cx,cy,76,start,start+sweep),subdued,'none',2));
  if(scaled&&fraction>0) scale.append(path(arc(cx,cy,76,start,start+sweep*fraction),ivory?'#815020':accent,'none',face==='ring'?6:3));
  for(let i=0;i<=40;i++){
   const major=i%10===0,a=start+i*sweep/40;
   const outer=point(cx,cy,71,a),inner=point(cx,cy,major?62:67,a);
   scale.append(path('M'+outer.join(' ')+' L'+inner.join(' '),major?ink:subdued,'none',major?1.8:.8));
   if(major&&scaled){
    const at=point(cx,cy,52,a), tick=max*i/40;
    scale.append(text(at[0],at[1]+3,tach?tick/1000:tick,9,subdued));
   }
  }
  if(face!=='ring'&&scaled){
   const tip=point(cx,cy, face==='retro-analog'?63:59, start+sweep*fraction);
   const tail=point(cx,cy,12,start+sweep*fraction+180);
   scale.append(path('M'+tail.join(' ')+' L'+tip.join(' '),ivory?'#815020':accent,'none',2.8),
     el('circle',{cx,cy,r:5,fill:ink}),el('circle',{cx,cy,r:2,fill:accent}));
  }
  if(face==='motorcycle'||face==='dual') {
   scale.append(path('M27 83 H56 V110 H27 M293 83 H264 V110 H293',accent,'none',1.5));
   if(!tach) scale.append(text(160,169,Number.isFinite(auxiliary)?auxiliary+' rpm':'RPM —',9,subdued));
  }
  scale.append(text(160,face==='ring'?107:133,shown,face==='ring'?43:29,ink),
    text(160,face==='ring'?126:151,unit,10,subdued));
  return;
 }
 if(face==='linear'){
  g.append(path('M12 90 L33 36 L292 19 L308 73',accent,'none',1.5));
  const segments=23;
  for(let i=0;i<segments;i++){
   const x=29+i*11.7,y=69-i*1.4;
   g.append(path('M'+x+' '+y+' l9 -1 -6 23 -9 1Z','none',
     scaled&&i<Math.ceil(fraction*segments)?accent:(dark?'#3a414d':'#bcc8d6'),0));
  }
 } else if(face==='digital'){
  const frame=A.frame(face,t);
  let backing;
  if(frame){
   backing=raster(A.url('gauge-frames',frame),20,3,280,184);
   backing.addEventListener('load',()=>{if(backing.isConnected)g.dataset.v3Frame=frame;},{once:true});
  }
  g.append(path('M24 64 L58 26 H262 L296 64 V122 L262 156 H58 L24 122Z',accent,t.surface,2),
    path('M43 65 L68 40 H252 L277 65 M43 121 L68 144 H252 L277 121',t.muted,'none',1));
  if(backing)g.append(backing);
  if(scaled) g.append(path('M85 142 H'+(85+150*fraction),accent,'none',4));
 } else if(face==='hud'){
  g.append(path('M34 112 V73 H76 M286 112 V73 H244 M94 143 H226',accent,'none',1.5));
 } else {
  g.append(path(arc(cx,103,77,155,385),t.muted,'none',1));
  if(scaled&&fraction>0) g.append(path(arc(cx,103,77,155,155+230*fraction),accent,'none',2.5));
 }
 g.append(text(160,118,shown,51,t.ink),text(160,138,unit,10,t.muted));
}
const carShapes={sedan:'M27 97 L50 83 L92 48 Q135 40 185 49 L231 82 L287 91 Q307 94 309 113 L305 126 H20 L18 110Z',hatchback:'M22 95 L55 80 L88 44 H208 Q230 48 257 86 L302 98 V125 H20Z',suv:'M18 91 L42 63 L73 37 H232 L273 80 L306 92 V127 H17Z',coupe:'M24 100 L57 87 L115 47 Q164 36 203 56 L254 89 L306 99 V126 H20Z',pickup:'M20 97 L32 79 L71 43 H157 L188 84 H303 V128 H20Z',van:'M19 94 L37 45 Q43 32 65 32 H252 L303 81 V128 H19Z',wagon:'M20 94 L44 80 L79 43 H231 L273 82 L303 94 V126 H20Z'};
function vectorVehicle(g,p,t){g.replaceChildren();g.setAttribute('viewBox','0 0 330 155');const body=c.colors[p.color],bike=c.vehicles[p.vehicle].type==='motorcycle',view=bike&&p.view==='top'?'side':p.view;const wheel=(x,y,r)=>{g.append(el('circle',{cx:x,cy:y,r,fill:'#111922',stroke:'#37434f','stroke-width':2}),el('circle',{cx:x,cy:y,r:r*.72,fill:'#aebac3',stroke:'#465461','stroke-width':2}));for(let i=0;i<10;i++){const q=point(x,y,r*.53,i*36);g.append(path('M'+x+' '+y+' L'+q.join(' '),'#344554','none',2))}g.append(el('circle',{cx:x,cy:y,r:r*.17,fill:'#d6dde3'}))};
 g.append(el('ellipse',{cx:165,cy:137,rx:141,ry:7,fill:'#000','fill-opacity':'.18'}));
 const paint='studio-paint-'+(++gradientId), glassId=paint+'-glass', defs=el('defs');
 const material=(id,stops)=>{
  const gradient=el('linearGradient',{id,x1:'0%',y1:'0%',x2:'0%',y2:'100%'});
  for(const [offset,color] of stops) gradient.append(el('stop',{offset,'stop-color':color}));
  defs.append(gradient);
  return 'url(#'+id+')';
 };
 const paintFill=material(paint,[
  ['0%','color-mix(in srgb,'+body+' 62%,white)'],
  ['34%',body],['56%','color-mix(in srgb,'+body+' 74%,#182530)'],
  ['75%','color-mix(in srgb,'+body+' 80%,#b1c2ce)'],
  ['100%','#263342']
 ]);
 const glassFill=material(glassId,[['0%','#587388'],['42%','#2b4557'],['100%','#132533']]);
 g.append(defs);
 if(view==='front'||view==='rear'){
 const endHeight={suv:1.15,pickup:1.1,van:1.18,coupe:.8,hatchback:.94,wagon:1.02,scooter:.83,sportbike:.9,cruiser:.85,adventure:1.12}[p.vehicle]||1;
 const before=g.children.length;
 const d=bike?'M133 130 L142 64 L123 44 L145 29 H185 L207 44 L188 64 L197 130Z':'M64 109 L71 66 L106 34 H224 L259 66 L266 109 Q268 128 247 132 H83 Q62 128 64 109Z';g.append(path(d,'#52606a',paintFill,1.5),path(bike?'M140 48 H190':'M91 64 L115 40 H215 L239 64Z','#152a38',glassFill,2),path(bike?'M145 76 H185':'M81 92 H123 M207 92 H249',view==='rear'?'#fa5356':'#e5f7ff','none',7),path(view==='rear'?'M104 110 H226 M143 119 H187':'M130 111 H200 M134 116 H196','#17222b','none',4));
 for(const node of [...g.children].slice(before)) node.setAttribute('transform','translate(0 133) scale(1 '+endHeight+') translate(0 -133)');
 return}
 if(view==='top'){
 const top={van:[0,4],suv:[6,8],pickup:[3,45],coupe:[17,15],hatchback:[13,27],wagon:[10,10],sedan:[14,13]}[p.vehicle];
 g.append(el('rect',{x:96,y:12,width:138,height:132,rx:top[0]+10,fill:paintFill,stroke:'#596a78'}),el('rect',{x:110,y:45,width:110,height:78-top[1],rx:11,fill:glassFill}),path('M110 64 H220 M112 '+(123-top[1])+' H218','#142936','none',3),path('M111 23 H148 M182 23 H219','#e9faff','none',5));return}
 if(bike){wheel(67,113,29);wheel(264,113,29);const scooter=p.vehicle==='scooter',cruiser=p.vehicle==='cruiser',sport=p.vehicle==='sportbike',adventure=p.vehicle==='adventure';g.append(path('M67 113 L120 61 L185 102 L264 113 M185 102 L235 43 L264 113','#a6b2bd','none',6),path(scooter?'M43 94 Q58 51 98 57 L127 86 H196 L219 35 H237 L249 74 L220 111 H94Z':cruiser?'M73 90 L110 54 L160 65 L182 95 L225 72 L235 42 H250 L262 87 L214 113 H100Z':sport?'M69 79 L108 48 Q143 40 177 59 L211 59 L233 35 L255 43 L277 81 L244 95 L213 115 H128 L107 81Z':adventure?'M67 83 L98 55 L164 60 L199 70 L219 43 L239 25 L255 40 L274 65 L244 69 L222 108 H119Z':'M68 83 L107 47 Q144 36 174 56 L206 69 L228 33 H246 L263 84 L221 111 H115Z','#52616e',paintFill,1.5),path('M104 52 H157','#17232e','none',10),path('M140 111 H208','#53616e','none',8),path('M135 90 L151 106 H180 L195 92','#a2b1bd','none',2),path('M234 31 H252','#bbc7d0','none',4),path('M244 65 H258','#fff3bc','none',5));}
 else{g.append(path(carShapes[p.vehicle]||carShapes.sedan,'#5d6d79',paintFill,1.5));const glass=p.vehicle==='pickup'?'M77 50 H150 L177 81 H62Z':p.vehicle==='van'?'M72 42 H242 L275 80 H47Z':'M98 51 H181 L224 82 H68Z';g.append(path(glass,'#9faeba',glassFill,1.5),path('M147 54 V81 M205 65 L212 82','#172a38','none',3),path('M41 100 Q95 92 145 96 T292 99','#e5f1f8','none',1),path('M101 118 Q169 124 232 117','#273744','none',2),path('M112 87 V122 M209 87 V122','#263b4a','none',1),path('M165 94 H180 M236 94 H251','#c0c9d0','none',2),path('M285 94 H304','#fff5cc','none',5),path('M22 98 H39','#f05a5b','none',5));wheel(77,124,25);wheel(255,124,25)}
}
function vehicle(g,p,t,lazy=false){
 delete g.dataset.v3Vehicle;delete g.dataset.v3Paint;
 vectorVehicle(g,p.view==='three-quarter'?{...p,view:'side'}:p,t);
 photoVehicle(g,p,t,lazy);
}
function clock(host,p,t){
 host.replaceChildren(); host.dataset.clockFace=p.clock; delete host.dataset.v3Clock;
 const digits=s=>p.digits==='arabic'?String(s).replace(/[0-9]/g,x=>'٠١٢٣٤٥٦٧٨٩'[+x]):String(s);
 const sample=digits('12:45'+(p.seconds?':00':'')+(p.clockFormat==='12'?' PM':''));
 const analog=['analog','luxury','retro'].includes(p.clock);
 const asset=A.clock(p.clock,t);
 if(analog){
  const g=el('svg',{viewBox:'0 0 140 140',width:128,height:128,role:'img','aria-label':sample});
  const fallback=el('g');
  fallback.append(el('circle',{cx:70,cy:70,r:64,fill:t.surface,stroke:t.accent,'stroke-width':2}));
  for(let i=0;i<60;i++){
   const a=i*6-90,x=point(70,70,58,a),y=point(70,70,i%5===0?50:55,a);
   fallback.append(path('M'+x.join(' ')+' L'+y.join(' '),t.ink,'none',i%5===0?2:1));
   if(i%15===0){
    const n=point(70,70,40,a);
    fallback.append(text(n[0],n[1]+4,digits(i/5||12),12,t.ink));
   }
  }
  g.append(fallback);
  const hands=el('g');
  hands.append(path('M70 70 L24 70','currentColor','none',3),path('M70 70 L78 43',t.accent,'none',5),
    el('circle',{cx:70,cy:70,r:4,fill:t.accent}));
  if(p.seconds) hands.append(path('M70 70 V17','currentColor','none',1));
  if(asset){
   const dial=raster(asset,2,1,136,138);
   dial.addEventListener('load',()=>{
    if(!g.isConnected) return;
    fallback.setAttribute('display','none');
    hands.setAttribute('color',p.clock==='retro'?'#352313':'#f7f2e7');
    host.dataset.v3Clock=p.clock;
   },{once:true});
   g.append(dial);
  }
  g.append(hands);host.append(g);
 }else{
  if(asset){
   const frame=document.createElement('img');
   frame.className='v3-clock-frame';frame.alt='';frame.loading='lazy';frame.decoding='async';
   frame.addEventListener('load',()=>{if(frame.isConnected) host.dataset.v3Clock=p.clock;},{once:true});
   frame.addEventListener('error',()=>frame.remove(),{once:true});frame.src=asset;host.append(frame);
  }
  const reading=document.createElement('b');reading.textContent=sample;host.append(reading);
  if(p.clock==='vehicle'||p.clock==='dual'){
   const sub=document.createElement('small');
   sub.textContent=p.clock==='dual'?digits('UTC 10:45'):c.vehicles[p.vehicle]?.en||'Generic';host.append(sub);
  }
 }
 if(p.date){const d=document.createElement('small');d.textContent=digits('13 / 12 / 2026');host.append(d);}
}
function release(host){for(const g of host.querySelectorAll('svg,.design-art')){if(deferred.has(g)){observer.unobserve(g);deferred.delete(g);}}}
root.TablohStudioRender=Object.freeze({gauge,vehicle,vectorVehicle,clock,release,deferArt});
})(window);