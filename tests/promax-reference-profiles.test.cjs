const test=require('node:test'),a=require('node:assert/strict'),c=require('../diagnostics/reference-profiles.js');
const row=(id=1,patch={})=>({sourceId:id,brand:'Fiat',name:'Ypsilon 1.3\nMultiJet',definitionCount:18,hasInit:true,status:'review-required',...patch});
test('inert immutable reference rows; whitespace normalized',()=>{const x=c.parse(JSON.stringify([row()]));a.equal(x[0].name,'Ypsilon 1.3 MultiJet');a.ok(Object.isFrozen(x)&&Object.isFrozen(x[0]));a.equal(c.search(x,'fiat multijet').total,1);a.equal(c.search(x,'not present').total,0)});
test('reject any executable or unsupported fields and duplicate identities',()=>{for(const rows of [[row(1,{command:'010C'})],[row(1,{status:'approved'})],[row(1,{name:'A\u202eB'})],[row(),row()],[row(1,{definitionCount:-1})],[row(1,{hasInit:'true'})],[],[row(0)]])a.throws(()=>c.parse(JSON.stringify(rows)));a.throws(()=>c.parse('x'.repeat(c.MAX_BYTES+1)))});
test('bounded page and Arabic query normalization',()=>{const rows=c.parse(JSON.stringify(Array.from({length:50},(_,i)=>row(i+1,{brand:'ألفا',name:'موديل '+i}))));const result=c.search(rows,'الفا موديل',1);a.equal(result.total,50);a.equal(result.rows.length,24);a.equal(c.search(rows,'',100).rows.length,2);a.throws(()=>c.search(rows,'',-1))});

test('whole model labels rank above substrings without accepting adapter fitment',()=>{
 const list=c.parse(JSON.stringify([
  row(1,{brand:'BMW',name:'X10'}),
  row(2,{brand:'BMW',name:'X1 (diesel)'}),
  row(3,{brand:'BMW',name:'X1'}),
  row(4,{brand:'BMW',name:'EX1'})
 ]));
 const results=c.search(list,'BMW X1').rows;
 a.deepEqual(results.map(x=>x.sourceId),[3,2,1,4]);
 a.ok(results.every(x=>x.status==='review-required'));
 a.deepEqual(c.search(list).rows.map(x=>x.sourceId),[1,2,3,4]);
});
