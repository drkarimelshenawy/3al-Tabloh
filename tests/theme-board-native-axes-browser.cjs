'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const css=fs.readFileSync(process.env.TABLOH_BOARD_CSS||path.join(__dirname,'../cockpit/theme-board.css'),'utf8');
const axes=['x','y','both','none'],edges=['nw','ne','sw','se','n','e','s','w'];
const canResize=(axis,edge)=>axis==='both'||axis==='x'&&['e','w'].includes(edge)||axis==='y'&&['n','s'].includes(edge);
(async()=>{const b=await chromium.launch({executablePath:process.env.TABLOH_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});try{
 const p=await b.newPage();
 for(const [width,height] of [[80,90],[56,54],[160,160]]){
  const html=axes.map((a,i)=>'<div class="theme-board-box" data-selected="true" data-resize-axis="'+a+'" style="width:'+width+'px;height:'+height+'px;left:'+180*i+'px">'+edges.map(edge=>'<button class="theme-board-handle" data-board-handle="'+edge+'"'+(canResize(a,edge)?'':' hidden')+'></button>').join('')+'</div>').join('');
  await p.setContent('<div class="theme-board-layer">'+html+'</div>');await p.addStyleTag({content:css});
  const checks=await p.locator('.theme-board-box').evaluateAll(nodes=>Object.fromEntries(nodes.map(node=>[node.dataset.resizeAxis,
   [...node.children].filter(button=>getComputedStyle(button).display!=='none').map(button=>{const r=button.getBoundingClientRect();if(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)!==button)throw Error('Handle obstructed '+button.dataset.boardHandle);return button.dataset.boardHandle})])));
  const corners=['nw','ne','sw','se'];
  assert.deepEqual(checks,{x:['e','w'],y:['n','s'],both:width>94&&height>94?edges:corners,none:[]});
  console.log(width+'×'+height,JSON.stringify(checks));
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
