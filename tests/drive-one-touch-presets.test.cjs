'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const studio=require('../cockpit/drive-design-studio.js');
test('three curated presets use independent, valid skin/scenes and retain the original reset',()=>{
 assert.equal(studio.THEMES.length,8);
 assert.equal(studio.STUDIO_THEMES.find(x=>x.id==='cyber')?.en,'Cyber Navy');
 assert.equal(studio.presetById('round-gauges').skin,'cyber');
 assert.deepEqual(studio.PRESETS.map(p=>p.id),['round-gauges','driving','garage']);
 for(const preset of studio.PRESETS){
  const value=studio.normalize(preset);
  assert.notEqual(value.skin,'original');assert.notEqual(value.scene,'original');
  assert.equal(studio.matchingPreset(value),preset.id);
  assert.notEqual(studio.matchingPreset({...value,scene:'original'}),preset.id);
 }
 assert.equal(studio.matchingPreset(studio.normalize(null)),null);
});
test('a single preset click applies and saves both choices, while active Driving Safety blocks it',()=>{
 class Node{
  constructor(){this.children=[];this.dataset={};this.events={};this.attrs={};this.style={setProperty(){}};}
  replaceChildren(){this.children=[];}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,v){this.events[k]=v;}
 }
 const ids=Object.fromEntries(['driveStudio','driveStudioCurrent','driveStudioStatus','driveStudioReset','driveStudioSkins','driveStudioScenes'].map(id=>[id,new Node()]));
 let section,init;
 ids.driveStudioSkins.closest=()=>({before(value){section=value}});
 const body={dataset:{runtime:'autohome'}};
 let persisted=null,writes=0;
 const document={body,documentElement:{lang:'en'},getElementById:id=>ids[id],createElement:()=>new Node(),addEventListener:(_,fn)=>{init=fn;}};
 const localStorage={getItem:()=>persisted,setItem(k,v){assert.equal(k,studio.KEY);persisted=v;writes++;},removeItem(){persisted=null;}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../cockpit/drive-design-studio.js'),'utf8'),{document,localStorage});
 init();
 const choices=section.children[1],button=id=>choices.children.find(x=>x.dataset.drivePreset===id);
 assert.deepEqual(body.dataset,{runtime:'autohome',driveSkin:'sovereign',driveScene:'city'});
 button('driving').events.click();
 assert.equal(writes,1);assert.deepEqual(JSON.parse(persisted),{skin:'sovereign',scene:'navigator'});
 assert.equal(body.dataset.driveScene,'navigator');assert.equal(button('driving').attrs['aria-pressed'],'true');
 ids.driveStudioSkins.children[1].events.click();
 assert.equal(button('driving').attrs['aria-pressed'],'false');
 const old=persisted;
 body.dataset.drivingSafety='active';button('garage').events.click();
 assert.equal(persisted,old);assert.equal(body.dataset.driveScene,'navigator');
 assert.match(ids.driveStudioStatus.textContent,/unavailable/);
 delete body.dataset.drivingSafety;
 button('round-gauges').events.click();
 assert.equal(body.dataset.driveSkin,'cyber');
 assert.deepEqual(JSON.parse(persisted),{skin:'cyber',scene:'heritage'});
 ids.driveStudioReset.events.click();
 assert.equal(persisted,null);assert.equal(body.dataset.driveScene,'city');
});
