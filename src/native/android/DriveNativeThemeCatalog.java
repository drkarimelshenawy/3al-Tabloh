package com.altabloh.app;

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
    static final String[] GAUGES=new String[]{"theme","ring","analog","digital","linear","minimal","motorcycle","dual","hud","luxury-analog","retro-analog","track-sport","pit-lane","apex-gt","light-arc","road-sport","blue-hud","pro-classic","pro-digital","pro-sport","pro-minimal","titanium","neon-pulse","crystal","egyptian-gt","classic","hybrid","sport-bar","legacy-digital"};
    static final String[] RPM_FACES=new String[]{"theme","ring","analog","digital","linear","minimal","motorcycle","dual","hud","luxury-analog","retro-analog"};
    static final String[] CLOCKS=new String[]{"digital","analog","large","minimal","luxury","sport","retro","future","dual","vehicle"};
    static final String[] VEHICLES=new String[]{"sedan","hatchback","suv","coupe","pickup","van","wagon","scooter","motorcycle","sportbike","cruiser","adventure"};
    static String[] views(String id){switch(id){
        case "sedan":return new String[]{"side","three-quarter"};
        case "hatchback":return new String[]{"side"};
        case "suv":return new String[]{"side","three-quarter"};
        case "coupe":return new String[]{"side","three-quarter"};
        case "pickup":return new String[]{"side"};
        case "van":return new String[]{"side"};
        case "wagon":return new String[]{"side"};
        case "scooter":return new String[]{"three-quarter"};
        case "motorcycle":return new String[]{"three-quarter"};
        case "sportbike":return new String[]{"three-quarter"};
        case "cruiser":return new String[]{"three-quarter"};
        case "adventure":return new String[]{"three-quarter"};
        default:return new String[]{"side"};
    }}
    static String gaugeLabel(String id,boolean ar){switch(id){
        case "track-sport":return ar?"Track Sport":"Track Sport";
        case "pit-lane":return ar?"Pit Lane":"Pit Lane";
        case "apex-gt":return ar?"Apex GT":"Apex GT";
        case "light-arc":return ar?"Light Arc":"Light Arc";
        case "road-sport":return ar?"Road Sport":"Road Sport";
        case "blue-hud":return ar?"HUD أزرق":"Blue HUD";
        case "pro-classic":return ar?"برو كلاسيكي":"Pro Classic";
        case "pro-digital":return ar?"برو رقمي":"Pro Digital";
        case "pro-sport":return ar?"برو رياضي":"Pro Sport";
        case "pro-minimal":return ar?"برو بسيط":"Pro Minimal";
        case "titanium":return ar?"تيتانيوم":"Titanium";
        case "neon-pulse":return ar?"نيون بالس":"Neon Pulse";
        case "crystal":return ar?"كريستال":"Crystal";
        case "egyptian-gt":return ar?"إيجيبت GT":"Egyptian GT";
        case "classic":return ar?"الأصلي":"Original";
        case "hybrid":return ar?"رقمي وإبرة":"Hybrid";
        case "sport-bar":return ar?"شريط رياضي":"Sport Bar";
        case "legacy-digital":return ar?"رقمي أصلي":"Original Digital";
        default:return id;
    }}
    static final Spec[] ALL={
        new Spec("obsidian","أوبسيديان","Obsidian","automatic","none","pro-classic",4,new int[]{0xff151b22,0xff26323e,0xfff4f7fa,0xffb8c9d8,0xfff1ba90},new int[]{0xffe9e1db,0xfff9f5f0,0xff142c43,0xff4c6175,0xff88432e},"1;MAP,0,0,12,7;SPEED,0,7,6,5;OBD,6,7,6,5","1;MAP,0,0,7,12;SPEED,7,0,5,6;OBD,7,6,5,6"),
        new Spec("silver-light","سيلفر لايت","Silver Light","light","none","pro-digital",10,new int[]{0xff182733,0xff243647,0xfff4f7fa,0xffb8c9d8,0xff9ad4ff},new int[]{0xffdce4eb,0xfff3f6f9,0xff142c43,0xff4c6175,0xff244b73},"1;MAP,0,0,12,7;SPEED,0,7,6,5;OBD,6,7,6,5","1;MAP,0,0,8,12;SPEED,8,0,4,6;OBD,8,6,4,6"),
        new Spec("titanium-metal","تيتانيوم","Titanium","light","none","pro-minimal",20,new int[]{0xff322b3b,0xff423747,0xfff4f7fa,0xffb8c9d8,0xffe1c3eb},new int[]{0xffdcd3d2,0xfff3ede7,0xff142c43,0xff4c6175,0xff59456b},"1;MAP,0,0,12,8;SPEED,0,8,6,4;OBD,6,8,6,4","1;MAP,0,0,12,7;SPEED,3,7,6,5;OBD,9,7,3,5"),
        new Spec("crystal","كريستال","Crystal","automatic","none","ring",26,new int[]{0xff0b2540,0xff173f58,0xfff4f7fa,0xffb8c9d8,0xff9ee8ff},new int[]{0xffdff5fc,0xfff6fdff,0xff142c43,0xff4c6175,0xff03587a},"1;MAP,0,0,12,7;SPEED,0,7,6,5;OBD,6,7,6,5","1;MAP,0,0,7,12;SPEED,7,0,5,6;OBD,7,6,5,6"),
        new Spec("egyptian-gt","إيجيبشن GT","Egyptian GT","automatic","mountain","dual",14,new int[]{0xff081d22,0xff113239,0xfff4f7fa,0xffb8c9d8,0xffffcc73},new int[]{0xfff7ecd5,0xfffffbef,0xff142c43,0xff4c6175,0xff824b0a},"1;MAP,0,0,12,7;SPEED,0,7,6,5;OBD,6,7,6,5","1;MAP,0,0,6,12;SPEED,6,0,6,6;OBD,6,6,6,6")
    };
    static Spec get(String id){for(Spec s:ALL)if(s.id.equals(id))return s;return ALL[0];}
    static boolean contains(String id){for(Spec s:ALL)if(s.id.equals(id))return true;return false;}
    static int accent(String id,boolean dark,int fallback){switch(id){
        case "ocean":return dark?0xff1676bb:0xff125d93;
        case "emerald":return dark?0xff16865c:0xff116c4a;
        case "titanium":return dark?0xff8696a5:0xff4d6578;
        case "amber":return dark?0xffbe812a:0xff85590d;
        case "red":return dark?0xffd94343:0xffa92c31;
        case "graphite":return dark?0xff697681:0xff52606e;
        case "sand":return dark?0xffa98759:0xff725629;
        default:return fallback;
    }}
}
