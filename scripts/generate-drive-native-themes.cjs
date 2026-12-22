'use strict';
// The featured Drive identities, their palette and board geometry are owned by Design Studio.
const fs=require('node:fs'),path=require('node:path');
const C=require('../design-studio/core.js'),D=require('../cockpit/theme-board-definition.js');
const quote=JSON.stringify, color=v=>'0xff'+v.slice(1);
const frame=(id,orientation)=>{
 const surface=D.themes[id].surfaces.drive,p=surface.presets[orientation];
 return '1'+surface.cards.map((card,i)=>{
  if(p.hidden.includes(card.id)||!['map','speed','trip','obd','media','clock','vehicle'].includes(card.id))return '';
  const [y,x,b,e]=p.cells[i].split('/').map(Number);
  return ';'+card.id.toUpperCase()+','+[x-1,y-1,e-x,b-y].join(',');
 }).join('');
};
function generate(){
 const entries=C.featured.map(id=>{
  const t=C.themes[id],base={...C.composition('drive',id),surface:'drive',theme:id};
  const dark=C.resolve({...base,display:'dark-blue'},true),light=C.resolve({...base,display:'light'},false);
  const palette=p=>[p.background,p.surface,p.ink,p.muted,p.accent].map(color).join(',');
  return '        new Spec('+[quote(id),quote(t.ar),quote(t.en),quote(base.display||'automatic'),quote(base.background||'none'),quote(t.face),t.radius, 'new int[]{'+palette(dark)+'}', 'new int[]{'+palette(light)+'}',quote(frame(id,'portrait')),quote(frame(id,'landscape'))].join(',')+')';
 });
 const variants=Object.keys(C.variants).map(key=>'        case '+quote(key)+':return dark?'+color(C.resolve({surface:'drive',theme:'obsidian',display:'dark-blue',variant:key},true).accent)+':'+color(C.resolve({surface:'drive',theme:'obsidian',display:'light',variant:key},false).accent)+';').join('\n');
 const list=values=>'new String[]{'+values.map(quote).join(',')+'}';
 const views=Object.keys(C.vehicles).map(id=>'        case '+quote(id)+':return '+list(C.views(id))+';').join('\n');
 const gaugeLabels=Object.entries(C.speedometerNames).map(([id,label])=>'        case '+quote(id)+':return ar?'+quote(label[0])+':'+quote(label[1])+';').join('\n');
 return `package com.altabloh.app;

// Generated from design-studio/core.js and cockpit/theme-board-definition.js. Do not hand-edit.
final class DriveNativeThemeCatalog {
    static final class Spec {
        final String id,ar,en,display,background,gauge,portrait,landscape;
        final int radius;final int[] dark,light;
        Spec(String id,String ar,String en,String display,String background,String gauge,int radius,int[] dark,int[] light,String portrait,String landscape){
            this.id=id;this.ar=ar;this.en=en;this.display=display;this.background=background;this.gauge=gauge;this.radius=radius;
            this.dark=dark;this.light=light;this.portrait=portrait;this.landscape=landscape;
        }
        DriveNativeLayout layout(boolean wide){return DriveNativeLayout.decode(wide?landscape:portrait,wide);}
    }
    static final String[] GAUGES=${list(C.gauges)};
    static final String[] RPM_FACES=${list(C.rpmFaces)};
    static final String[] CLOCKS=${list(C.clocks)};
    static final String[] VEHICLES=${list(Object.keys(C.vehicles))};
    static String[] views(String id){switch(id){
${views}
        default:return new String[]{"side"};
    }}
    static String gaugeLabel(String id,boolean ar){switch(id){
${gaugeLabels}
        default:return id;
    }}
    static final Spec[] ALL={
${entries.join(',\n')}
    };
    static Spec get(String id){for(Spec s:ALL)if(s.id.equals(id))return s;return ALL[0];}
    static boolean contains(String id){for(Spec s:ALL)if(s.id.equals(id))return true;return false;}
    static int accent(String id,boolean dark,int fallback){switch(id){
${variants}
        default:return fallback;
    }}
}
`;
}
if(require.main===module){
 const file=path.resolve(__dirname,'../src/native/android/DriveNativeThemeCatalog.java'),data=generate();
 if(process.argv.includes('--check')){if(fs.readFileSync(file,'utf8')!==data)throw Error('Native theme catalog drift');}
 else fs.writeFileSync(file,data);
}
module.exports={generate};
