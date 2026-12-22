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
        try{new DriveNativeLayout(Arrays.asList(card(DriveNativeLayout.Kind.MAP,0,0,2,2),card(DriveNativeLayout.Kind.MAP,2,0,2,2)));}catch(IllegalArgumentException e){bad=true;}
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
        check(DriveNativeLiveState.qaLayoutEditor("com.altabloh.app.driveqa",true),"QA editor permits confirmed parked layout test");
        check(!DriveNativeLiveState.qaLayoutEditor("com.altabloh.app.driveqa",false),"QA requires explicit confirmation");
        check(!DriveNativeLiveState.qaLayoutEditor("com.altabloh.app",true),"production cannot bypass live guard");
        check(!DriveNativeLiveState.qaLayoutEditor("com.altabloh.app.driveqa.other",true),"exact QA package only");
        for(boolean wide:new boolean[]{false,true}){
            DriveNativeLayout start=DriveNativeLayout.defaults(wide);
            DriveNativeLayout.Card clock=start.find(DriveNativeLayout.Kind.CLOCK),speed=start.find(DriveNativeLayout.Kind.SPEED);
            DriveNativeLayout swapped=start.swap(clock.kind,speed.kind);
            check(swapped.find(clock.kind).x==speed.x&&swapped.find(clock.kind).y==speed.y&&swapped.find(clock.kind).w==speed.w&&swapped.find(clock.kind).h==speed.h,"swap inherits occupied slot");
            check(swapped.find(speed.kind).x==clock.x&&swapped.find(speed.kind).y==clock.y,"swap preserves both cards");
            check(start.encode().equals(swapped.swap(clock.kind,speed.kind).encode()),"swap reverses without mutation");
            check(DriveNativeLayout.decode(swapped.encode(),wide).encode().equals(swapped.encode()),"saved swapped layout restored");
            DriveNativeLayout drag=start.moveOrSwap(card(clock.kind,speed.x,speed.y,clock.w,clock.h));
            check(drag.find(clock.kind).x==speed.x&&drag.find(clock.kind).y==speed.y,"drag to occupied card swaps");
            DriveNativeLayout empty=start.remove(clock.kind);
            check(empty.add(clock.kind).find(clock.kind)!=null,"removed widget available again");
            check(start.place(card(clock.kind,clock.x,clock.y,1,1))==start,"minimum survives save");
            check(start.swap(clock.kind,null)==start,"invalid swap preserves layout");
        }
        System.out.println("PASS: "+checks+" Drive Native model checks");
    }
}
