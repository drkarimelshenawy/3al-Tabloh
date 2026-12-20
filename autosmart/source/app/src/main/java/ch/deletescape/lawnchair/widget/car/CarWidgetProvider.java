package ch.deletescape.lawnchair.widget.car;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import ch.deletescape.lawnchair.Launcher;
import ch.deletescape.lawnchair.R;

/** Registers each built-in widget with the standard Android widget picker.
 * Rich native controls are implemented by the AutoSmart host; other launchers
 * get a functional shortcut to AutoSmart rather than a fabricated dashboard. */
public abstract class CarWidgetProvider extends AppWidgetProvider {
    public static final class Speed extends CarWidgetProvider {}
    public static final class Map extends CarWidgetProvider {}
    public static final class Media extends CarWidgetProvider {}
    public static final class Weather extends CarWidgetProvider {}
    public static final class Navigation extends CarWidgetProvider {}
    public static final class Apps extends CarWidgetProvider {}
    public static final class Maps extends CarWidgetProvider {}
    public static final class Music extends CarWidgetProvider {}
    public static final class Phone extends CarWidgetProvider {}
    public static final class Video extends CarWidgetProvider {}
    public static final class Settings extends CarWidgetProvider {}
    public static final class Add extends CarWidgetProvider {}
    public static final class AppShortcut extends CarWidgetProvider {}
    public static final class Clock extends CarWidgetProvider {}
    public static final class Camera extends CarWidgetProvider {}
    public static final class Radio extends CarWidgetProvider {}
    public static final class Messages extends CarWidgetProvider {}
    public static final class RoadStatus extends CarWidgetProvider {}
    public static final class Podcasts extends CarWidgetProvider {}
    public static final class Files extends CarWidgetProvider {}

    @Override public void onUpdate(Context context,AppWidgetManager manager,int[] ids) {
        CarWidgetRegistry.Kind kind=CarWidgetRegistry.kind(context,new ComponentName(context,getClass()));
        if(kind==null)return;
        for(int id:ids){
            RemoteViews views=new RemoteViews(context.getPackageName(),R.layout.car_widget_external);
            views.setTextViewText(R.id.car_widget_title,context.getString(kind.label));
            views.setOnClickPendingIntent(R.id.car_widget_external,
                    PendingIntent.getActivity(context,id,new Intent(context,Launcher.class)
                        .setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                        PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
            manager.updateAppWidget(id,views);
        }
    }
    @Override public void onDeleted(Context context,int[] ids){
        for(int id:ids)CarWidgetRegistry.delete(context,id);
    }
}
