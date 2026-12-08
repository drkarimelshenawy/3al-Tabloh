'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {location,urlFor,zonedNow,condition,reading,usability}=require('../assets/autohome-weather-card.js');
const weatherFile=require.resolve('../assets/autohome-weather-card.js');
const now=Date.parse('2026-12-07T18:00:00Z'), cairo=location({city:'cairo'});
const packet=()=>({timezone:'Africa/Cairo',current:{time:'2026-12-07T20:00',temperature_2m:24,weather_code:2,is_day:0},daily:{time:['2026-12-07'],temperature_2m_max:[26],temperature_2m_min:[17]}});
test('request uses selected or rounded GPS coordinates, model variables, provider timezone and no key',()=>{
 const region=location({mode:'gps',lat:30.22124,lon:31.053589});
 assert.deepEqual(region,{key:'gps:30.22,31.05',lat:30.22,lon:31.05});
 assert.equal(location({city:'constructor'}),null);
 assert.equal(location({mode:'gps',lat:121,lon:2}),null);
 const u=new URL(urlFor(region));
 assert.equal(u.origin,'https://api.open-meteo.com');assert.equal(u.searchParams.get('timezone'),'auto');
 assert.equal(u.searchParams.get('current'),'temperature_2m,weather_code,is_day');
 assert.equal(u.searchParams.get('daily'),'temperature_2m_max,temperature_2m_min');
 assert.equal(u.searchParams.has('apikey'),false);
});
test('different cities cannot inherit cached weather; stale and after-local-midnight weather are distinguished',()=>{
 const cached=reading(packet(),now,cairo);
 assert.equal(cached.max,26);assert.equal(cached.min,17);
 assert.equal(usability(cached,cairo,now),'fresh');
 assert.equal(usability(cached,cairo,now+35*60e3),'stale');
 assert.equal(usability(cached,location({city:'alexandria'}),now),'none');
 assert.equal(usability(cached,cairo,now+3*60*60e3),'expired');
 const night=packet();night.current.time='2026-12-07T23:45';
 const before=Date.parse('2026-12-07T21:49:00Z');
 assert.equal(usability(reading(night,before,cairo),cairo,Date.parse('2026-12-07T22:01:00Z')),'expired');
});
test('Cairo zone handles summer offset; malformed provider payload or invented code never displays',()=>{
 assert.equal(zonedNow(Date.parse('2026-08-07T22:00:00Z'),'Africa/Cairo'),'2026-08-08T01:00');
 assert.equal(condition(511,true),null);
 for(const change of [
  p=>p.current.temperature_2m=null,p=>p.current.weather_code=511,p=>p.daily.temperature_2m_min=[null],
  p=>p.daily.time=['2026-12-06'],p=>p.timezone='Mars/Valley',p=>p.current.time='2026-12-08T20:00'
 ]){const sample=packet();change(sample);assert.equal(reading(sample,now,cairo),null)}
});
function setup(){
 class Node{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.className='';this.textContent='';this.value='';this.open=false;this.classList={add:s=>this.className=s,remove:()=>{this.className=''}}}
  append(...nodes){this.children.push(...nodes);for(const child of nodes)child.parent=this}
  setAttribute(){}
  showModal(){this.open=true}
  close(){this.open=false}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
 }
 const find=(n,match)=>match(n)?n:n.children.map(c=>find(c,match)).find(Boolean);
 const events=new Set(),calls=[],storage=new Map(),timers=new Set();
 const doc={hidden:false,documentElement:{lang:'en'},body:new Node('body'),createElement:tag=>new Node(tag),createElementNS:(namespaceURI,tag)=>Object.assign(new Node(tag),{namespaceURI}),addEventListener:(x)=>events.add(x),removeEventListener:(x)=>events.delete(x)};
 const sandbox={document:doc,addEventListener:x=>events.add(x),removeEventListener:x=>events.delete(x),localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  URL,URLSearchParams,AbortController,
  navigator:{onLine:true,geolocation:{getCurrentPosition:(ok)=>{calls.push('gps');ok({coords:{latitude:30.22124,longitude:31.053589}})}}},
  fetch:async (url,options)=>{calls.push([url,options]);return {ok:true,json:async()=>packet()}},
  setInterval:fn=>{timers.add(fn);return fn},clearInterval:fn=>timers.delete(fn),setTimeout,clearTimeout,
  Date:class extends Date{static now(){return now}}};
 vm.runInNewContext(fs.readFileSync(weatherFile,'utf8'),sandbox);
 const card=new Node('article'),cleanup=sandbox.TablohAutoHomeCards.weather(card);
 return {find,events,calls,storage,timers,doc,sandbox,card,cleanup};
}
test('render does not prompt or fetch first; explicit city and GPS use correct data and cleanup',async ()=>{
 const {find,events,calls,storage,timers,doc,card,cleanup}=setup();
 assert.deepEqual(calls,[]);
 assert.equal(find(card,n=>n.className==='ah-weather-empty').textContent,'Choose a city to see weather');
 const settings=find(card,n=>n.className==='ah-weather-settings');settings.onclick();
 assert.deepEqual(calls,[]);
 const dialog=doc.body.children[0],select=find(dialog,n=>n.tag==='select');
 select.value='cairo';find(dialog,n=>n.textContent==='Use city').onclick();
 await new Promise(setImmediate);
 assert.equal(calls.length,1);
 assert.equal(find(card,n=>n.className==='ah-weather-city').textContent,'Cairo');
 assert.equal(find(card,n=>n.className==='ah-weather-now').textContent,'24°');
 const svg=find(card,n=>n.tag==='svg');assert.equal(svg.namespaceURI,'http://www.w3.org/2000/svg');assert.ok(svg.children.some(n=>n.tag==='path'));
 assert.equal(find(card,n=>n.className==='ah-weather-bounds').textContent,'H \u206626°\u2069 · L \u206617°\u2069');
 settings.onclick();find(dialog,n=>n.textContent==='Use my location').onclick();
 await new Promise(setImmediate);
 assert.equal(calls[1],'gps');
 assert.equal(new URL(calls[2][0]).searchParams.get('latitude'),'30.22');
 assert.equal(JSON.parse(storage.get('3al-tabloh:autohome:weather:location:v1')).lat,30.22);
 assert.equal(find(card,n=>n.className==='ah-weather-city').textContent,'Last saved location');
 cleanup();assert.equal(events.size,0);assert.equal(timers.size,0);assert.equal(doc.body.children.length,0);
});
