package com.altabloh.app;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.Map;

/** Native-only appearance state. All theme/layout keys are namespaced per orientation. */
final class DriveNativeDesign {
    static final String SELECTED="native.theme.selected";
    static final String[] DISPLAYS={"theme","automatic","light","dark-blue","amoled"};
    static final String[] ACCENTS={"theme","ocean","emerald","titanium","amber","red","graphite","sand"};
    static final String[] WALLS={"theme","none","gradient","road","horizon","mountain","grid","ambient","carbon","solid","personal"};
    static final String[] GAUGES=DriveNativeThemeCatalog.GAUGES;
    static final String[] CLOCKS=DriveNativeThemeCatalog.CLOCKS;
    static final String[] RPM_FACES=DriveNativeThemeCatalog.RPM_FACES;
    static final String[] TECH_FACES={"arc","bar","numeric","segment"};
    static final String[] VEHICLES=DriveNativeThemeCatalog.VEHICLES;
    static final String[] VIEWS={"side","three-quarter"};
    static final String[] FORMATS={"24","12"};
    static final String[] SHAPES={"theme","crisp","round"};
    static final String[] SCALES={"normal","compact","large"};
    static final String[] FONTS={"ui","system","serif","mono"};
    final String display,accent,wall,gauge,shape,scale,font,clock,rpmFace,technicalFace,vehicle,view,clockFormat;
    final EnumMap<DriveNativeLayout.Kind,String> tones,shapes;
    DriveNativeDesign(String display,String accent,String wall,String gauge,String shape,String scale,String font,
                      Map<DriveNativeLayout.Kind,String> tones,Map<DriveNativeLayout.Kind,String> shapes){
        this(display,accent,wall,gauge,shape,scale,font,"digital","theme","arc","sedan","side","24",tones,shapes);
    }
    DriveNativeDesign(String display,String accent,String wall,String gauge,String shape,String scale,String font,
                      String clock,String rpmFace,String technicalFace,String vehicle,String view,String clockFormat,
                      Map<DriveNativeLayout.Kind,String> tones,Map<DriveNativeLayout.Kind,String> shapes){
        this.display=pick(DISPLAYS,display);this.accent=pick(ACCENTS,accent);this.wall=pick(WALLS,wall);this.gauge=pick(GAUGES,gauge);
        this.shape=pick(SHAPES,shape);this.scale=pick(SCALES,scale);this.font=pick(FONTS,font);
        this.clock=pick(CLOCKS,clock);this.rpmFace=pick(RPM_FACES,rpmFace);this.technicalFace=pick(TECH_FACES,technicalFace);
        this.vehicle=pick(VEHICLES,vehicle);this.view=pick(DriveNativeThemeCatalog.views(this.vehicle),view);this.clockFormat=pick(FORMATS,clockFormat);
        this.tones=new EnumMap<>(DriveNativeLayout.Kind.class);this.shapes=new EnumMap<>(DriveNativeLayout.Kind.class);
        if(tones!=null)for(Map.Entry<DriveNativeLayout.Kind,String> e:tones.entrySet())this.tones.put(e.getKey(),pick(ACCENTS,e.getValue()));
        if(shapes!=null)for(Map.Entry<DriveNativeLayout.Kind,String> e:shapes.entrySet())this.shapes.put(e.getKey(),pick(SHAPES,e.getValue()));
    }
    static String pick(String[] list,String value){return Arrays.asList(list).contains(value)?value:list[0];}
    static DriveNativeDesign defaults(){return new DriveNativeDesign("theme","theme","theme","theme","theme","normal","ui",null,null);}
    static String key(String theme,boolean wide){return "native."+DriveNativeThemeCatalog.get(theme).id+"."+(wide?"landscape":"portrait");}
    static String layoutKey(String theme,boolean wide){return key(theme,wide)+".layout";}
    static String styleKey(String theme,boolean wide){return key(theme,wide)+".style";}
    DriveNativeDesign card(DriveNativeLayout.Kind kind,String tone,String form){
        EnumMap<DriveNativeLayout.Kind,String> t=new EnumMap<>(tones),s=new EnumMap<>(shapes);
        if(kind!=null){t.put(kind,pick(ACCENTS,tone));s.put(kind,pick(SHAPES,form));}
        return new DriveNativeDesign(display,accent,wall,gauge,shape,scale,font,clock,rpmFace,technicalFace,vehicle,view,clockFormat,t,s);
    }
    DriveNativeDesign wallpaper(String background){
        return new DriveNativeDesign(display,accent,background,gauge,shape,scale,font,clock,rpmFace,technicalFace,vehicle,view,clockFormat,tones,shapes);
    }
    String encode(){
        StringBuilder out=new StringBuilder("1;").append(display).append(',').append(accent).append(',').append(wall).append(',').append(gauge).append(',').append(shape).append(',').append(scale).append(',').append(font).append(',').append(clock).append(',').append(rpmFace).append(',').append(technicalFace).append(',').append(vehicle).append(',').append(view).append(',').append(clockFormat);
        for(DriveNativeLayout.Kind k:DriveNativeLayout.Kind.values())if(tones.containsKey(k)||shapes.containsKey(k))
            out.append(';').append(k.name()).append(',').append(tones.containsKey(k)?tones.get(k):"theme").append(',').append(shapes.containsKey(k)?shapes.get(k):"theme");
        return out.toString();
    }
    static DriveNativeDesign decode(String raw){
        if(raw==null||raw.length()>1800)return defaults();
        try{
            String[] rows=raw.split(";",-1);if(rows.length<2||!"1".equals(rows[0]))return defaults();
            String[] fields=rows[1].split(",",-1);if(fields.length!=7&&fields.length!=13)return defaults();
            EnumMap<DriveNativeLayout.Kind,String> t=new EnumMap<>(DriveNativeLayout.Kind.class),s=new EnumMap<>(DriveNativeLayout.Kind.class);
            for(int i=2;i<rows.length;i++){String[] a=rows[i].split(",",-1);if(a.length!=3)return defaults();DriveNativeLayout.Kind k=DriveNativeLayout.Kind.valueOf(a[0]);if(t.containsKey(k))return defaults();t.put(k,a[1]);s.put(k,a[2]);}
            return fields.length==7?new DriveNativeDesign(fields[0],fields[1],fields[2],fields[3],fields[4],fields[5],fields[6],t,s)
                :new DriveNativeDesign(fields[0],fields[1],fields[2],fields[3],fields[4],fields[5],fields[6],fields[7],fields[8],fields[9],fields[10],fields[11],fields[12],t,s);
        }catch(RuntimeException invalid){return defaults();}
    }
    static final class Resolved {
        final String mode,wall,gauge,font,clock,rpmFace,technicalFace,vehicle,view,clockFormat;final int background,surface,ink,muted,accent,radius;final float textScale;final boolean dark;
        final DriveNativeDesign design;
        Resolved(DriveNativeThemeCatalog.Spec theme,DriveNativeDesign p,boolean systemDark){
            design=p;String display="theme".equals(p.display)?("automatic".equals(theme.display)?"dark-blue":theme.display):p.display;
            mode="automatic".equals(display)?(systemDark?"dark-blue":"light"):display;
            dark=!"light".equals(mode);int[] c=dark?theme.dark:theme.light;
            background="amoled".equals(mode)?0xff000000:c[0];surface="amoled".equals(mode)?0xff101010:c[1];ink=c[2];muted=c[3];
            accent=DriveNativeThemeCatalog.accent(p.accent,dark,c[4]);radius=radius(p.shape,theme.radius);
            wall="amoled".equals(mode)?"none":"theme".equals(p.wall)?theme.background:p.wall;
            gauge="theme".equals(p.gauge)?theme.gauge:p.gauge;font=p.font;
            clock=p.clock;rpmFace="theme".equals(p.rpmFace)?gauge:p.rpmFace;technicalFace=p.technicalFace;vehicle=p.vehicle;view=p.view;clockFormat=p.clockFormat;
            textScale="compact".equals(p.scale)?.94f:"large".equals(p.scale)?1.12f:1f;
        }
        private static int radius(String form,int fallback){return "crisp".equals(form)?8:"round".equals(form)?26:fallback;}
        int cardAccent(DriveNativeLayout.Kind k){return DriveNativeThemeCatalog.accent(design.tones.containsKey(k)?design.tones.get(k):"theme",dark,accent);}
        int cardRadius(DriveNativeLayout.Kind k){return radius(design.shapes.containsKey(k)?design.shapes.get(k):"theme",radius);}
    }
}
