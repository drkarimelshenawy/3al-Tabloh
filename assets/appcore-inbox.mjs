/** Local history of public bulletins; never uploads personal records. */
const prefix='appcore:inbox:v2:',oldPrefix='appcore:inbox:v1:';
const revision=v=>Number.isSafeInteger(v)&&v>0;
const valid=v=>revision(v?.revision)&&typeof v.title==='string'&&v.title.trim().length>0&&v.title.length<=100&&typeof v.body==='string'&&v.body.trim().length>0&&v.body.length<=1000;
const clean=v=>Array.isArray(v)?v.filter(r=>valid(r)&&typeof r.read==='boolean'&&Number.isSafeInteger(r.receivedAt)).map(r=>({revision:r.revision,title:r.title,body:r.body,read:r.read,archived:r.archived===true,receivedAt:r.receivedAt})).sort((a,b)=>b.revision-a.revision).filter((r,i,a)=>i===0||r.revision!==a[i-1].revision).slice(0,50):[];
const key=scope=>{if(!['pilot','production'].includes(scope))throw Error('Invalid scope');return prefix+scope};
const memory=new Map(),fallback={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
function defaultStorage(){try{return globalThis.localStorage||fallback}catch{return fallback}}
export function createInbox(storage=defaultStorage(),now=()=>Date.now()){
 function load(scope){const k=key(scope);try{const raw=storage.getItem(k);if(raw!==null){const v=JSON.parse(raw),rows=clean(v.rows);return {high:Math.max(revision(v.high)?v.high:0,...rows.map(r=>r.revision),0),rows}}const rows=clean(JSON.parse(storage.getItem(oldPrefix+scope)||'[]'));return {high:Math.max(0,...rows.map(r=>r.revision)),rows}}catch{return {high:0,rows:[]}}}
 function save(scope,s){try{storage.setItem(key(scope),JSON.stringify({high:s.high,rows:s.rows.slice(0,50)}));return true}catch{return false}}
 return Object.freeze({
 list:(scope,{archived=false}={})=>load(scope).rows.filter(r=>r.archived===archived),
 unread:scope=>load(scope).rows.filter(r=>!r.archived&&!r.read).length,
 hasReceived:(scope,rev)=>revision(rev)&&rev<=load(scope).high,
 receive(scope,b){if(!valid(b))return false;const s=load(scope);if(b.revision<=s.high)return false;s.high=b.revision;s.rows.unshift({revision:b.revision,title:b.title,body:b.body,read:false,archived:false,receivedAt:now()});return save(scope,s)},
 markRead(scope,rev){const s=load(scope),r=s.rows.find(r=>r.revision===rev);if(!r)return false;r.read=true;return save(scope,s)},
 archive(scope,rev,archived=true){const s=load(scope),r=s.rows.find(r=>r.revision===rev);if(!r)return false;r.archived=archived===true;if(r.archived)r.read=true;return save(scope,s)},
 persisted:()=>storage!==fallback
 });
}
export function mountInbox(parent,{getScope,ar=true,doc=parent.ownerDocument,storage=defaultStorage()}={}){
 const inbox=createInbox(storage),section=doc.createElement('section'),header=doc.createElement('h3'),note=doc.createElement('p'),toggle=doc.createElement('button'),list=doc.createElement('div'),status=doc.createElement('p');
 section.className='panel appcore-inbox';toggle.type='button';toggle.className='secondary';status.setAttribute('role','status');note.className='muted';let archived=false,previousScope;
 const t=(a,b)=>ar?a:b;
 function render(){if(!section.isConnected)return;const scope=getScope();if(scope!==previousScope){archived=false;previousScope=scope;status.textContent=''}header.textContent=t('رسائل AppCore','AppCore messages')+' ('+inbox.unread(scope)+')';note.textContent=(scope==='pilot'?t('بيئة اختبار منفصلة. ','Isolated pilot. '):'')+t('آخر 50 إعلانًا محفوظًا على الجهاز.','Last 50 bulletins stored on this device.')+(inbox.persisted()?'':t(' التخزين الدائم غير متاح.',' Persistent storage unavailable.'));toggle.textContent=archived?t('صندوق الوارد','Inbox'):t('الأرشيف','Archive');list.replaceChildren();
 const rows=inbox.list(scope,{archived});if(!rows.length){const p=doc.createElement('p');p.className='muted';p.textContent=t('لا توجد رسائل.','No messages.');list.append(p)}
 for(const row of rows){const item=doc.createElement('article'),title=doc.createElement('strong'),body=doc.createElement('p'),date=doc.createElement('small'),actions=doc.createElement('div');item.className='appcore-message';title.textContent=row.title;body.textContent=row.body;date.textContent=new Date(row.receivedAt).toLocaleString(ar?'ar-EG':'en');actions.className='row-actions';const button=(label,fn,disabled=false)=>{const b=doc.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.disabled=disabled;b.onclick=()=>{if(getScope()!==scope){render();return}status.textContent=fn()?'':t('تعذر حفظ التغيير.','Could not save the change.');render()};return b};if(!archived)actions.append(button(t('مقروء','Mark read'),()=>inbox.markRead(scope,row.revision),row.read));actions.append(button(archived?t('إرجاع للوارد','Restore to inbox'):t('أرشفة','Archive'),()=>inbox.archive(scope,row.revision,!archived)));item.append(title,date,body,actions);list.append(item)}
 }
 toggle.onclick=()=>{archived=!archived;render()};section.append(header,note,toggle,status,list);parent.append(section);render();
 const events=['appcore-inbox-change','appcore-pilot-change','storage'];const update=()=>{if(section.isConnected)render();else for(const e of events)globalThis.removeEventListener?.(e,update)};for(const e of events)globalThis.addEventListener?.(e,update);
 return {section,render};
}
