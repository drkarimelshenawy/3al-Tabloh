package ch.deletescape.lawnchair;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Resources;

public final class CarThemeDisplaySettings {
    private static final String FILE="autosmart_car_theme_display";
    private CarThemeDisplaySettings() {}

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(FILE,Context.MODE_PRIVATE);
    }

    public static boolean showStatus(Context c){return prefs(c).getBoolean("showStatus",false);}
    public static int sideMode(Context c){return CarDisplayPolicy.mode(prefs(c).getInt("sideMode",CarDisplayPolicy.AUTO));}
    public static int manualDp(Context c){
        Resources resources=c.getResources();
        int status=resources.getIdentifier("status_bar_height","dimen","android");
        int suggested=status==0?26:Math.round(resources.getDimension(status)/resources.getDisplayMetrics().density);
        return CarDisplayPolicy.manualDp(prefs(c).getInt("manualDp",suggested));
    }

    public static void save(Context c,boolean status,int side,int dp){
        prefs(c).edit().putBoolean("showStatus",status).putInt("sideMode",CarDisplayPolicy.mode(side))
                .putInt("manualDp",CarDisplayPolicy.manualDp(dp)).apply();
    }
}
