/* Local-only OCR UI candidate. Never saves or uploads a receipt. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TablohReceiptImageUI=api})(globalThis,function(){
'use strict';
function createController({recognize,safe,revision,readText,writeText,onState}){
 let generation=0,busy=false;
 const invalidate=()=>{generation++};
 async function run(file){
  if(busy||!safe()||!file)return false;
  const stamp=++generation,before=revision(),old=readText();busy=true;onState('reading');
  try{
   const text=await recognize(file);
   if(stamp!==generation||!safe()||revision()!==before||readText()!==old){onState('discarded');return false;}
   if(typeof text!=='string'||!text.trim()||text.length>12000){onState('empty');return false;}
   writeText(text.trim());onState('ready');return true;
  }catch{onState('error');return false;}
  finally{busy=false;onState('idle');}
 }
 return Object.freeze({run,invalidate,busy:()=>busy});
}
function mount({form,panel,input,language='ar',win=form?.ownerDocument?.defaultView}){
 const doc=form?.ownerDocument;
 if(!doc||!win||!panel||!input||panel.dataset.imageOcrMounted)return false;
 if(typeof win.Tesseract?.createWorker!=='function'||typeof win.TablohReceiptImageOcr?.create!=='function'||typeof win.createImageBitmap!=='function')return false;
 let engine;try{engine=win.TablohReceiptImageOcr.create({createWorker:(...a)=>win.Tesseract.createWorker(...a),decode:f=>win.createImageBitmap(f),baseURL:new URL('assets/vendor/receipt-ocr/',doc.baseURI).href});}catch{return false;}
 panel.dataset.imageOcrMounted='1';const en=language==='en',t=(ar,eng)=>en?eng:ar;
 const picker=doc.createElement('input'),button=doc.createElement('button'),status=doc.createElement('p');
 picker.type='file';picker.accept='image/jpeg,image/png,image/webp';picker.hidden=true;
 button.type='button';button.textContent=t('اختر أو صوّر فاتورة','Choose or photograph a receipt');status.setAttribute('role','status');
 panel.append(button,picker,status);
 let rev=0;
 const runtimeSafe=()=>form.isConnected&&!form.dataset.saving&&panel.open&&!doc.hidden&&doc.body?.dataset.drivingSafety!=='active'&&!doc.documentElement.dataset.managedCockpitBlocked&&!['drive','autohome'].includes(doc.body?.dataset.runtime);
 const messages={reading:t('جارٍ قراءة الصورة محليًا…','Reading image locally…'),discarded:t('تم تجاهل القراءة لتغيّر حالة النموذج.','Reading discarded because the form changed.'),empty:t('لم يظهر نص صالح. حاول بصورة أوضح.','No readable text. Try a clearer image.'),ready:t('راجع النص ثم استخرج الحقول. لن يتم الحفظ تلقائيًا.','Review the text, then extract fields. Nothing is saved automatically.'),error:t('تعذرت قراءة الصورة. يمكنك إدخال النص يدويًا.','Image recognition failed. You can enter text manually.')};
 const controller=createController({recognize:f=>engine.recognize(f),safe:runtimeSafe,revision:()=>rev,readText:()=>input.value,writeText:text=>{input.value=text;input.dispatchEvent(new win.Event('input',{bubbles:true}));},onState:state=>{if(state==='idle'){button.disabled=false;return;}if(state==='reading')button.disabled=true;status.textContent=messages[state]||'';}});
 input.addEventListener('input',()=>{rev++});
 button.addEventListener('click',()=>{if(runtimeSafe()&&!controller.busy())picker.click()});
 picker.addEventListener('change',async()=>{
  const file=picker.files?.[0];picker.value='';if(!file||!runtimeSafe()||controller.busy())return;
  const abort=new AbortController();const opts={signal:abort.signal};
  const invalidate=()=>controller.invalidate();
  win.addEventListener('pagehide',invalidate,opts);win.addEventListener('tabloh-before-vehicle-change',invalidate,opts);win.addEventListener('tabloh-active-vehicle',invalidate,opts);
  win.addEventListener('tabloh-speed',ev=>{if(Number.isFinite(ev.detail?.kmh)&&ev.detail.kmh>2)invalidate()},opts);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)invalidate()},opts);
  panel.addEventListener('toggle',()=>{if(!panel.open)invalidate()},opts);
  let observer; if(typeof win.MutationObserver==='function'){observer=new win.MutationObserver(()=>{if(!runtimeSafe())invalidate()});observer.observe(doc.body,{attributes:true,attributeFilter:['data-runtime','data-driving-safety']});observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-managed-cockpit-blocked']});}
  try{await controller.run(file)}finally{observer?.disconnect();abort.abort();}
 });
 return true;
}
return Object.freeze({createController,mount});
});
