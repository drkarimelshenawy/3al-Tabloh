const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../cockpit/masar-widget-faces.js');
function sample(){
 const children=[];
 const host={dataset:{},append:x=>children.push(x),ownerDocument:{createElement:()=>({
  setAttribute(){},style:{setProperty(k,v){this[k]=v}},remove(){children.splice(children.indexOf(this),1)}
 })}};
 return {children,host};
}
test('Masar skin augments and removes the existing speed tile without duplicating scale',()=>{
 const {children,host}=sample();
 m.updateSpeed(host,64,'gps');
 m.speed(host,true);m.speed(host,true);
 assert.equal(children.length,1);
 assert.equal(host.dataset.masarSpeed,'true');
 assert.equal(host.dataset.masarSource,'gps');
 assert.equal(children[0].style['--masar-speed-fill'],'40%');
 m.speed(host,false);
 assert.equal(children.length,0);
 assert.deepEqual(host.dataset,{});
 m.speed(host,true);
 assert.equal(children[0].style['--masar-speed-fill'],'40%');
});
test('missing, simulated and out-of-range speeds never display even a cosmetic live state',()=>{
 const {children,host}=sample();
 m.speed(host,true);m.updateSpeed(host,190,'obd');
 assert.equal(children[0].style['--masar-speed-fill'],'100%');
 for(const [value,source] of [[null,null],[68,'mock'],[361,'obd'],[-1,'gps'],[NaN,'gps'],['40','gps']]){
  m.updateSpeed(host,value,source);
  assert.equal(children[0].style['--masar-speed-fill'],'0%');
  assert.equal(host.dataset.masarSource,undefined);
 }
 m.updateSpeed(host,0,'gps');
 assert.equal(children[0].style['--masar-speed-fill'],'0%');
 assert.equal(host.dataset.masarSource,'gps');
});
