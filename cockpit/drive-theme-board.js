/* Drive adapter for the same theme board used by AutoHome. */
(function(root){
'use strict';
const d=root.document;
if(!d)return;
const key=id=>'3al-tabloh:theme-board:v1:drive:'+id;
const selectors={vehicle:'.auto-vehicle',map:'.auto-nav',speed:'.auto-cluster',trip:'.precision-trip',obd:'.pro-drive-obd',
 media:'.auto-media',maintenance:'[data-pro-zone="maintenance"]',prayer:'[data-pro-zone="prayer"]',weather:'[data-pro-zone="weather"]'};
const protectedCards=['map','speed'],optional=['maintenance','prayer','weather'];
let stage,draft=null,published=null,queued=false,observer,work,boardOwnsDeck=false,navGuidance=false;
const saved=new Map();
const activeTheme=()=>root.TablohAppearanceRuntime?.current('drive')?.appearance.theme;
const definition=(id=activeTheme())=>Object.hasOwn(root.TablohThemeDefinitions?.themes||{},id)?root.TablohThemeDefinitions.themes[id].surfaces.drive:null;
const slotsFor=id=>root.TablohThemeDefinitions?.catalogue(definition(id),'drive').map(c=>c.id)||[];
const defaultCell=()=> '2/2/5/5';
const extraCells=(cells,ids)=>cells.concat(ids.map(defaultCell));
const dynamicWidgets=new Map();
const widgetIds=['radio','maquette'];
const scopeNow=()=>({theme:activeTheme(),mode:root.matchMedia('(orientation:landscape)').matches?'landscape':'portrait'});
const engine=()=>root.TablohCockpitLayout;
const matches=()=>{const config=definition();return d.body.dataset.runtime==='drive'&&!!config&&engine()?.getState()?.layout===config.layout;};
const ready=scope=>matches()&&engine()?.canEditBoard?.()===true&&scope?.theme===activeTheme()&&scope.mode===scopeNow().mode;
const select=(id,mode=scopeNow().mode)=>dynamicWidgets.get(id)?.node||
 (selectors[id]?stage?.querySelector(':scope > '+(id==='trip'&&mode==='portrait'?'.portrait-trip-bar':selectors[id])):null);
function releaseWidget(id){
 const widget=dynamicWidgets.get(id);if(!widget)return;
 widget.stop?.();widget.node.remove();dynamicWidgets.delete(id);
}
function syncWidget(id,frame){
 if(!frame||frame.hidden.includes(id)||!slotsFor().includes(id)){releaseWidget(id);return;}
 let widget=dynamicWidgets.get(id);
 if(!widget){
  const node=d.createElement('article');node.className='auto-surface';
  const stop=id==='radio'?root.TablohRadio?.mountWidget(node):null;
  stage.append(node);widget={node,stop};dynamicWidgets.set(id,widget);
 }
 if(id==='maquette')root.TablohMaquetteWidget?.render(widget.node,frame.variants?.[id]);
}
const parts=area=>typeof area==='string'&&/^\d+\/\d+\/\d+\/\d+$/.test(area)?area.split('/').map(Number):[];
function valid(frame,theme=activeTheme()){
 const slots=slotsFor(theme);
 if(!frame||frame.cells?.length!==slots.length||!Array.isArray(frame.hidden)||frame.hidden.some(id=>!slots.includes(id)||protectedCards.includes(id)))return false;
 const cells=new Set();
 for(const [i,id] of slots.entries()){
  const [y,x,b,e]=parts(frame.cells[i]);
  if(!(x>=1&&y>=1&&e<=13&&b<=13&&e-x>=(id==='map'?4:id==='speed'?3:2)&&b-y>=(id==='map'?4:id==='speed'?3:2)))return false;
  if(frame.hidden.includes(id))continue;
  for(let row=y;row<b;row++)for(let col=x;col<e;col++){
   const c=row*13+col;if(cells.has(c))return false;cells.add(c);
  }
 }
 return root.TablohThemeBoard?.validSpaces(frame,slots)===true&&Object.entries(frame.tones||{}).every(([id,v])=>slots.includes(id)&&typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v))&&
  Object.entries(frame.variants||{}).every(([id,v])=>slots.includes(id)&&root.TablohThemeDefinitions.cards[id].variants.includes(v));
}
function copy(frame){return {cells:[...frame.cells],hidden:[...frame.hidden],tones:{...frame.tones},variants:{...frame.variants},...(Array.isArray(frame.spaces)?{spaces:frame.spaces.slice()}:{})};}
function getSaved(id){
 if(!saved.has(id)){
  const settings={};
  try{const raw=JSON.parse(root.localStorage.getItem(key(id))||'{}');
   for(const mode of ['portrait','landscape']){
    let frame=raw[mode];
    const base=definition(id)?.cards.map(card=>card.id)||[],slots=slotsFor(id);
    const oldSlots=slots.filter(slot=>!widgetIds.includes(slot));
    const previous=[oldSlots,base].find(a=>frame?.cells?.length===a.length);
    if(previous)frame=root.TablohThemeDefinitions.migrateFrame(frame,previous,slots,defaultCell);
    if(valid(frame,id))settings[mode]=copy(frame);
   }
  }catch{}
  saved.set(id,settings);
 }
 return saved.get(id);
}
function authoredFrame(mode,theme=activeTheme()){
 const config=definition(theme);
 const preset=navGuidance&&config?.guidance?config.guidance[mode]:config?.presets[mode];
 if(preset?.source!=='authored')return null;
 return root.TablohThemeDefinitions.migrateFrame({cells:preset.cells,hidden:preset.hidden,tones:{},variants:{}},
  config.cards.map(card=>card.id),slotsFor(theme),defaultCell);
}
function effective(){
 if(!matches())return null;
 const guide=!!definition()?.guidance;
 if(!guide&&engine()?.boardBusy?.()===true)return null;
 const scope=scopeNow();
 // Active navigation uses a read-only map-first frame, never overwriting the parked board.
 if(guide&&navGuidance){const frame=authoredFrame(scope.mode,scope.theme);return valid(frame)?frame:null;}
 const frame=draft?.scope.theme===scope.theme&&draft.scope.mode===scope.mode?draft.frame:(getSaved(scope.theme)[scope.mode]||authoredFrame(scope.mode,scope.theme));
 return valid(frame)?frame:null;
}
function optionalVisibility(){
 const frame=effective();
 return frame?optional.filter(id=>slotsFor().includes(id)&&!frame.hidden.includes(id)):null;
}
function own(node,property,value){
 let originals=work.get(node);
 if(!originals){originals=new Map();work.set(node,originals);}
 if(!originals.has(property))originals.set(property,[node.style.getPropertyValue(property),node.style.getPropertyPriority(property)]);
 if(node.style.getPropertyValue(property)!==value||node.style.getPropertyPriority(property)!=='important')node.style.setProperty(property,value,'important');
}
function reset(){
 for(const id of widgetIds)releaseWidget(id);
 if(!work?.size)return;
 delete stage.dataset.driveThemeBoard;delete stage.dataset.themeBoardGuidance;
 for(const [node,prop] of work){
  for(const [name,[value,priority]] of prop){if(value)node.style.setProperty(name,value,priority);else node.style.removeProperty(name);}
  delete node.dataset.driveBoardCard;delete node.dataset.driveBoardHidden;delete node.dataset.themeBoardShape;delete node.dataset.driveBoardTone;
 }
 work.clear();
}
function sync(){
 if(!stage)return;
 const frame=effective(),visibility=optionalVisibility();
 if(!!frame!==boardOwnsDeck){
  boardOwnsDeck=!!frame;
  engine()?.refreshBoardGeometry?.();
 }
 const announcement=visibility?.join(',')??null;
 if(announcement!==published){
  published=announcement;
  d.dispatchEvent(new Event('tabloh-drive-board-visibility'));
 }
 if(!frame){reset();return;}
 if(!select('map')||!select('speed')){reset();return;}
 stage.dataset.driveThemeBoard='true';
 stage.toggleAttribute('data-theme-board-guidance',!!definition()?.guidance&&navGuidance);
 const referenceWide=stage.hasAttribute('data-theme-board-guidance')&&activeTheme()==='circuit'&&scopeNow().mode==='landscape';
 own(stage,'grid-template-columns',referenceWide?'repeat(4,minmax(0,0.833fr)) repeat(8,minmax(0,1fr))':'repeat(12,minmax(0,1fr))');
 own(stage,'grid-template-rows','repeat(12,minmax(0,1fr))');
 own(stage,'grid-template-areas','none');
 own(stage,'direction','ltr');
 for(const id of widgetIds)syncWidget(id,frame);
 const current=new Set([stage]);
 for(const [index,id] of slotsFor().entries()){
  const node=select(id);if(!node)continue;current.add(node);
  node.dataset.driveBoardCard=id;
  node.toggleAttribute('data-drive-board-hidden',frame.hidden.includes(id));
  node.dataset.themeBoardShape=frame.variants?.[id]||definition().cards[index]?.variant||'theme';
  own(node,'grid-area',frame.cells[index]);
  node.toggleAttribute('data-drive-board-tone',!!frame.tones?.[id]);
  if(frame.tones?.[id])own(node,'--custom-card-tone',frame.tones[id]);
  else if(work.get(node)?.has('--custom-card-tone')){
   const [value,priority]=work.get(node).get('--custom-card-tone');
   if(value)node.style.setProperty('--custom-card-tone',value,priority);else node.style.removeProperty('--custom-card-tone');
   work.get(node).delete('--custom-card-tone');
  }
 }
 for(const [node,prop] of work)if(!current.has(node)){
  for(const [name,[value,priority]] of prop){if(value)node.style.setProperty(name,value,priority);else node.style.removeProperty(name);}
  delete node.dataset.driveBoardCard;delete node.dataset.driveBoardHidden;delete node.dataset.themeBoardShape;delete node.dataset.driveBoardTone;work.delete(node);
 }
}
function schedule(){if(queued)return;queued=true;root.queueMicrotask(()=>{queued=false;sync();});}
function baseline(mode){
 const authored=authoredFrame(mode);if(authored)return copy(authored);
 const slots=slotsFor();
 const state=engine().getState(undefined,mode);
 const preset=definition().presets[mode];
 const extra=slots.slice(definition().cards.length),explicit=extraCells(preset.cells,extra);
 const colors=Object.fromEntries(Object.entries(state.colors||{}).flatMap(([id,v])=>{const mapped=id==='navigation'?'map':id;return slots.includes(mapped)?[[mapped,v]]:[]}));
 const r=stage.getBoundingClientRect();
 const frame={cells:explicit.slice(),hidden:[],tones:colors,variants:{}};
 for(const [i,id] of slots.entries()){
  const el=select(id,mode);
  if(!protectedCards.includes(id)&&(!state.cards?.[id]||!el||el.hidden||!el.getClientRects().length)){frame.hidden.push(id);continue;}
  if(!el||r.width<=0||r.height<=0)continue;
  const b=el.getBoundingClientRect();
  if(b.width&&b.height){
   const sx=x=>Math.min(13,Math.max(1,1+Math.round((x-r.left)*12/r.width)));
   const sy=y=>Math.min(13,Math.max(1,1+Math.round((y-r.top)*12/r.height)));
   frame.cells[i]=[sy(b.top),sx(b.left),sy(b.bottom),sx(b.right)].join('/');
  }
 }
 if(valid(frame))return frame;
 const fixed={cells:explicit,hidden:preset.hidden.concat(extra,state.cards?.obd?[]:['obd']),tones:colors,variants:{}};
 return valid(fixed)?fixed:null;
}
function mount(){
 if(stage||d.body.dataset.runtime!=='drive'||!root.TablohThemeBoard)return;
 const rootStage=d.querySelector('#cockpit>.auto-stage');
 if(!rootStage||!root.TablohThemeDefinitions)return;
 stage=rootStage;work=new Map();
 root.TablohDriveThemeBoard=Object.freeze({optionalVisibility,takesDeck:()=>!!effective()});
 root.TablohThemeBoard.register('drive',{
  stage,ready,valid,shapes:true,
  begin(){
   const scope=scopeNow();if(!ready(scope))return null;
   const frame=getSaved(scope.theme)[scope.mode]||baseline(scope.mode);
   return frame?{scope,slots:slotsFor(scope.theme),frame:copy(frame),protected:[...protectedCards]}:null;
  },
  node(id){const el=select(id);return el&&!el.hidden&&el.getClientRects().length?el:null},
  preview(next,scope){
   if(!next){draft=null;sync();return true;}
   if(!ready(scope)||!valid(next))return false;
   draft={scope,frame:copy(next)};sync();return true;
  },
  save(next,scope){
   if(!ready(scope)||!valid(next))return false;
   const settings={...getSaved(scope.theme),[scope.mode]:copy(next)};
   try{root.localStorage.setItem(key(scope.theme),JSON.stringify(settings));}catch{return false;}
   saved.set(scope.theme,settings);draft=null;sync();return true;
  }
 });
 if(root.MutationObserver){observer=new root.MutationObserver(schedule);observer.observe(stage,{childList:true});}
 schedule();
}
d.addEventListener('tabloh-cockpit-ready',mount);
for(const type of ['tabloh-pro-layout-changed','tabloh-p7-appearance-changed','visibilitychange'])d.addEventListener(type,schedule);
root.addEventListener('tabloh-drive-navigation-summary',e=>{
 navGuidance=['guidance','waiting','rerouting'].includes(e.detail?.phase);
 schedule();
});
for(const type of ['resize','tabloh-trip-summary','pageshow'])root.addEventListener(type,schedule);
})(globalThis);
