package com.altabloh.app;

/** Keep physical safe insets even when system bars are hidden. */
final class DriveNativeDisplayPolicy {
    static final int AUTO=0, LEFT=1, RIGHT=2;
    static int side(int value) { return value == LEFT || value == RIGHT ? value : AUTO; }
    static int manualDp(int value) { return Math.max(16, Math.min(96, value)); }
    static int[] safeSides(boolean landscape, int mode, int extraPx, int left, int right,
                           int cutoutLeft, int cutoutRight) {
        int l=Math.max(0,Math.max(left,cutoutLeft)), r=Math.max(0,Math.max(right,cutoutRight));
        if (landscape && side(mode)==LEFT) l=Math.max(l,extraPx);
        if (landscape && side(mode)==RIGHT) r=Math.max(r,extraPx);
        return new int[]{l,r};
    }
}
