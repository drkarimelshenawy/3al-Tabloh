'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const moduleCode=fs.readFileSync(require.resolve('../cockpit/service-windows.js'),'utf8');
const {panes,allowedPane,vehicleLabel}=require('../cockpit/service-windows.js');
const {findNext}=require('../assets/autohome-maintenance-card.js');
test('service panes default safely and moving mode restricts them to live data',()=>{
 a.deepEqual(panes,['connection','live','diagnostics','recordings']);for(const name of panes)a.equal(allowedPane(name,true),'live');a.equal(allowedPane('__proto__',false),'connection');a.equal(vehicleLabel({make:'Fiat',model:'Tipo',year:2020}),'Fiat Tipo 2020');
});
function fixture(mode){
 class N{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.open=false;this.events={};this.one={};this.many={};this.classList={contains:()=>false}}append(...xs){this.children.push(...xs)}prepend(...xs){this.children.unshift(...xs)}replaceChildren(...xs){this.children=xs}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){(this.events[k]??=[]).push(f)}emit(k){for(const f of this.events[k]||[])f({})}querySelector(s){return this.one[s]||null}querySelectorAll(s){return this.many[s]||(s==='button'?this.children.filter(n=>n.tag==='button'):[])}showModal(){this.open=true}close(){this.open=false;this.emit('close')}}
 const panel=new N('details'),inner=new N('div'),results=new N('div'),fields=new N('div'),reconnect=new N('label'),advanced=new N('section'),health=new N('section'),power=new N('section'),live=new N('div'),chart=new N('section'),capture=new N('section'),healthButton=new N('button');
 panel.one={'.obd-inner':inner,':scope > .obd-reconnect':reconnect,':scope > .obd-advanced':advanced};health.one.button=healthButton;
 inner.many[':scope > .obd-entry-head,:scope > .obd-warning,:scope > .obd-transport-box,:scope > .obd-fields,:scope > .obd-device-fields,:scope > .obd-adapter-test']=[fields];
 results.many={':scope > .obd-sensor-group':[health,power],':scope > .obd-dashboard-groups,:scope > .obd-sensor-hint,:scope > .obd-coverage':[live],':scope > .obd-chart':[chart,capture]};
 panel.append(inner,reconnect,advanced);inner.append(fields,results);results.append(health,power,live,chart,capture);health.append(healthButton);
 const doc=new N('document');doc.body=new N('body');doc.body.dataset.runtime=mode;doc.documentElement={lang:'en'};doc.getElementById=id=>({obdWifi:panel,obdResults:results})[id];doc.createElement=tag=>new N(tag);doc.body.append(panel);
 let safe=true,deny=false,active={id:'a',make:'Fiat',model:'Tipo'},selected=0,closed=0;
 const vehicles=[active,{id:'b',make:'Kia',model:'Rio'}];const root={document:doc,queueMicrotask,TablohCockpitLayout:{canEdit:()=>safe},TablohProHomeAppearance:{canEdit:()=>safe},MutationObserver:class{observe(){}},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},addEventListener:N.prototype.addEventListener,events:{},dispatchEvent:()=>!deny,TablohActiveVehicle:{open:async()=>({close:()=>closed++}),list:async()=>({vehicles,active}),select:async(db,id)=>{selected++;active=vehicles.find(v=>v.id===id)}}};
 vm.runInNewContext(moduleCode,root);doc.emit('tabloh-cockpit-ready');
 return {root,doc,panel,inner,fields,health,power,chart,capture,advanced,healthButton,setSafe:x=>safe=x,setDeny:x=>deny=x,selected:()=>selected,closed:()=>closed};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
for(const mode of ['drive','autohome'])test(mode+' garage reads real controller data, refuses unsafe/OBD-blocked selection, saves via existing API',async()=>{
 const f=fixture(mode),api=f.root.TablohServiceWindows;f.setSafe(false);a.equal(api.openGarage(),false);f.setSafe(true);a.equal(api.openGarage(),true);await tick();
 const dialog=f.doc.body.children.find(n=>n.tag==='dialog'),list=dialog.children[2],status=dialog.children[1];a.equal(list.children.length,2);a.equal(list.children[0].attrs['aria-pressed'],'true');a.equal(dialog.children[3].href,'../index.html#/cars');
 f.setDeny(true);list.children[1].onclick();await tick();a.equal(f.selected(),0);a.match(status.textContent,/Disconnect OBD/);
 f.setDeny(false);list.children[1].onclick();await tick();a.equal(f.selected(),1);a.equal(list.children[1].attrs['aria-pressed'],'true');a.ok(f.closed()>=3);
 f.setSafe(false);f.doc.emit('tabloh-pro-layout-editability');a.equal(dialog.open,false);
});
test('OBD tab organization never replaces or moves telemetry/control nodes; movement forces live pane',()=>{
 const f=fixture('drive'),api=f.root.TablohServiceWindows;const toolbar=f.inner.children[0];a.equal(toolbar.children.length,4);a.equal(f.fields.dataset.obdPanes,'connection');a.equal(f.health.dataset.obdPanes,'live diagnostics');a.equal(f.power.dataset.obdPanes,'live');a.equal(f.capture.dataset.obdPanes,'recordings');a.equal(f.advanced.dataset.obdPanes,'diagnostics');a.equal(f.panel.children[2],f.advanced);
 api.openObd('recordings');a.equal(f.panel.dataset.obdWorkspace,'recordings');f.healthButton.emit('click');a.equal(f.panel.dataset.obdWorkspace,'diagnostics');f.panel.classList.contains=()=>true;api.openObd('connection');a.equal(f.panel.dataset.obdWorkspace,'live');a.equal(toolbar.children[0].disabled,true);a.equal(toolbar.children[1].disabled,false);a.equal(f.inner.children[1],f.fields);
});
test('maintenance due calculation stays scoped to the active vehicle and ignores uncalibrated plans',()=>{
 const v={id:'a',currentOdometer:9000};const row={id:'x',vehicleId:'a',status:'planned',nextDueOdometer:10000};const other={...row,id:'y',vehicleId:'b',nextDueOdometer:1};const smart={...row,id:'z',status:'smart',needsCalibration:true,nextDueOdometer:1};
 const next=findNext(v,[row,other],[smart],'2026-12-17');a.equal(next.row.id,'x');a.equal(next.km,1000);a.equal(findNext(v,[other],[smart],'2026-12-17'),null);
});
test('changed cockpit assets are precached and main index does not load the cockpit-only service window',()=>{
 const html=fs.readFileSync(require.resolve('../cockpit/index.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8'),main=fs.readFileSync(require.resolve('../index.html'),'utf8');
 for(const path of ['service-windows.js','sovereign-ui.js','drive-settings-deck.js','cockpit-menu-theme.css','autohome-maintenance-card.js']){const version=html.match(new RegExp(path.replace('.','\\.')+'\\?v=\\d+'))?.[0];a.ok(version);a.ok(sw.includes((path.startsWith('autohome-')?'./assets/':'./cockpit/')+version),version)}a.doesNotMatch(main,/service-windows\.js/);
});
