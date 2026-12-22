package com.altabloh.app;

/** Pure freshness/edit policy. Receipt time cannot make an old sensor sample fresh. */
final class DriveNativeLiveState {
    static boolean fresh(long now,long stamp,long maxAge){
        return now>=0&&stamp>0&&stamp<=now&&now-stamp<=maxAge;
    }
    static boolean number(double n,double max){return Double.isFinite(n)&&n>=0&&n<=max;}
    // Not a speed/parked override: this enables only a non-driving design surface in the QA package.
    static boolean qaLayoutEditor(String packageName,boolean confirmedParked){
        return confirmedParked&&("com.altabloh.app.driveqa".equals(packageName)||("com.altabloh.app.driveqa.integrated".equals(packageName)||"com.altabloh.app.driveqa.visual".equals(packageName)));
    }
    static boolean editable(boolean currentGuard,boolean foreground,long now,long heartbeat,
                            double speed,long speedAt,String source){
        return ("gps".equals(source)||"obd".equals(source))&&currentGuard&&foreground&&fresh(now,heartbeat,2500)&&
               fresh(now,speedAt,"obd".equals(source)?3500:5000)&&number(speed,360)&&speed==0;
    }
}
