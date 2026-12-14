/* Hybrid deck: a view over the existing services. No sensor startup or persisted state. */
(function(root){
 'use strict';
 const doc=root.document;
 const designs=['titanium','neon-pulse','crystal','egyptian-gt'];
 const ns='http://www.w3.org/2000/svg';
 function svg(parent,type,attrs,label){
  const node=doc.createElementNS(ns,type);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(label!==undefined)node.textContent=label;
  parent.append(node);return node
 }
 function face(dial,theme){
  const old=dial.querySelector('.deck-face');
  if(old?.dataset.design===theme)return old;
  old?.remove();
  const el=svg(dial,'svg',{viewBox:'0 0 320 320',class:'deck-face',role:'img','data-design':theme});
  const bar=theme==='neon-pulse',gt=theme==='egyptian-gt',glass=theme==='crystal';
  const point=(i,r)=>{const a=(135+i*2.7)*Math.PI/180;return [160+r*Math.cos(a),160+r*Math.sin(a)]};
  const path=r=>'M'+point(0,r)+'A'+r+' '+r+' 0 1 1 '+point(100,r);
  const rail=bar?'M22 211L88 89H298':path(137);
  if(glass){
   // Mirror the same scale on both bevels. Each facet covers 10 km/h.
   for(const side of [1,-1]){
    const group=svg(el,'g',{transform:side===1?'translate(0 0)':'translate(320 0) scale(-1 1)'});
    svg(group,'path',{d:'M26 254L10 150L26 46L105 16L64 87L54 150L64 213L105 284Z',fill:'var(--p7-accent)',opacity:.08});
    svg(group,'path',{d:'M26 254L10 150L26 46L105 16',stroke:'var(--p7-accent)',fill:'none',opacity:.45});
    for(let i=0;i<20;i++){
     const y=245-i*10,x=22+Math.abs(150-y)*.17;
     svg(group,'path',{class:'deck-facet',d:'M'+x+' '+y+'l16 -5v-7l-16 5Z',fill:'var(--p7-accent)',opacity:.16})
    }
   }
   for(let i=0;i<=4;i++)svg(el,'text',{class:'deck-scale',x:64+Math.abs(2-i)*8,y:247-i*49},String(i*50));
   svg(el,'text',{x:160,y:84,class:'deck-source'},'');
   svg(el,'text',{x:160,y:178,class:'deck-digits'},'—');
   svg(el,'text',{x:160,y:219,class:'deck-unit'},'km/h');
   return el
  }
  if(!bar){
   svg(el,'circle',{cx:160,cy:160,r:151,fill:'none',stroke:'currentColor',opacity:.14});
   svg(el,'path',{d:path(125),fill:'none',stroke:'var(--p7-accent)',opacity:.35});
   if(gt)for(let i=0;i<=50;i++){
    const points=[point(i*2,148),point(i*2+1,141),point(i*2+2,148)];
    svg(el,'polyline',{points:points.join(' '),fill:'none',stroke:'var(--p7-accent)',opacity:.7})
   }
  }
  const track={d:rail,fill:'none',pathLength:100,'stroke-width':bar?15:5,'stroke-linecap':'butt'};
  svg(el,'path',{...track,stroke:'currentColor',opacity:.16});
  svg(el,'path',{...track,class:'deck-load',stroke:'var(--p7-accent)','stroke-dasharray':'0 101'});
  for(let i=0;i<=100;i+=bar?4:1){
   const major=i%20===0;
   let a=point(i,131),b=point(i,major?114:i%5?128:122),label=point(i,100);
   if(bar){
    const length=i*3.487;
    a=length<138.7?[22+length*.476,211-length*.88]:[88+length-138.7,89];
    b=[a[0]-(length<138.7?14:0),a[1]-(length<138.7?7:14)];
    label=[b[0]+(i<40?4:0),b[1]-10]
   }
   svg(el,'line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'currentColor','stroke-width':major?2:1,opacity:major?.9:.36});
   if(major)svg(el,'text',{x:label[0],y:label[1]+4,class:'deck-scale'},String(i*2))
  }
  const center=bar?184:160;
  svg(el,'text',{x:center,y:bar?193:182,class:'deck-digits'},'—');
  svg(el,'text',{x:center,y:bar?220:207,class:'deck-unit'},'km/h');
  svg(el,'text',{x:160,y:263,class:'deck-source'},'');
  return el
 }
 let stage,rail,panels,theme,custom,active='navigation',last=null,locked=false,buttons=[];
 function reset(){
  last=null;draw()
 }
 function draw(){
  if(!stage?.hasAttribute('data-deck')||!custom)return;
  const el=stage.querySelector('.deck-face');if(!el)return;
  const n=last?.kmh,valid=Number.isFinite(n)&&n>=0&&n<=360&&['gps','obd'].includes(last.source);
  const key=valid?last.source+Math.round(n):'-';
  if(el.dataset.reading===key)return;
  el.dataset.reading=key;
  el.setAttribute('aria-label',valid?Math.round(n)+' km/h '+last.source.toUpperCase():'—');
  el.querySelector('.deck-digits').textContent=valid?String(Math.round(n)):'—';
  el.querySelector('.deck-source').textContent=valid?last.source.toUpperCase():(doc.documentElement.lang.startsWith('ar')?'بانتظار السرعة':'NO SIGNAL');
  if(theme==='crystal'){
   el.querySelectorAll('.deck-facet').forEach((facet,i)=>facet.setAttribute('opacity',valid&&i%20<Math.round(n/10)?1:.16));
   return
  }
  el.querySelector('.deck-load').setAttribute('stroke-dasharray',(valid?Math.min(100,n/2):0)+' 101')
 }
 function choose(id){
  if(!stage?.hasAttribute('data-deck'))return;
  active=locked||doc.body.dataset.drivingSafety==='active'?'navigation':id;
  if(!panels[active]?.length)active='navigation';
  stage.dataset.deck=active;
  const cue=stage.querySelector('.pro-drive-instruction');
  stage.toggleAttribute('data-deck-guiding',!!(locked&&cue&&!cue.hidden&&cue.dataset.phase!=='idle'));
  for(const [name,list] of Object.entries(panels))for(const node of list)
   node.toggleAttribute('data-deck-off',name!==active);
  for(const b of buttons){
   b.disabled=b.dataset.panel!=='navigation'&&(locked||doc.body.dataset.drivingSafety==='active'||!panels[b.dataset.panel].length);
   b.setAttribute('aria-pressed',String(b.dataset.panel===active))
  }
 }
 function mount(host,nodes,design,enabled,useFace){
  if(!enabled||!designs.includes(design)){
   if(stage){
    rail.remove();stage.removeAttribute('data-deck');
    for(const node of stage.querySelectorAll('[data-deck-off],[data-deck-dial]')){
     node.removeAttribute('data-deck-off');node.removeAttribute('data-deck-dial')
    }
    stage.querySelector('.deck-face')?.remove();stage.removeAttribute('data-deck-guiding');stage=null;active='navigation';buttons=[]
   }
   return
  }
  if(!stage){
   stage=host;rail=doc.createElement('div');rail.className='deck-switch';
   const ar=doc.documentElement.lang.startsWith('ar');
   for(const [name,arabic,english] of [['navigation','الملاحة','Map'],['media','الميديا','Media'],['trip','الرحلة','Trip'],['obd','القراءات','Sensors']]){
    const button=doc.createElement('button');button.type='button';button.dataset.panel=name;
    button.textContent=ar?arabic:english;button.onclick=()=>choose(name);
    buttons.push(button);rail.append(button)
   }
   stage.append(rail);stage.dataset.deck='navigation'
  }
  panels={navigation:[nodes.navigation],media:[nodes.media],trip:[nodes.vehicle,nodes.wideTrip,nodes.narrowTrip],obd:[nodes.obd]};
  for(const key in panels)panels[key]=panels[key].filter(node=>node&&!node.hidden&&!node.hasAttribute('data-pro-suppressed'));
  theme=design;custom=useFace;
  const dial=nodes.speed?.querySelector('.dial');
  if(dial){dial.toggleAttribute('data-deck-dial',custom);if(custom)face(dial,theme);else dial.querySelector('.deck-face')?.remove()}
  choose(active);draw()
 }
 root.TablohDriveDeck={mount};
 root.addEventListener('tabloh-speed',e=>{last=doc.hidden?null:e.detail;draw()});
 root.addEventListener('tabloh-active-vehicle',reset);
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)reset()});
 root.addEventListener('tabloh-drive-navigation-summary',e=>{
  locked=e.detail?.guiding===true||['guidance','waiting','rerouting','guiding'].includes(e.detail?.phase);choose(active);queueMicrotask(()=>choose(active))
 });
 new MutationObserver(()=>choose(active)).observe(doc.body,{attributes:true,attributeFilter:['data-driving-safety']})
})(window);
