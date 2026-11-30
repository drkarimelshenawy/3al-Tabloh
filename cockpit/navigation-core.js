(function(root){'use strict';
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
 function meters(a,b){const r=Math.PI/180,x=(b[1]-a[1])*r,y=(b[0]-a[0])*r,s=Math.sin(x/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(y/2)**2;return 6371000*2*Math.atan2(Math.sqrt(s),Math.sqrt(Math.max(0,1-s)))}
 function route(raw){
  const coords=raw?.geometry?.coordinates;
  if(!Array.isArray(coords)||coords.length<2||coords.length>200000||!coords.every(valid)||!Number.isFinite(raw.distance)||!Number.isFinite(raw.duration)||raw.distance<0||raw.duration<0)throw Error('invalid-route');
  const steps=(raw.legs||[]).flatMap(leg=>leg.steps||[]);if(!steps.length||steps.some(x=>!valid(x.maneuver?.location)))throw Error('invalid-route-steps');
  let sum=0;const cumulative=[0];for(let i=1;i<coords.length;i++){sum+=meters(coords[i-1],coords[i]);cumulative.push(sum)}
  return {...raw,steps,cumulative,length:sum};
 }
 function progress(r,point){
  if(!valid(point))throw Error('invalid-position');let index=0,away=Infinity,along=0;const coords=r.geometry.coordinates;
  for(let i=0;i<coords.length-1;i++){
   const a=coords[i],b=coords[i+1],scale=Math.cos(point[1]*Math.PI/180),dx=(b[0]-a[0])*scale,dy=b[1]-a[1],px=(point[0]-a[0])*scale,py=point[1]-a[1];
   const denominator=dx*dx+dy*dy,t=denominator?Math.max(0,Math.min(1,(px*dx+py*dy)/denominator)):0;
   const projected=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=meters(point,projected);
   if(d<away){away=d;index=i;along=r.cumulative[i]+t*(r.cumulative[i+1]-r.cumulative[i])}
  }
  const remaining=Math.max(0,r.length-along),seconds=r.length?remaining/r.length*r.duration:0;return {index,away,remaining,seconds};
 }

 function instruction(step,lang){const en=lang==='en',m=step.maneuver||{},modifier=m.modifier||'',words={left:['يسارًا','left'],right:['يمينًا','right'],'slight left':['قليلًا لليسار','slight left'],'slight right':['قليلًا لليمين','slight right'],'sharp left':['يسارًا بحدة','sharp left'],'sharp right':['يمينًا بحدة','sharp right'],straight:['مباشرة','straight'],uturn:['ارجع للخلف','make a U-turn']};
  const direction=words[modifier]?.[en?1:0]||modifier,name=String(step.name||'').slice(0,100);
  if(m.type==='arrive')return en?'Arrive at destination':'وصلت إلى الوجهة';
  if(m.type==='depart')return (en?'Head onto ':'ابدأ على ')+name;
  if(m.type==='roundabout'||m.type==='rotary')return (en?'At the roundabout take exit ':'عند الدوار اسلك المخرج ')+(m.exit||'')+(name?' · '+name:'');
  return (en?'Continue / turn ':'استمر / انعطف ')+direction+(name?' · '+name:'');
 }
 const api={valid,meters,route,progress,instruction};root.TablohNavigationCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
