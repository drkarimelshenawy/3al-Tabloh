/* Local illustrations for the AutoHome standby; no sensors or media permissions. */
(function(root){'use strict';
 const styles=Object.freeze([['rafiq-lamps','رفيق الفوانيس','Headlight companion'],['rafiq-pixel','رفيق LED','LED companion'],['rafiq-car','العربية الصغيرة','Little car'],['rafiq-road','الطريق الليلي','Night drive']].map(Object.freeze));
 const ids=new Set(styles.map(([name])=>name));
 const isStyle=id=>ids.has(id);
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
 const renderers={ 'rafiq-lamps':lamps,'rafiq-pixel':pixel,'rafiq-car':car,'rafiq-road':road };
 const render=id=>isStyle(id)?renderers[id]():'';
 const api={styles,isStyle,pick,movingRoadAllowed,render};
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root.document)root.TablohStandbyCompanion=Object.freeze(api);
})(globalThis);
