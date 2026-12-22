'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const core=require('../design-studio/core.js'),defs=require('../cockpit/theme-board-definition.js');
const {generate}=require('../scripts/generate-drive-native-themes.cjs');
const read=p=>fs.readFileSync(p,'utf8');
test('native catalog is generated from exactly the five featured identities, real palettes and authored board data',()=>{
 const java=read('src/native/android/DriveNativeThemeCatalog.java');
 assert.equal(java,generate());assert.equal(core.featured.length,5);
 for(const id of core.featured){assert.ok(defs.themes[id].surfaces.drive);assert.match(java,new RegExp('new Spec\\("'+id+'"'));}
 assert.doesNotMatch(java,/new Spec\("sirocco"|new Spec\("circuit"/);
});
test('native customization previews and commits independently, with guard and per-card style',()=>{
 const dash=read('src/native/android/DriveNativeDashboard.java'),design=read('src/native/android/DriveNativeDesign.java');
 assert.match(design,/native\.\+|return "native\."/);
 assert.match(design,/\.layout/);assert.match(design,/\.style/);
 assert.match(dash,/if\(previewing&&!allowed\(\)\)\{cancelPreview/);
 assert.match(dash,/previewTheme\(entry.id\)/);
 assert.match(dash,/applyPreview\(\)/);assert.match(dash,/cancelPreview\(\)/);
 assert.match(dash,/design=design.card\(kind,/);assert.match(dash,/undoDesign.pop\(\)/);
 assert.match(dash,/putString\(key\(\),layout.encode\(\)\)\.putString\(designKey\(\),design.encode\(\)\)/);
});
test('real drag and resize transformations happen on pointer move; model commit only on drop',()=>{
 const dash=read('src/native/android/DriveNativeDashboard.java');
 const move=dash.slice(dash.indexOf('case MotionEvent.ACTION_MOVE:'),dash.indexOf('case MotionEvent.ACTION_UP:'));
 assert.match(move,/setTranslationX\(rx\)/);assert.match(move,/setScaleX\(/);
 assert.match(move,/grid.target=snap/);assert.doesNotMatch(move,/change\(n\)|render\(\)/);
 assert.match(dash,/case MotionEvent.ACTION_CANCEL:clear\(v\)/);
 assert.match(dash,/void dispatchDraw\(android.graphics.Canvas canvas\)/);
 assert.match(dash,/validTarget\?colors.accent:0xffe65e56/);
});
