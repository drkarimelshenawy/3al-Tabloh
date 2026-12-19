/* Local illustrations for the AutoHome standby; no sensors or media permissions. */
(function(root){'use strict';
 const styles=Object.freeze([['rafiq-lamps','رفيق الفوانيس','Headlight companion'],['rafiq-pixel','رفيق LED','LED companion'],['rafiq-car','العربية الصغيرة','Little car'],['rafiq-road','الطريق الليلي','Night drive'],['rafiq-origami','تحوّل ورقي','Paper Transform'],['rafiq-stars','نجوم التابلوه','Tabloh Constellation']].map(Object.freeze));
 const ids=new Set(styles.map(([name])=>name));
 const isStyle=id=>ids.has(id);
 const isArt=id=>id==='rafiq-origami'||id==='rafiq-stars';
 const isFace=id=>isStyle(id)&&id!=='rafiq-road'&&!isArt(id);
 const expressions=['blink','look-left','look-right','double-blink','curious','wink','smile'];
 const pick=(previous,random=Math.random)=>{
  const choices=expressions.filter(x=>x!==previous);return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];
 };
 function movingRoadAllowed({autoHome,open,preview,style,blocked,moved}){
  return autoHome&&open&&!preview&&isStyle(style)&&!blocked&&moved;
 }
 const svg=(body)=>'<svg viewBox="0 0 480 220" aria-hidden="true" focusable="false">'+body+'</svg>';
 const group=(x,y,side,content)=>'<g transform="translate('+x+' '+y+')"><g class="rafiq-eye rafiq-'+side+'">'+content+'</g></g>';
 const pupil=(r)=>'<g class="rafiq-pupil"><circle r="'+r+'" fill="#060e15"/><circle cx="'+r*.32+'" cy="'+r*-.39+'" r="'+r*.21+'" fill="#fff"/></g>';
 function lamps(){
  const shape='M-69-32Q-25-35 34-25 61-19 68 13 71 27 53 28H-38Q-50 28-54 17Z';
  const eye=left=>'<path d="'+shape+'" transform="scale('+(left?1:-1)+' 1)" fill="#0b242b" stroke="var(--rafiq-light)" stroke-width="4"/><ellipse rx="31" ry="24" fill="var(--rafiq-light)" opacity=".82"/>'+pupil(15);
  return svg('<g class="rafiq-lamps-shell" fill="none" stroke="#293c47" stroke-width="2"><path d="M35 123q16 35 106 39l52 17m252-56q-16 35-106 39l-52 17"/></g>'+group(125,91,'left',eye(true))+group(355,91,'right',eye(false))+'<path class="rafiq-mouth" d="M194 132Q240 157 286 132"/>');
 }
 function pixel(){
  let dots='';for(let y=-4;y<=4;y++)for(let x=-2;x<=2;x++)if(!(Math.abs(y)===4&&Math.abs(x)===2))dots+='<circle cx="'+x*12+'" cy="'+y*12+'" r="3.9"/>';
  const eye='<g fill="var(--rafiq-light)">'+dots+'</g><g class="rafiq-pupil"><rect x="-12" y="-14" width="24" height="28" rx="9" fill="#05242c"/><circle cx="5" cy="-6" r="3.1" fill="#fff"/></g>';
  return svg(group(170,95,'left',eye)+group(310,95,'right',eye)+'<path class="rafiq-mouth rafiq-dotted" d="M214 156Q240 177 266 156"/>');
 }
 function car(){
  const eye='<ellipse rx="28" ry="23" fill="var(--rafiq-light)"/>'+pupil(15);
  return svg('<defs><linearGradient id="rafiq-body" x2="0" y2="1"><stop stop-color="#70808a"/><stop offset=".55" stop-color="#303c46"/><stop offset="1" stop-color="#0b131c"/></linearGradient><radialGradient id="rafiq-car-shade"><stop stop-color="#ab6f44" stop-opacity=".48"/><stop offset="1" stop-color="#ab6f44" stop-opacity="0"/></radialGradient></defs><ellipse cx="240" cy="196" rx="155" ry="19" fill="url(#rafiq-car-shade)"/><path d="M94 145H135V199H109Q94 199 94 184ZM345 145H386V184Q386 199 371 199H345Z" fill="#121820" stroke="#2e343d" stroke-width="2"/><path d="M95 123H77Q61 121 62 110T83 101l20 13m282 9h18q16-2 15-13t-21-9l-20 13" fill="#563b30" stroke="#cc9163" stroke-width="2"/><path d="M85 160Q84 125 110 112l20-49q16-34 110-34t110 34l20 49q26 13 25 48l-4 22q-58 12-151 12t-151-12Z" fill="url(#rafiq-body)" stroke="#b88968" stroke-width="2.4"/><path d="M136 105l17-40q16-22 87-22t87 22l17 40q-48 12-104 12t-104-12Z" fill="#09151f" stroke="#7693a2" stroke-width="2"/><path d="M118 111Q240 132 362 111M89 169q151 18 302 0" fill="none" stroke="#b98564" stroke-width="2" opacity=".62"/><circle cx="124" cy="149" r="17" fill="#ffc18d" stroke="#a55a2c" stroke-width="4"/><circle cx="356" cy="149" r="17" fill="#ffc18d" stroke="#a55a2c" stroke-width="4"/><rect x="185" y="135" width="110" height="43" rx="20" fill="#0c1218" stroke="#62717c"/>'+group(197,86,'left',eye)+group(283,86,'right',eye)+'<path class="rafiq-mouth" d="M213 148Q240 166 267 148"/>');
 }
 function road(){
  const stripes=Array.from({length:5},(_,i)=>'<path class="rafiq-lane-dash" style="--phase:'+(-i*.72)+'s" d="M236 180 244 180 246 202 234 202Z"/>').join('');
  return svg('<defs><linearGradient id="rafiq-road-fill" x2="0" y2="1"><stop stop-color="#091014"/><stop offset="1" stop-color="#11171c"/></linearGradient><radialGradient id="rafiq-dusk"><stop stop-color="#ff9b59" stop-opacity=".40"/><stop offset="1" stop-color="#ff9b59" stop-opacity="0"/></radialGradient></defs><ellipse cx="240" cy="81" rx="102" ry="40" fill="url(#rafiq-dusk)"/><path d="M0 93Q46 74 83 90T150 89Q184 79 219 88M262 89Q314 65 361 86T480 90" fill="none" stroke="#267078" opacity=".52"/><path d="M219 91a21 21 0 1 1 42 0Z" fill="#e89763"/><path d="M237 91h6L449 220H31Z" fill="url(#rafiq-road-fill)"/><path d="M237 92 32 220M243 92l205 128" stroke="#c77b4c" stroke-width="1.7" stroke-linecap="round"/><path class="rafiq-lane-static" d="M240 105v5m0 9v8m0 12v12m0 17v21m0 18v13" stroke="#d88f62" stroke-width="2" opacity=".72"/><g class="rafiq-lane-motion">'+stripes+'</g>');
 }
 function origami(){
  const car=[[103,122],[112,106],[168,95],[201,69],[272,65],[316,89],[369,104],[380,124],[371,143],[311,151],[172,151],[108,142]];
  const sheet=[[104,118],[141,96],[185,73],[230,54],[259,63],[299,77],[343,91],[374,110],[333,132],[285,151],[233,174],[156,145]];
  const plane=[[99,106],[155,93],[212,78],[273,62],[337,46],[394,32],[341,72],[286,114],[229,160],[204,137],[168,153],[166,124]];
  const mesh=(edge,pivot)=>{
   const ring=edge.map(([x,y],i)=>[Math.round(x+(pivot[0]-x)*(i%2?.43:.61)),Math.round(y+(pivot[1]-y)*(i%2?.43:.61))]);
   return edge.flatMap((a,i)=>{const j=(i+1)%edge.length;return [[a,edge[j],ring[i]],[edge[j],ring[j],ring[i]],[ring[i],ring[j],pivot]]});
  };
  const [a,b,c]=[mesh(car,[225,122]),mesh(sheet,[241,116]),mesh(plane,[207,115])];
  const d=points=>'M'+points.map(x=>x.join(' ')).join('L')+'Z';
  const colors=['#62301c','#eba270','#ab603a','#c47b52','#76391f','#ffb889','#864826','#d99567','#a8542b','#6a3625','#bb6f48','#d58352'];
  const facets=a.map((v,i)=>`<path class="rafiq-fold-facet" d="${d(v)}" fill="${colors[(i*5+Math.floor(i/3)*2)%colors.length]}" style="--fold-car:path('${d(v)}');--fold-sheet:path('${d(b[i])}');--fold-plane:path('${d(c[i])}')"/>`).join('');
  return svg('<ellipse cx="241" cy="168" rx="143" ry="13" fill="#d28c58" opacity=".07"/><g class="rafiq-fold-object"><g class="rafiq-fold-wheels"><path d="M127 139l9-12 15-4 14 7 6 14-6 13-17 5-15-6zm181 0l9-12 15-4 14 7 6 14-6 13-17 5-15-6z" fill="#482a21" stroke="#9c5c3b" stroke-width="2"/><path d="M139 140l9-5 9 5-2 10-10 3zm181 0l9-5 9 5-2 10-10 3z" fill="#c2784e"/></g><g stroke="#ffcaab" stroke-opacity=".29" stroke-width=".65" stroke-linejoin="round">'+facets+'</g><g class="rafiq-fold-wheels" opacity=".87"><path d="M170 95l33-21 35-6-17 23zm58-4 17-22 26 0 39 21-37 9z" fill="#392922" stroke="#eead84" stroke-width=".8"/><path d="M108 109l32-3-10 7-21 3zm237-9 22 5 7 8-19-2z" fill="#ffe0bd"/><path d="M171 124l125-15-29 15-91 13z" fill="#52291e" opacity=".60"/></g></g>');
 }
 function stars(){
  const car=[[88,130],[94,112],[112,102],[150,96],[181,70],[217,61],[268,62],[304,73],[335,94],[373,100],[393,113],[395,133],[379,140],[346,140],[298,140],[180,140],[130,140],[101,138],[144,113],[162,117],[174,134],[170,151],[153,159],[136,155],[124,140],[126,124],[313,113],[331,118],[343,134],[339,151],[322,159],[305,154],[293,140],[296,124],[201,86],[233,82],[274,84],[296,98],[241,101],[193,101]];
  const wheel=[];
  for(let i=0;i<24;i++){const a=(i-6)*Math.PI/12;wheel.push([240+67*Math.cos(a),110+67*Math.sin(a)])}
  for(let i=0;i<8;i++){const a=(i-2)*Math.PI/4;wheel.push([240+18*Math.cos(a),110+18*Math.sin(a)])}
  wheel.push([191,114],[205,111],[216,109],[264,109],[277,111],[289,114],[237,143],[238,158]);
  const pointsToPath=(ps,seq)=>'M'+seq.map(i=>ps[i].map(n=>n.toFixed(1)).join(' ')).join('L');
  const ring=(ps,first,count)=>pointsToPath(ps,Array.from({length:count},(_,i)=>first+i))+'Z';
  const carLinks=pointsToPath(car,[16,17,0,1,2,3,4,5,6,7,8,9,10,11,12,13])+pointsToPath(car,[14,15])+ring(car,18,8)+ring(car,26,8)+pointsToPath(car,[3,39,34,35,36,37,38,39])+'M233 82l8 19M96 112l17 -3m260 -5l12 4';
  const wheelLinks=ring(wheel,0,24)+ring(wheel,24,8)+'M173 110l43 -1m48 0 43 1m-67 18v49';
  let seed=9821;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const far=Array.from({length:53},(_,i)=>{const x=20+(i%11)*44+(rnd()-.5)*26,y=18+Math.floor(i/11)*44+(rnd()-.5)*31;return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(.35+rnd()*1.05).toFixed(2)+'" opacity="'+(.14+rnd()*.43).toFixed(2)+'"/>';}).join('');
  const dots=car.map(([x,y],i)=>{const angle=i*2.39996,r=.38+.61*Math.sqrt((i+.8)/car.length),sx=240+208*r*Math.cos(angle),sy=110+93*r*Math.sin(angle),[wx,wy]=wheel[i];const move=(px,py)=>px.toFixed(1)+'px '+py.toFixed(1)+'px';return '<g transform="translate('+x+' '+y+')"><circle class="rafiq-star-dot" r="'+(i%7===0?2.65:i%3===0?1.95:1.55)+'" opacity="'+(i%3===0?.98:.84)+'" style="--star-c:0px 0px;--star-w:'+move(wx-x,wy-y)+';--star-s:'+move(sx-x,sy-y)+';--star-d:'+move(sx-x+(rnd()-.5)*36,sy-y+(rnd()-.5)*24)+'"/></g>';}).join('');
  return '<svg viewBox="0 0 480 220" class="rafiq-stars-scene" aria-hidden="true" focusable="false"><defs><radialGradient id="rafiq-stars-halo"><stop stop-color="#75e2e6" stop-opacity=".16"/><stop offset="1" stop-color="#18333c" stop-opacity="0"/></radialGradient></defs><ellipse cx="240" cy="110" rx="225" ry="105" fill="url(#rafiq-stars-halo)"/><g class="rafiq-stars-far">'+far+'</g><path class="rafiq-stars-links rafiq-stars-car" d="'+carLinks+'"/><path class="rafiq-stars-links rafiq-stars-wheel" d="'+wheelLinks+'"/><g class="rafiq-stars-dots">'+dots+'</g></svg>';
 }
 const renderers={ 'rafiq-lamps':lamps,'rafiq-pixel':pixel,'rafiq-car':car,'rafiq-road':road,'rafiq-origami':origami,'rafiq-stars':stars };
 const render=id=>isStyle(id)?renderers[id]():'';
 const api={styles,isStyle,isArt,isFace,pick,movingRoadAllowed,render};
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root.document)root.TablohStandbyCompanion=Object.freeze(api);
})(globalThis);
