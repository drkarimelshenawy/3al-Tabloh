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
        System.out.println("PASS: "+checks+" Drive Native model checks");
    }
}
