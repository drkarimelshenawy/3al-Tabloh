(function(){'use strict';
  const input=document.getElementById('q'),clear=document.getElementById('clear'),list=document.getElementById('results-list'),count=document.getElementById('count');
  let database=null,delay=null;
  const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
  function draw(){
    if(!database)return;
    const query=input.value.toUpperCase().trim().replace(/\s+/g,' ');
    list.replaceChildren();
    if(query.length<2){count.textContent=`${database.length.toLocaleString('en-US')} وصف مرجعي`;list.append(el('p','empty','اكتب حرفين على الأقل أو كود أعطال كامل لعرض النتائج.'));return;}
    const codes=[],others=[];let hits=0;
    for(const row of database){const matchCode=row[0].includes(query),matchText=row[1].toUpperCase().includes(query);if(!matchCode&&!matchText)continue;hits++;
      if(row[0]===query)codes.unshift(row);
      else if(matchCode)codes.push(row);
      else others.push(row);
    }
    const selected=[...codes,...others].slice(0,50);
    count.textContent=`${hits.toLocaleString('en-US')} نتيجة${hits>50?' · أول 50 فقط':''}`;
    if(!selected.length){list.append(el('p','empty','لا يوجد وصف في قاعدة البيانات المفتوحة لهذا البحث. عدم وجود الكود لا ينفي وجود عطل.'));return;}
    const fragment=document.createDocumentFragment();for(const [code,description] of selected){const item=el('article','result');item.append(el('code','',code),el('p','',description));fragment.append(item);}list.append(fragment);
  }
  input.addEventListener('input',()=>{if(delay)clearTimeout(delay);delay=setTimeout(draw,90)});
  clear.addEventListener('click',()=>{input.value='';draw();input.focus()});
  fetch('codes.json?v=0.9.9.6',{cache:'default'}).then(r=>{if(!r.ok)throw Error('missing-data');return r.json()}).then(data=>{
    if(!data||data.license!=='CC0-1.0'||!Array.isArray(data.codes)||data.codes.length!==9533)throw Error('invalid-data');
    for(const row of data.codes){if(!Array.isArray(row)||row.length!==2||!(/^[PBCU][0-3][0-9A-F]{3}$/.test(row[0]))||typeof row[1]!=='string'||!row[1].trim())throw Error('invalid-record');}
    database=data.codes;draw();
  }).catch(()=>{count.textContent='تعذر تحميل البيانات';list.replaceChildren(el('p','empty','لم يتم تحميل قاعدة الأكواد. تأكد من تشغيل الموقع عبر HTTP Server المحلي، وليس فتح ملف HTML مباشرة.'))});
})();