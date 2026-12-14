const test=require('node:test'),a=require('node:assert/strict'),c=require('../assets/local-vehicle-catalog.js');
const raw=(makes={'BMW':['X1','X10'],'Mercedes-Benz':['C-Class'],'Peugeot':['2008']},aliases={Mercedes:'Mercedes-Benz',VW:'Volkswagen'})=>JSON.stringify({attribution:'launcher-vehicle-attribution.txt',aliases,makes});
test('exact model ranks before substring; aliases and Arabic digits search',()=>{
 const x=c.parse(raw());a.deepEqual(c.search(x,'BMW X1').rows.map(r=>r.model),['X1','X10']);a.equal(c.search(x,'Mercedes C-Class').total,1);a.equal(c.search(x,'٢٠٠٨').total,1);a.equal(c.search(x,'missing').total,0);
});
test('rejects extra fields, duplicate identities, executable records and invalid text',()=>{
 for(const data of [raw({BMW:['X1','X 1']}),raw({BMW:[{command:'010C'}]}),raw({BMW:['A\u202eB']}),raw({BMW:[]}),JSON.stringify({makes:{A:['B']},aliases:{},attribution:'x',commands:[]})])a.throws(()=>c.parse(data));
});
test('storage is independent and invalid replacement retains original',()=>{
 const mem=new Map(),db=c.store({getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
 a.equal(db.read(),null);db.save(raw());a.equal(db.read().rows.length,4);a.throws(()=>db.save('{}'));a.equal(db.read().rows.length,4);db.remove();a.equal(db.read(),null);
});
test('bounded paging and no type/year/market changes during selection',()=>{
 const rows=c.parse(raw({A:Array.from({length:85},(_,i)=>'M'+i)},{}));a.equal(c.search(rows,'',99).rows.length,5);
 const fields=Object.fromEntries(['make','model','year','market','kind'].map(k=>[k,{value:'before',dispatchEvent(){}}]));c.choose({querySelector:s=>fields[s.match(/name="([^"]+)"/)[1]]},{make:'BMW',model:'X1'});
 a.equal(fields.make.value,'BMW');a.equal(fields.model.value,'X1');for(const key of ['year','market','kind'])a.equal(fields[key].value,'before');
});
