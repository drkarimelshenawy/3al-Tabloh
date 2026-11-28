import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mountInspector} from '../assets/appcore-catalog.mjs';
function fixture(read){
 const doc={createElement(tag){return {tag,children:[],style:{},disabled:false,value:'',textContent:'',setAttribute(){},append(...nodes){this.children.push(...nodes)}}}};
 const parent=doc.createElement('div');parent.ownerDocument=doc;
 const section=mountInspector(parent,{read,doc});
 return section.children;
}
test('catalog preview reads only on explicit action and renders literal text',async()=>{
 let calls=0;const [,kind,key,button,out]=fixture(async(k,id)=>{calls++;assert.equal(k,'content');assert.equal(id,'pilot-test');return {title:'<script>',body:'<img src=x>',revision:2}});
 assert.equal(calls,0);kind.value='content';key.value='pilot-test';await button.onclick();assert.equal(calls,1);assert.match(out.textContent,/<img src=x>/);assert.equal(button.disabled,false);
});
test('catalog preview handles revoked and failed records without stale content',async()=>{
 let response=null;const [,kind,key,button,out]=fixture(async()=>{if(response instanceof Error)throw response;return response});
 kind.value='database';key.value='pilot-test';response={title:'test',body:'{"type":"vehicle"}',revision:1};await button.onclick();assert.match(out.textContent,/vehicle/);
 response=null;await button.onclick();assert.equal(out.textContent,'No active published record');
 response=new Error('offline');await button.onclick();assert.match(out.textContent,/local data unchanged/);
 key.value='../wrong';await button.onclick();assert.equal(out.textContent,'Invalid record ID');
});
