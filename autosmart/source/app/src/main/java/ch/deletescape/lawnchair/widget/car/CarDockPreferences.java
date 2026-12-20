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
        APP(R.string.car_choose_app,R.drawable.car_icon_apps),
        BLUETOOTH(R.string.car_line_bluetooth,R.drawable.autosmart_header_bluetooth),
        WIFI(R.string.car_line_wifi,R.drawable.autosmart_header_wifi);
        final int label,icon;
        Destination(int label,int icon){this.label=label;this.icon=icon;}
    }
    private static final Destination[] DEFAULTS={Destination.HOME,Destination.APPS,Destination.MUSIC,
            Destination.MAPS,Destination.PHONE,Destination.CAR};
    static final int SLOT_COUNT=DEFAULTS.length;
    static final int MAX_SLOTS=10;
    static final int REFERENCE_ICON=1;
    private static int clamp(int value,int min,int max){return Math.max(min,Math.min(value,max));}
    static final class Style {
        final Slot[] slots;
        int count,iconSize;
        Style(Slot[] slots,int count,int iconSize){
            this.slots=slots;this.count=clamp(count,1,MAX_SLOTS);this.iconSize=clamp(iconSize,0,2);
        }
    }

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
    static Style defaults(){
        Slot[] out=new Slot[MAX_SLOTS];
        for(int i=0;i<out.length;i++)out[i]=new Slot(i<DEFAULTS.length?DEFAULTS[i]:Destination.APPS,AUTO_ICON,"");
        return new Style(out,SLOT_COUNT,REFERENCE_ICON);
    }
    static Style defaults(Context c) {
        String theme=ch.deletescape.lawnchair.CarEditionLayout.activeTheme(c);
        if(ch.deletescape.lawnchair.CarEditionLayout.isNewSkin(theme)){
            Destination[] keys=ch.deletescape.lawnchair.CarEditionLayout.SIDE_A.equals(theme)
                    ?new Destination[]{Destination.APPS,Destination.HOME,Destination.PHONE,Destination.MUSIC}
                    :ch.deletescape.lawnchair.CarEditionLayout.GOLD_ROAD.equals(theme)
                    ?new Destination[]{Destination.HOME,Destination.MAPS,Destination.MUSIC,Destination.PHONE,Destination.APPS,Destination.SETTINGS}
                    :new Destination[]{Destination.HOME,Destination.MUSIC,Destination.PHONE,Destination.APPS,Destination.SETTINGS};
            Slot[] slots=new Slot[MAX_SLOTS];
            for(int i=0;i<slots.length;i++)slots[i]=new Slot(i<keys.length?keys[i]:Destination.APPS,AUTO_ICON,"");
            return new Style(slots,keys.length,REFERENCE_ICON);
        }
        if(ch.deletescape.lawnchair.CarEditionLayout.isPulse(c)){
            Destination[] keys={Destination.APPS,Destination.HOME,Destination.MUSIC,Destination.PHONE,Destination.SETTINGS};
            Slot[] slots=new Slot[MAX_SLOTS];
            for(int i=0;i<slots.length;i++)slots[i]=new Slot(i<keys.length?keys[i]:Destination.APPS,AUTO_ICON,"");
            return new Style(slots,keys.length,REFERENCE_ICON);
        }
        if(ch.deletescape.lawnchair.CarEditionLayout.isLine(c)){
            boolean land=c.getResources().getConfiguration().orientation==android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            Destination[] keys={Destination.SETTINGS,Destination.BLUETOOTH,Destination.WIFI};
            Slot[] slots=new Slot[MAX_SLOTS];
            for(int i=0;i<slots.length;i++)slots[i]=new Slot(i<keys.length?keys[i]:Destination.APPS,AUTO_ICON,"");
            return new Style(slots,land?3:1,REFERENCE_ICON);
        }
        if (!ch.deletescape.lawnchair.CarEditionLayout.isRaml(c)) return defaults();
        Destination[] raml = {Destination.PHONE, Destination.MUSIC, Destination.APPS,
                Destination.MAPS, Destination.SETTINGS};
        Slot[] out = new Slot[MAX_SLOTS];
        for (int i=0;i<out.length;i++) out[i]=new Slot(i<raml.length?raml[i]:Destination.APPS,AUTO_ICON,"");
        return new Style(out, raml.length, REFERENCE_ICON);
    }

    static Style read(Context c,int id){
        Style defaultStyle=defaults(c);
        Slot[] out=defaultStyle.slots;SharedPreferences p=prefs(c);
        Destination[] choices=Destination.values();
        for(int i=0;i<out.length;i++){
            String k=id+"."+i;
            int target=p.getInt(k+".action",out[i].destination.ordinal());
            int icon=p.getInt(k+".icon",AUTO_ICON);
            if(target<0||target>=choices.length)target=out[i].destination.ordinal();
            if(icon<0||icon>=Destination.APP.ordinal())icon=AUTO_ICON;
            out[i]=new Slot(choices[target],icon,p.getString(k+".component",""));
        }
        return new Style(out,p.getInt(id+".count",defaultStyle.count),p.getInt(id+".iconSize",REFERENCE_ICON));
    }
    static void save(Context c,int id,Style style){
        SharedPreferences.Editor e=prefs(c).edit()
                .putInt(id+".count",style.count).putInt(id+".iconSize",style.iconSize);
        Slot[] slots=style.slots;
        for(int i=0;i<MAX_SLOTS;i++){
            String k=id+"."+i;
            e.putInt(k+".action",slots[i].destination.ordinal())
                    .putInt(k+".icon",slots[i].icon)
                    .putString(k+".component",slots[i].component);
        }
        e.apply();
    }
    static void delete(Context c,int id){
        SharedPreferences.Editor e=prefs(c).edit().remove(id+".count").remove(id+".iconSize");
        for(int i=0;i<MAX_SLOTS;i++){
            String k=id+"."+i;
            e.remove(k+".action").remove(k+".icon").remove(k+".component");
        }
        e.apply();
    }
}
