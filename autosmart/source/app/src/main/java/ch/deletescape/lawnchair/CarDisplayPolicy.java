package ch.deletescape.lawnchair;

/** Content safety is independent of fullscreen, and cannot disable the physical cutout. */
public final class CarDisplayPolicy {
    public static final int AUTO=0, RIGHT=1, LEFT=2, NO_EXTRA=3;
    public static final int MIN_MANUAL_DP=16, MAX_MANUAL_DP=96;
    private CarDisplayPolicy() {}

    public static int mode(int mode) { return mode>=AUTO&&mode<=NO_EXTRA?mode:AUTO; }
    public static int manualDp(int dp) { return Math.max(MIN_MANUAL_DP,Math.min(MAX_MANUAL_DP,dp)); }
    public static int[] safeSides(boolean landscape,int mode,int manualPx,
                                  int platformLeft,int platformRight,int cutoutLeft,int cutoutRight) {
        int left=Math.max(platformLeft,cutoutLeft),right=Math.max(platformRight,cutoutRight);
        if(landscape && mode(mode)==LEFT)left=Math.max(left,manualPx);
        if(landscape && mode(mode)==RIGHT)right=Math.max(right,manualPx);
        return new int[]{left,right};
    }
}
