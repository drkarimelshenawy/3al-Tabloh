'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {match}=require('../cockpit/drive-apps.js');
test('drawer searches normalized Arabic and English locally by tokens or package ID',()=>{
 assert.equal(match({label:'خَرَائِط الإسكندريّة',packageName:'com.alex.maps'},'الاسكندرية خرائط'),true);
 assert.equal(match({label:'أغاني على الطريق',packageName:'com.media.radio'},'اغاني علي'),true);
 assert.equal(match({label:'Café Radio',packageName:'com.example.fm'},'RADIO cafe'),true);
 assert.equal(match({label:'Radio',packageName:'com.example.fm'},'example.fm'),true);
 assert.equal(match({label:'Radio',packageName:'com.example.fm'},'radio maps'),false);
});
