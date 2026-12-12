/* Source fallback (spec 33): when the source that was playing disappears the app
   says so and offers what else is available. It never switches by itself. */
(function(root){'use strict';
 const L=(value,en)=>value[en?'en':'ar'];
 const clean=(value,limit=60)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit):'';
 function evaluate({active=null,available=[]}={},lang='ar'){
  const en=lang==='en';
  const sources=(Array.isArray(available)?available:[]).map(entry=>({id:clean(entry?.id,40),label:clean(entry?.label,60),playing:entry?.playing===true}))
   .filter(entry=>entry.id);
  const current=active?clean(active.id,40):null;
  if(!current)return {state:'idle',message:L({ar:'مفيش مصدر شغال.',en:'No source is playing.'},en),offer:null,candidates:sources};
  const still=sources.find(entry=>entry.id===current);
  if(still)return {state:'ok',message:L({ar:'المصدر الحالي موجود.',en:'The current source is still there.'},en),offer:null,candidates:[]};
  const next=sources.find(entry=>entry.playing)||sources[0]||null;
  return {state:'lost',
   message:L({ar:'المصدر اللي كان شغال اختفى. مش هنبدّل من غير ما تختار.',en:'The source that was playing has gone. Nothing is switched without your choice.'},en),
   offer:next,current,candidates:sources};
 }
 const api={evaluate};
 root.TablohMediaFallback=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root.document)return;
 const doc=root.document;
 const state={active:null,available:[]};
 const say=(ar,text)=>doc.documentElement.lang==='en'?text:ar;
 function node(tag,cls,text){const element=doc.createElement(tag);if(cls)element.className=cls;if(text!==undefined)element.textContent=text;return element}
 function render(){
  const host=doc.getElementById('media-fallback');
  if(!host)return;
  const view=evaluate({active:state.active,available:state.available},doc.documentElement.lang==='en'?'en':'ar');
  host.replaceChildren();
  const line=node('p','obd-settings-note',view.message);
  line.id='media-fallback-state';line.setAttribute('role','status');
  host.append(line);
  if(view.state==='lost'&&view.offer){
   const accept=node('button','obd-button obd-quiet',say('استخدم ','Use ')+(view.offer.label||view.offer.id));
   accept.type='button';accept.id='media-fallback-accept';
   accept.addEventListener('click',()=>{
    root.dispatchEvent(new CustomEvent('tabloh-media-fallback-request',{detail:{id:view.offer.id}}));
    line.textContent=say('اتبعت طلب تبديل المصدر.','A source switch request was sent.');
   });
   host.append(accept);
  }
 }
 doc.addEventListener('DOMContentLoaded',()=>{render()});
 root.addEventListener('tabloh-media-session',event=>{const detail=event.detail||{};state.active=detail.id?{id:detail.id}:null;render()});
 root.addEventListener('tabloh-media-sources',event=>{const detail=event.detail||{};state.available=Array.isArray(detail.available)?detail.available:[];render()});
})(typeof globalThis!=='undefined'?globalThis:this);
