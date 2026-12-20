package ch.deletescape.lawnchair.widget.car;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import ch.deletescape.lawnchair.R;

/** Local IDs below -1 belong only to widgets implemented by AutoSmart itself.
 *  They are not passed to the system AppWidgetManager, and use the native workspace database. */
public final class CarWidgetRegistry {
    public enum Kind {
        HEADER(AutoSmartHeaderProvider.class,R.string.autosmart_header_name),
        SPEED(CarWidgetProvider.Speed.class,R.string.car_speed),
        MAP(CarWidgetProvider.Map.class,R.string.car_map),
        MEDIA(CarWidgetProvider.Media.class,R.string.car_media),
        WEATHER(CarWidgetProvider.Weather.class,R.string.car_weather),
        NAVIGATION(CarWidgetProvider.Navigation.class,R.string.car_navigation),
        APPS(CarWidgetProvider.Apps.class,R.string.car_apps),
        MAPS(CarWidgetProvider.Maps.class,R.string.car_maps),
        MUSIC(CarWidgetProvider.Music.class,R.string.car_music),
        PHONE(CarWidgetProvider.Phone.class,R.string.car_phone),
        VIDEO(CarWidgetProvider.Video.class,R.string.car_youtube),
        SETTINGS(CarWidgetProvider.Settings.class,R.string.car_settings),
        ADD(CarWidgetProvider.Add.class,R.string.car_add),
        APP_SHORTCUT(CarWidgetProvider.AppShortcut.class,R.string.car_app_shortcut),
        CLOCK(CarWidgetProvider.Clock.class, R.string.car_raml_clock),
        CAMERA(CarWidgetProvider.Camera.class, R.string.car_raml_camera),
        RADIO(CarWidgetProvider.Radio.class, R.string.car_raml_radio),
        MESSAGES(CarWidgetProvider.Messages.class,R.string.car_pulse_messages),
        ROAD_STATUS(CarWidgetProvider.RoadStatus.class,R.string.car_gold_status),
        PODCASTS(CarWidgetProvider.Podcasts.class,R.string.car_orbit_podcasts),
        FILES(CarWidgetProvider.Files.class,R.string.car_sidea_files);
        final Class<?> provider; public final int label;
        Kind(Class<?> provider,int label){this.provider=provider;this.label=label;}
    }

    public static final Kind[] SHORTCUTS={Kind.APPS,Kind.MAPS,Kind.MUSIC,Kind.PHONE,Kind.VIDEO,Kind.SETTINGS,Kind.ADD};
    public static boolean isShortcut(Kind kind) {
        if (kind == Kind.APP_SHORTCUT || kind == Kind.CAMERA || kind == Kind.RADIO || kind == Kind.MESSAGES || kind == Kind.PODCASTS || kind == Kind.FILES) return true;
        for (Kind shortcut : SHORTCUTS) if (shortcut == kind) return true;
        return false;
    }
    private CarWidgetRegistry(){}
    public static ComponentName component(Context context,Kind kind){return new ComponentName(context,kind.provider);}
    public static Kind kind(Context context,ComponentName component){
        if(component==null||!context.getPackageName().equals(component.getPackageName()))return null;
        for(Kind k:Kind.values())if(k.provider.getName().equals(component.getClassName()))return k;
        return null;
    }
    public static boolean own(Context context,ComponentName component){return kind(context,component)!=null;}
    public static int localId(long dbId){
        if(dbId<0||dbId>Integer.MAX_VALUE-2)throw new IllegalArgumentException("widget id");
        return -2-(int)dbId;
    }
    public static boolean local(int id){return id < -1;}
    public static int[] spans(Kind kind,boolean landscape){
        switch(kind){
            case HEADER:return new int[]{16,landscape?3:2,4,1};
            case ROAD_STATUS:return new int[]{5,3,3,2};
            case CLOCK:return new int[]{4,3,2,1};
            case SPEED:return new int[]{landscape?5:16,landscape?16:6,3,3};
            case MAP:return new int[]{landscape?5:16,landscape?16:5,3,3};
            case MEDIA:return new int[]{landscape?5:8,landscape?9:3,3,2};
            case WEATHER:return new int[]{landscape?5:8,landscape?7:3,3,2};
            case NAVIGATION:return landscape?new int[]{1,21,1,3}:new int[]{16,3,4,1};
            default:return new int[]{landscape?2:4,landscape?5:2,1,1};
        }
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("autosmart_car_widgets",Context.MODE_PRIVATE);}
    public static String assignedApp(Context c,int id){return prefs(c).getString("app."+id,"");}
    public static void assignApp(Context c,int id,String component){prefs(c).edit().putString("app."+id,component).apply();}
    public static void delete(Context c,int id){
        prefs(c).edit().remove("app."+id).apply();
        HeaderPreferences.delete(c,id);
        CarDockPreferences.delete(c,id);
    }
}
