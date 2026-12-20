package ch.deletescape.lawnchair.widget.car;

import android.content.Context;
import android.content.SharedPreferences;
import ch.deletescape.lawnchair.R;

/** The dock is one widget; each slot stores its destination and icon independently. */
final class CarDockPreferences {
    static final int AUTO_ICON = -1;
    enum Destination {
        HOME(R.string.car_dock_home,R.drawable.car_icon_home),
        APPS(R.string.car_apps,R.drawable.car_icon_apps),
        MUSIC(R.string.car_music,R.drawable.car_icon_music),
        MAPS(R.string.car_maps,R.drawable.car_icon_nav),
        PHONE(R.string.car_phone,R.drawable.car_icon_phone),
        CAR(R.string.car_dock_car,R.drawable.car_icon_car),
        SETTINGS(R.string.car_settings,R.drawable.ic_setting),
        VIDEO(R.string.car_youtube,R.drawable.car_icon_youtube),
        APP(R.string.car_choose_app,R.drawable.car_icon_apps);
        final int label,icon;
        Destination(int label,int icon){this.label=label;this.icon=icon;}
    }
    private static final Destination[] DEFAULTS={Destination.HOME,Destination.APPS,Destination.MUSIC,
            Destination.MAPS,Destination.PHONE,Destination.CAR};
    static final int SLOT_COUNT=DEFAULTS.length;

    static final class Slot {
        final Destination destination;
        final int icon;
        final String component;
        Slot(Destination destination,int icon,String component){
            this.destination=destination;this.icon=icon;this.component=component;
        }
    }
    private static SharedPreferences prefs(Context c){
        return c.getSharedPreferences("autosmart_car_dock",Context.MODE_PRIVATE);
    }
    static Slot[] defaults(){
        Slot[] out=new Slot[SLOT_COUNT];
        for(int i=0;i<out.length;i++)out[i]=new Slot(DEFAULTS[i],AUTO_ICON,"");
        return out;
    }
    static Slot[] read(Context c,int id){
        Slot[] out=defaults();SharedPreferences p=prefs(c);
        Destination[] choices=Destination.values();
        for(int i=0;i<out.length;i++){
            String k=id+"."+i;
            int target=p.getInt(k+".action",out[i].destination.ordinal());
            int icon=p.getInt(k+".icon",AUTO_ICON);
            if(target<0||target>=choices.length)target=out[i].destination.ordinal();
            if(icon<0||icon>=Destination.APP.ordinal())icon=AUTO_ICON;
            out[i]=new Slot(choices[target],icon,p.getString(k+".component",""));
        }
        return out;
    }
    static void save(Context c,int id,Slot[] slots){
        SharedPreferences.Editor e=prefs(c).edit();
        for(int i=0;i<SLOT_COUNT;i++){
            String k=id+"."+i;
            e.putInt(k+".action",slots[i].destination.ordinal())
                    .putInt(k+".icon",slots[i].icon)
                    .putString(k+".component",slots[i].component);
        }
        e.apply();
    }
    static void delete(Context c,int id){
        SharedPreferences.Editor e=prefs(c).edit();
        for(int i=0;i<SLOT_COUNT;i++){
            String k=id+"."+i;
            e.remove(k+".action").remove(k+".icon").remove(k+".component");
        }
        e.apply();
    }
}
