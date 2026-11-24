/* Explicit encrypted-file exchange. No IndexedDB access and no network calls. */
(function(){'use strict';
 const core=globalThis.TablohCore,transfer=globalThis.AlTablohEncryptedTransfer,model=globalThis.TablohTransferPreview;
 const $=id=>document.getElementById(id);
 const ar=()=>document.documentElement.lang!=='en';
 const t=(a,b)=>ar()?a:b;
 const maxFile=17*1024*1024;
 const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 function status(id,message,isError=false){const target=$(id);target.textContent=message;target.classList.toggle('error',isError)}
 async function download(text,filename){
  if(window.TablohNativeApp===true){
   if(!window.TablohPlatform?.shareBackup)throw Error('native-file-share-unavailable');
   await window.TablohPlatform.shareBackup(text,filename);
   return false; // Showing the Android chooser doesn't prove the file was saved.
  }
  const blob=new Blob([text],{type:'application/json;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),45000);
  return true;
 }
 async function textFile(input){const file=input.files?.[0];if(!file)throw Error('missing-file');if(file.size>maxFile)throw Error('file-too-large');if(file.size===0)throw Error('empty-file');return file.text()}
 function summary(id,report){const root=$(id);root.replaceChildren();const heading=document.createElement('strong');heading.textContent=t('النسخة سليمة البنية ويمكن معاينتها','Backup structure validated');const note=document.createElement('p');note.textContent=t('فحص سلامة البنية لا يؤكد صحة كل بيانات السيارة أو صلاحية الاستعادة على هاتفك.','Structure validation does not guarantee every vehicle record or a successful restore on your phone.');const stats=document.createElement('div');stats.className='stats';for(const key of Object.keys(report.labels)){const cell=document.createElement('div'),count=document.createElement('b'),name=document.createElement('span');count.textContent=report.counts[key].toLocaleString('en-US');name.textContent=report.labels[key][ar()?0:1];cell.append(count,name);stats.append(cell)}root.append(heading,note,stats);root.hidden=false}
 function failure(err){if(err?.message==='missing-file')return t('اختار ملفًا أولًا.','Choose a file first.');if(err?.message==='file-too-large')return t('حجم الملف كبير على نسخة النقل التجريبية.','File exceeds the transfer preview limit.');if(err?.message==='empty-file')return t('الملف فارغ.','File is empty.');if(err?.message==='password-mismatch')return t('تأكيد كلمة المرور غير مطابق.','Passphrase confirmation does not match.');if(err?.message==='WebCrypto unavailable')return t('المتصفح لا يدعم التشفير هنا. استخدم HTTPS أو localhost ومتصفحًا متوافقًا.','WebCrypto is unavailable. Use HTTPS or localhost in a compatible browser.');return t('الملف غير صالح أو كلمة المرور خاطئة أو غير مدعومة. لم يتم تغيير أي بيانات.','Invalid file, incorrect passphrase, or unsupported format. No data was modified.')}
 async function encrypt(event){event.preventDefault();const button=$('encrypt');if(button.disabled)return;status('outStatus','');$('outSummary').hidden=true;button.disabled=true;try{
  const pass=$('outPassword').value;if(pass!==$('outConfirm').value)throw Error('password-mismatch');
  const raw=JSON.parse(await textFile($('source'))),report=model.inspect(raw,core);
  const output=await transfer.encrypt(raw,pass);
  summary('outSummary',report);
  const downloaded=await download(output,'3al-tabloh-transfer-'+day()+'.json');
  status('outStatus',downloaded
   ?t('تم تجهيز الملف المشفّر. احتفظ بكلمة المرور بعيدًا عن الملف.','Encrypted file prepared. Keep the passphrase separate.')
   :t('اختر حفظ في الملفات من نافذة المشاركة وتأكد من وجود الملف؛ لا تحذف بياناتك قبل التأكد.','Choose Save to Files in the share chooser and verify the file exists before deleting any data.'));
 }catch(err){status('outStatus',failure(err),true)}finally{button.disabled=false;$('outPassword').value='';$('outConfirm').value=''} }
 function clearIncoming(){$('restoreActions').hidden=true;$('inSummary').hidden=true;status('inStatus','')}
 async function decrypt(event){event.preventDefault();const button=$('decrypt');if(button.disabled)return;clearIncoming();button.disabled=true;try{
  const pass=$('inPassword').value,raw=await textFile($('encrypted'));
  const payload=await transfer.decrypt(raw,pass),report=model.inspect(payload,core);
  summary('inSummary',report);$('restoreActions').hidden=false;
  status('inStatus',t('تم فك التشفير بنجاح. استورد نفس الملف المشفّر من إعدادات التطبيق ← النسخ الاحتياطي ← استيراد.','Decrypted successfully. Import this encrypted file using App Settings → Backup → Import.'));
 }catch(err){status('inStatus',failure(err),true)}finally{button.disabled=false;$('inPassword').value=''} }
 function language(en){if(typeof en!=='boolean'){en=document.documentElement.lang==='ar';try{localStorage.setItem('3at-lang',en?'en':'ar')}catch{}}document.documentElement.lang=en?'en':'ar';document.documentElement.dir=en?'ltr':'rtl';document.querySelectorAll('[data-ar][data-en]').forEach(n=>{n.textContent=n.getAttribute(en?'data-en':'data-ar')});$('lang').textContent=en?'AR':'EN';}
 if(!core||!transfer||!model){status('outStatus','Transfer components are unavailable.',true);return}
 $('lang').addEventListener('click',language);try{language(localStorage.getItem('3at-lang')==='en')}catch{language(false)}
 $('encryptForm').addEventListener('submit',encrypt);$('decryptForm').addEventListener('submit',decrypt);
 $('encrypted').addEventListener('change',clearIncoming);
})();