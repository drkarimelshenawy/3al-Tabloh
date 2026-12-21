package com.altabloh.app;

import java.util.Arrays;
import java.util.Collections;

public final class DriveNativeFoundationTest {
    private static int checks;
    private static void check(boolean ok,String message){checks++;if(!ok)throw new AssertionError(message);}
    private static DriveNativeLayout.Card card(DriveNativeLayout.Kind k,int x,int y,int w,int h){
        return new DriveNativeLayout.Card(k,x,y,w,h);
    }
    public static void main(String[] args) {
        DriveNativeLayout p=DriveNativeLayout.defaults(false),l=DriveNativeLayout.defaults(true);
        check(p.cards().size()==6&&l.cards().size()==6,"six defaults");
        check(p.cards().get(0).kind!=l.cards().get(0).kind,"distinct orientations");
        check(p.place(card(DriveNativeLayout.Kind.CLOCK,0,2,6,2))==p,"reject overlap");
        check(p.place(card(DriveNativeLayout.Kind.CLOCK,12,0,1,1))==p,"reject out of bounds");
        check(p.place(card(DriveNativeLayout.Kind.CLOCK,Integer.MAX_VALUE,0,1,1))==p,"reject overflow");
        check(p.place(card(DriveNativeLayout.Kind.CLOCK,0,0,0,2))==p,"reject zero");
        DriveNativeLayout removed=p.remove(DriveNativeLayout.Kind.CLOCK);
        check(removed.cards().size()==5&&p.cards().size()==6,"remove is immutable");
        DriveNativeLayout moved=removed.place(card(DriveNativeLayout.Kind.CLOCK,0,0,3,2));
        check(moved.cards().size()==6,"add into vacancy");
        check(moved.place(card(DriveNativeLayout.Kind.CLOCK,3,0,3,2))!=moved,"move");
        check(moved.place(card(DriveNativeLayout.Kind.CLOCK,0,0,6,2))!=moved,"resize");
        boolean bad=false;
        try{new DriveNativeLayout(Arrays.asList(card(DriveNativeLayout.Kind.MAP,0,0,1,1),card(DriveNativeLayout.Kind.MAP,1,0,1,1)));}catch(IllegalArgumentException e){bad=true;}
        check(bad,"reject duplicate");
        check(Arrays.equals(DriveNativeDisplayPolicy.safeSides(true,1,50,10,20,30,40),new int[]{50,40}),"left compensation");
        check(Arrays.equals(DriveNativeDisplayPolicy.safeSides(true,2,50,10,20,30,40),new int[]{30,50}),"right compensation");
        check(Arrays.equals(DriveNativeDisplayPolicy.safeSides(false,1,50,10,20,30,40),new int[]{30,40}),"portrait keeps safe cutout");
        check(DriveNativeDisplayPolicy.manualDp(-10)==16&&DriveNativeDisplayPolicy.manualDp(1000)==96,"clamp manual width");
        check(DriveNativeDisplayPolicy.side(99)==0,"unknown mode auto");
        check(DriveNativeLayout.decode(p.encode(),false).encode().equals(p.encode()),"portrait roundtrip");
        check(DriveNativeLayout.decode(l.encode(),true).encode().equals(l.encode()),"landscape roundtrip");
        check(DriveNativeLayout.decode("1;MAP,0,0,999,999",false).encode().equals(p.encode()),"reject malformed storage");
        check(DriveNativeLayout.decode("1;MAP,0,0,3,3;MAP,4,4,3,3",true).encode().equals(l.encode()),"reject duplicate storage");
        check(p.add(DriveNativeLayout.Kind.CLOCK)==p,"duplicate add refused");
        check(removed.add(DriveNativeLayout.Kind.CLOCK).find(DriveNativeLayout.Kind.CLOCK)!=null,"add vacancy");
        DriveNativeLayout replaced=removed.replace(DriveNativeLayout.Kind.SPEED,DriveNativeLayout.Kind.CLOCK);
        check(replaced.find(DriveNativeLayout.Kind.SPEED)==null&&replaced.find(DriveNativeLayout.Kind.CLOCK)!=null,"atomic replacement");
        check(p.replace(DriveNativeLayout.Kind.MAP,DriveNativeLayout.Kind.SPEED)==p,"duplicate replacement rejected");
        check(DriveNativeLiveState.editable(true,true,10000,9900,0,9500,"gps"),"fresh parked permits edits");
        check(!DriveNativeLiveState.editable(true,true,10000,9900,1,9500,"gps"),"moving locks edits");
        check(!DriveNativeLiveState.editable(true,true,10000,9900,0,1000,"gps"),"stale speed locks");
        check(!DriveNativeLiveState.editable(true,true,10000,7000,0,9500,"gps"),"stale heartbeat locks");
        check(!DriveNativeLiveState.editable(false,true,10000,9900,0,9500,"gps"),"original guard locks");
        check(!DriveNativeLiveState.editable(true,false,10000,9900,0,9500,"gps"),"background locks");
        check(!DriveNativeLiveState.editable(true,true,10000,9900,Double.NaN,9500,"gps"),"unknown speed locks");
        System.out.println("PASS: "+checks+" Drive Native model checks");
    }
}
