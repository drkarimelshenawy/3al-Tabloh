package ch.deletescape.lawnchair;

import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.util.Log;
import java.util.ArrayList;
import java.util.List;

import ch.deletescape.lawnchair.LauncherSettings.Favorites;
import ch.deletescape.lawnchair.LauncherSettings.WorkspaceScreens;
import ch.deletescape.lawnchair.widget.car.CarWidgetRegistry;
import ch.deletescape.lawnchair.widget.car.CarWidgetRegistry.Kind;

/** Seeds two normal Workspace pages once; user-created pages/items are never replaced. */
public final class CarEditionLayout {
    public static final int COLS = 16;
    public static final int ROWS = 24;
    static final String PREFS = "autosmart_car_layout";
    private CarEditionLayout() {}

    public static final class Tile {
        public final Kind kind;
        public final int x, y, w, h;
        Tile(Kind kind, int x, int y, int w, int h) {
            this.kind = kind; this.x=x; this.y=y; this.w=w; this.h=h;
        }
    }

    public static List<Tile> tiles(boolean landscape) {
        List<Tile> t = new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,landscape?3:2));
        if (landscape) {
            t.add(new Tile(Kind.NAVIGATION,0,3,1,21));
            t.add(new Tile(Kind.SPEED,1,3,5,16));
            t.add(new Tile(Kind.MAP,6,3,5,16));
            t.add(new Tile(Kind.MEDIA,11,3,5,9));
            t.add(new Tile(Kind.WEATHER,11,12,5,7));
            Kind[] shortcuts=CarWidgetRegistry.SHORTCUTS;
            for(int i=0;i<shortcuts.length;i++)
                t.add(new Tile(shortcuts[i],1+i*2,19,i==6?3:2,5));
        } else {
            t.add(new Tile(Kind.SPEED,0,2,16,6));
            t.add(new Tile(Kind.MAP,0,8,16,5));
            t.add(new Tile(Kind.MEDIA,0,13,8,3));
            t.add(new Tile(Kind.WEATHER,8,13,8,3));
            Kind[] shortcuts=CarWidgetRegistry.SHORTCUTS;
            for(int i=0;i<4;i++) t.add(new Tile(shortcuts[i],i*4,16,4,2));
            t.add(new Tile(shortcuts[4],0,18,5,2));
            t.add(new Tile(shortcuts[5],5,18,6,2));
            t.add(new Tile(shortcuts[6],11,18,5,2));
            t.add(new Tile(Kind.NAVIGATION,0,21,16,3));
        }
        return t;
    }

    public static long homeScreen(Context context, boolean landscape) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getLong(landscape?"landscape":"portrait", -1);
    }

    public static boolean isDashboardScreen(Context context,long screen) {
        return screen>=0&&(screen==homeScreen(context,false)||screen==homeScreen(context,true));
    }

    static final String ADD_PAGE = "autosmart_add_page";
    private static final String EXTRA_PREFIX = "explicit_page_";

    static boolean isExplicitPage(Context context, long id) {
        return id >= 0 && context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getBoolean(EXTRA_PREFIX + id, false);
    }

    static boolean isVisiblePage(Context context, long id, long activeDashboard) {
        return id == activeDashboard || (!isDashboardScreen(context, id) && isExplicitPage(context, id));
    }

    public static boolean addEmptyPageFromSettings(Context context) {
        android.os.Bundle result = LauncherSettings.Settings.call(context.getContentResolver(), ADD_PAGE);
        return result != null && result.getBoolean(LauncherSettings.Settings.EXTRA_VALUE);
    }

    static boolean createExplicitPage(Context context, LauncherProvider.DatabaseHelper helper) {
        if (currentHomeScreen(context) < 0) return false;
        SQLiteDatabase db = helper.getWritableDatabase();
        long page;
        db.beginTransaction();
        try {
            page = insertScreen(helper, db, nextScreenRank(db));
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean(EXTRA_PREFIX + page, true).commit();
    }

    public static long currentHomeScreen(Context context) {
        return homeScreen(context, context.getResources().getConfiguration().orientation
                == android.content.res.Configuration.ORIENTATION_LANDSCAPE);
    }

    /**
     * One-time upgrade: move icons/folders out of the dashboard, with their IDs intact.
     * Widget rows, external widgets, folder children and normal pages are untouched.
     */
    private static void moveLegacyIcons(Context context, LauncherProvider.DatabaseHelper helper,
                                        SharedPreferences prefs) {
        if (prefs.getBoolean("cleanDashboardV1",false)) return;
        long portrait = homeScreen(context,false), landscape = homeScreen(context,true);
        if (portrait < 0 || landscape < 0 || portrait == landscape) return;
        SQLiteDatabase db = helper.getWritableDatabase();
        db.beginTransaction();
        try {
            int rank=nextScreenRank(db);
            for (long home : new long[]{portrait,landscape}) {
                String selection=Favorites.CONTAINER+"=? AND "+Favorites.SCREEN+"=? AND "
                        +Favorites.ITEM_TYPE+" IN ("+Favorites.ITEM_TYPE_APPLICATION+","
                        +Favorites.ITEM_TYPE_SHORTCUT+","+Favorites.ITEM_TYPE_DEEP_SHORTCUT+","
                        +Favorites.ITEM_TYPE_FOLDER+")";
                String[] args={Long.toString(Favorites.CONTAINER_DESKTOP),Long.toString(home)};
                boolean hasIcons;
                try(Cursor cursor=db.query(Favorites.TABLE_NAME,new String[]{Favorites._ID},
                        selection,args,null,null,null,"1")) {
                    hasIcons=cursor.moveToFirst();
                }
                if(hasIcons){
                    long page=insertScreen(helper,db,rank++);
                    ContentValues values=new ContentValues();
                    values.put(Favorites.SCREEN,page);
                    db.update(Favorites.TABLE_NAME,values,selection,args);
                }
            }
            db.setTransactionSuccessful();
        } catch(RuntimeException e) {
            Log.e("AutoSmartCar","Could not move old workspace icons",e);
            return;
        } finally {
            db.endTransaction();
        }
        prefs.edit().putBoolean("cleanDashboardV1",true).apply();
    }

    private static int nextScreenRank(SQLiteDatabase db) {
        try(Cursor c=db.rawQuery("SELECT COALESCE(MAX(screenRank),-1) FROM "+WorkspaceScreens.TABLE_NAME,null)) {
            return c.moveToFirst()?c.getInt(0)+1:0;
        }
    }

    static boolean ensure(Context context, LauncherProvider.DatabaseHelper helper, boolean fresh) {
        SharedPreferences prefs=context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SQLiteDatabase db=helper.getWritableDatabase();
        if(prefs.getBoolean("installed",false)
                && hasScreen(db,homeScreen(context,false)) && hasScreen(db,homeScreen(context,true))) {
            if(!fresh)moveLegacyIcons(context,helper,prefs);
            return true;
        }
        long port=homeScreen(context,false),land=homeScreen(context,true);
        db.beginTransaction();
        try {
            int rank=nextScreenRank(db);
            if(!hasScreen(db,port))port=addPage(context,helper,db,rank++,false);
            if(!hasScreen(db,land)||port==land)land=addPage(context,helper,db,rank,true);
            db.setTransactionSuccessful();
        } catch(RuntimeException e) {
            Log.e("AutoSmartCar","Could not seed Car Edition pages",e);
            return false;
        } finally {
            db.endTransaction();
        }
        return prefs.edit().putLong("portrait",port).putLong("landscape",land)
                .putBoolean("installed",true).putBoolean("cleanDashboardV1",true).commit();
    }

    private static boolean hasScreen(SQLiteDatabase db,long screen) {
        if(screen<0)return false;
        try(Cursor c=db.query(WorkspaceScreens.TABLE_NAME,new String[]{WorkspaceScreens._ID},
                WorkspaceScreens._ID+"=?",new String[]{Long.toString(screen)},null,null,null,"1")) {
            return c.moveToFirst();
        }
    }

    private static long insertScreen(LauncherProvider.DatabaseHelper helper, SQLiteDatabase db,int rank) {
        long screen=helper.generateNewScreenId();
        ContentValues screenValues = new ContentValues();
        screenValues.put(WorkspaceScreens._ID,screen);
        screenValues.put(WorkspaceScreens.SCREEN_RANK,rank);
        if(db.insertOrThrow(WorkspaceScreens.TABLE_NAME,null,screenValues)<0)
            throw new IllegalStateException("screen");
        helper.checkId(WorkspaceScreens.TABLE_NAME,screenValues);
        return screen;
    }

    private static long addPage(Context context, LauncherProvider.DatabaseHelper helper,
                                SQLiteDatabase db,int rank, boolean landscape) {
        long screen=insertScreen(helper,db,rank);
        for(Tile tile:tiles(landscape)) {
            long id=helper.generateNewItemId();
            ContentValues row=new ContentValues();
            row.put(Favorites._ID,id);
            row.put(Favorites.ITEM_TYPE,Favorites.ITEM_TYPE_APPWIDGET);
            row.put(Favorites.APPWIDGET_ID,CarWidgetRegistry.localId(id));
            row.put(Favorites.APPWIDGET_PROVIDER,CarWidgetRegistry.component(context,tile.kind).flattenToString());
            row.put(Favorites.CONTAINER,Favorites.CONTAINER_DESKTOP);
            row.put(Favorites.SCREEN,screen);
            row.put(Favorites.CELLX,tile.x);row.put(Favorites.CELLY,tile.y);
            row.put(Favorites.SPANX,tile.w);row.put(Favorites.SPANY,tile.h);
            row.put(Favorites.PROFILE_ID,helper.getDefaultUserSerial());
            row.put(Favorites.RESTORED,LauncherAppWidgetInfo.RESTORE_COMPLETED);
            if(helper.insertAndCheck(db,row)<0) throw new IllegalStateException("widget "+tile.kind);
        }
        return screen;
    }
}
