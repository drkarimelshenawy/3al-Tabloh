'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {assistantCommand,localVoiceAvailable}=require('../intelligence/cockpit-health.js');
test('assistant accepts only explicit bilingual local commands',()=>{
 for(const [phrase,id] of [[' فَحْص البطارية ','battery'],['CHECK GPS','gps'],['حالة المحول','obd'],['فحص الشبكة','internet'],['مساحة الجهاز','storage'],['فحص الصلاحيات','permissions'],['الحالة الحرارية','thermal'],['فحص النظام','checks'],['معاينة التقرير','report']])assert.equal(assistantCommand(phrase),id);
 for(const invalid of [null,'','constructor','__proto__','check battery and erase files','افتح موقع','a'.repeat(121)])assert.equal(assistantCommand(invalid),null);
});
test('voice requires explicitly supported on-device recognition, no generic cloud fallback',()=>{
 class Remote{};Remote.available=()=>Promise.resolve('available');
 assert.equal(localVoiceAvailable({SpeechRecognition:Remote}),null);
 class Local{};Local.prototype.processLocally=false;
 assert.equal(localVoiceAvailable({SpeechRecognition:Local}),null);
 Local.available=()=>Promise.resolve('available');
 assert.equal(localVoiceAvailable({SpeechRecognition:Local}),Local);
 assert.equal(localVoiceAvailable({}),null);
 const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../intelligence/cockpit-health.js'),'utf8');
 assert.ok(source.includes("api.available({langs:[lang],processLocally:true})!=='available'"));
 assert.ok(source.includes('if(r.processLocally!==true)'));
 assert.ok(source.includes('if(recognizer!==r||!valid())return'));
 assert.ok(source.includes('old.abort()'));
});
