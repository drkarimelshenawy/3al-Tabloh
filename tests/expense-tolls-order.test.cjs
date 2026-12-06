'use strict';
const {strictEqual:assertEqual}=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const source=readFileSync(require('node:path').join(__dirname,'../src/app/09-reports-and-boot.part'),'utf8').split('\n').find(line=>line.startsWith('function expenseForm'));
test('road tolls are near the top with a localized label and a stable saved category',()=>{
const run=(ar,record)=>{
 let posted;
 const form={category:{options:[]}, otherName:{},date:{},recurring:{},elements:{amount:{}},querySelector:()=>({})};
 const hidden={addEventListener(){},classList:{toggle(){}}};
 const render=(_,html)=>{
  const select=html.match(/<select name="category">(.*?)<\/select>/)[1];
  form.category.options=[...select.matchAll(/<option(?: value="([^"]+)")?>([^<]+)<\/option>/g)].map(x=>({value:x[1]||x[2],label:x[2]}));
  form.category.value=form.category.options[0].value;
 };
 Function('T','localDay','bottomSheet','document','attachmentPicker','guardSubmit','saveExpense',source+'\nreturn expenseForm')(
  (a,b)=>ar?a:b,()=> '2026-12-06',render,{getElementById:id=>id==='expenseSheet'?form:hidden},()=>({}),(_,fn)=>fn(),(_,v,p,existing)=>{posted={value:form.category.value,existing};})({id:'v1'},record);
 return {form,submit:()=>{form.onsubmit({});return posted}};
};
const ar=run(true,null),en=run(false,null);
assertEqual(ar.form.category.options[2].label,'رسوم وطرق (كارتة)');
assertEqual(en.form.category.options[2].label,'Tolls & roads');
assertEqual(ar.form.category.options[0].value,'ترخيص');
ar.form.category.value=ar.form.category.options[2].value;
assertEqual(ar.submit().value,'رسوم وطرق');
for(const record of [{category:'رسوم وطرق',recordedAt:'2026-12-06'},{categoryType:'رسوم وطرق',category:'رسوم وطرق',recordedAt:'2026-12-06'}]){
 const edit=run(true,record);
 assertEqual(edit.form.category.value,'رسوم وطرق');
 assertEqual(edit.submit().existing,record);
}
});
