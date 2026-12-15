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

const fs=require('node:fs'),vm=require('node:vm');
const local=path=>fs.readFileSync(require('node:path').join(__dirname,'..',path),'utf8');
const bundled=()=>local('diagnostics/carmate-vehicle-reference.json');
test('bundled CarMate reference is searchable, advisory, scoped and precached',()=>{
 const rows=c.parse(bundled());
 a.equal(rows.length,1953);
 a.equal(new Set(rows.map(r=>r.brand)).size,119);
 a.equal(rows.reduce((n,r)=>n+r.definitionCount,0),345615);
 a.ok(rows.some(r=>r.sensorLabels.includes('coolant-temp')));
 a.ok(rows.every(r=>r.status==='review-required'&&Object.isFrozen(r.sensorLabels)));
 a.ok(c.search(rows,'Toyota').total>0);
 a.match(local('sw.js'),/reference-profiles\.js\?v=3','\.\/diagnostics\/carmate-vehicle-reference\.json'/);
 a.match(local('diagnostics/index.html'),/id="reference-profile-bundled"/);
 for(const sensorLabels of [['__proto__'],['engine-rpm','engine-rpm'],[{formula:'a'}],'engine-rpm'])
  a.throws(()=>c.parse(JSON.stringify([row(1,{sensorLabels})])));
});

test('diagnostics loads no index before click; stale loads cannot overwrite user selection',async()=>{
 const make=()=>({value:'',textContent:'',children:[],events:{},addEventListener(t,f){this.events[t]=f},append(...x){this.children.push(...x)},replaceChildren(){this.children=[]}});
 const parts=Object.fromEntries(['bundled','file','search','list','status','prev','next','clear'].map(k=>[k,make()]));
 const button=parts.bundled, history=[];
 vm.runInNewContext(local('diagnostics/reference-profiles.js'),{
  document:{getElementById:i=>parts[i.replace('reference-profile-','')],documentElement:{lang:'en'},createElement:make},
  fetch:(path,options)=>new Promise(resolve=>history.push({path,options,resolve}))
 });
 a.equal(history.length,0);a.equal(parts.search.disabled,true);
 const first=button.events.click();
 a.equal(history[0].path,'./carmate-vehicle-reference.json');
 a.equal(history[0].options.mode,'same-origin');
 parts.file.files=[{size:500,text:async()=>JSON.stringify([row()])}];
 await parts.file.events.change();history[0].resolve({ok:true,text:async()=>bundled()});await first;
 a.match(parts.status.textContent,/1/);a.doesNotMatch(parts.status.textContent,/CarMate/);
 const second=button.events.click();history[1].resolve({ok:true,text:async()=>bundled()});await second;
 a.match(parts.status.textContent,/CarMate.*1953/);a.equal(parts.list.children.length,24);
 parts.search.value='Toyota';parts.search.events.input();a.ok(parts.list.children.length>0);
 const third=button.events.click();history[2].resolve({ok:false});await third;
 a.match(parts.status.textContent,/previous index unchanged/);a.ok(parts.list.children.length>0);
 const fourth=button.events.click();parts.clear.events.click();
 history[3].resolve({ok:true,text:async()=>bundled()});await fourth;
 a.equal(parts.search.disabled,true);a.equal(parts.list.children.length,0);
});
