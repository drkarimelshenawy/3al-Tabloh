package com.altabloh.app;

import java.util.HashSet;
import java.util.Set;

public final class DriveNativeDesignTest {
    static int checks;
    static void check(boolean ok,String message){checks++;if(!ok)throw new AssertionError(message);}
    public static void main(String[] args){
        Set<String> identities=new HashSet<>(),faces=new HashSet<>(),keys=new HashSet<>();
        for(DriveNativeThemeCatalog.Spec s:DriveNativeThemeCatalog.ALL){
            check(identities.add(s.id),"unique themes");
            check(faces.add(s.gauge),"five different gauges");
            for(boolean wide:new boolean[]{false,true}){
                DriveNativeLayout l=s.layout(wide);
                check(l.find(DriveNativeLayout.Kind.MAP)!=null&&l.find(DriveNativeLayout.Kind.SPEED)!=null,"map and speed visible");
                check(l.encode().equals(wide?s.landscape:s.portrait),"geometry exact source");
                check(keys.add(DriveNativeDesign.layoutKey(s.id,wide)),"layout independent");
                check(keys.add(DriveNativeDesign.styleKey(s.id,wide)),"style independent");
                check(DriveNativeLayout.decode("bad",l)==l,"invalid preference returns same theme");
                DriveNativeDesign d=DriveNativeDesign.defaults().card(DriveNativeLayout.Kind.SPEED,"amber","round");
                check(d.encode().equals(DriveNativeDesign.decode(d.encode()).encode()),"card style roundtrip");
                DriveNativeDesign.Resolved p=new DriveNativeDesign.Resolved(s,d,true);
                check(p.cardRadius(DriveNativeLayout.Kind.SPEED)==26,"individual corner override");
                check(p.cardAccent(DriveNativeLayout.Kind.SPEED)!=0,"individual hue available");
                check(DriveNativeDesign.defaults().tones.isEmpty(),"no mutation of defaults");
                DriveNativeDesign.Resolved light=new DriveNativeDesign.Resolved(s,new DriveNativeDesign("light","theme","theme","theme","theme","normal","system",null,null),false);
                check(light.background==s.light[0]&&light.accent==s.light[4],"original light palette");
                DriveNativeDesign.Resolved dark=new DriveNativeDesign.Resolved(s,new DriveNativeDesign("dark-blue","theme","theme","theme","theme","normal","system",null,null),true);
                check(dark.background==s.dark[0]&&dark.accent==s.dark[4],"original dark palette");
                DriveNativeDesign.Resolved oled=new DriveNativeDesign.Resolved(s,new DriveNativeDesign("amoled","theme","road","theme","theme","large","mono",null,null),true);
                check(oled.background==0xff000000&&"none".equals(oled.wall),"AMOLED avoids photo");
                check(oled.textScale>1&&"mono".equals(oled.font),"text settings");
            }
        }
        check(identities.size()==5&&faces.size()==5&&keys.size()==20,"featured identity count");
        check(DriveNativeDesign.decode("bad").encode().equals(DriveNativeDesign.defaults().encode()),"invalid style");
        check(DriveNativeDesign.decode("1;bad,bad,bad,bad,bad,bad,bad").encode().equals(DriveNativeDesign.defaults().encode()),"unknown style values normalized");
        System.out.println("PASS: "+checks+" Drive Native theme checks");
    }
}
