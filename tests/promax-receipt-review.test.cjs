'use strict';const test=require('node:test'),assert=require('node:assert/strict');const A=require('../assets/receipt-review.js');
test('receipt text extracts explicitly labelled Arabic/English values and rejects conflicting or invalid fields',()=>{
 assert.deepEqual(A.extract("الإجمالي: ١٬٢٥٠٫٥٠ جنيه\nالتاريخ: ١٥/١٢/٢٠٢٦\nضريبة: 100").fields,{amount:1250.5,date:"2026-12-15"});
 assert.deepEqual(A.extract("Subtotal: 50\nTax: 7\nTotal: 57 EGP\nUnit price: 19\nQuantity: 3 L").fields,{amount:57,price:19,quantity:3});
 assert.deepEqual(A.extract("Total: 30\nTotal: 40"),{fields:{},ambiguous:["amount"]});
 assert.deepEqual(A.extract("Total: 1,25\nDate: 31/02/2026").fields,{});
 assert.deepEqual(A.extract("Total: 999999999\nDate: 2026-12-16").fields,{date:"2026-12-16"});
 assert.deepEqual(A.extract("a".repeat(12001)),{fields:{},ambiguous:[]});
});