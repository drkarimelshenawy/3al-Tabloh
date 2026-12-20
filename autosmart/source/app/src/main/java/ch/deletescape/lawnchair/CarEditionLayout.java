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
    public static final String BLUE = "car_edition";
    public static final String RAML = "raml";
    public static final String LINE = "line";
    public static final String PULSE = "pulse";
    public static final String GOLD_ROAD = "gold_road";
    public static final String ORBIT = "orbit";
    public static final String SIDE_A = "side_a";

    public static final String[] THEMES={BLUE,RAML,LINE,PULSE,GOLD_ROAD,ORBIT,SIDE_A};

    public static boolean isKnownTheme(String theme){
        for(String candidate:THEMES)if(candidate.equals(theme))return true;
        return false;
    }

    public static boolean isNewSkin(String theme){
        return GOLD_ROAD.equals(theme)||ORBIT.equals(theme)||SIDE_A.equals(theme);
    }

    public static int themeLabel(String theme){
        if(RAML.equals(theme))return R.string.car_theme_raml;
        if(LINE.equals(theme))return R.string.car_theme_line;
        if(PULSE.equals(theme))return R.string.car_theme_pulse;
        if(GOLD_ROAD.equals(theme))return R.string.car_theme_gold_road;
        if(ORBIT.equals(theme))return R.string.car_theme_orbit;
        if(SIDE_A.equals(theme))return R.string.car_theme_side_a;
        return R.string.car_theme_current;
    }
    static final String PULSE_PALETTE = "pulsePalette";
    static final String SELECT_THEME = "autosmart_select_theme";

    public static String activeTheme(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String selected=prefs.getString("activeTheme",BLUE);
        return isKnownTheme(selected)?selected:BLUE;
    }

    public static boolean isRaml(Context context) {
        return RAML.equals(activeTheme(context));
    }

    public static boolean isLine(Context context){return LINE.equals(activeTheme(context));}

    public static boolean isPulse(Context context){return PULSE.equals(activeTheme(context));}

    public static int pulsePalette(Context context){
        return CarPulsePalette.index(context.getSharedPreferences(PREFS,Context.MODE_PRIVATE)
                .getInt(PULSE_PALETTE,0));
    }

    private static String key(String theme, boolean landscape) {
        String orientation = landscape ? "landscape" : "portrait";
        return BLUE.equals(theme) ? orientation : theme + "." + orientation;
    }

    public static boolean requestTheme(Context context, String theme, int pulsePalette) {
        android.os.Bundle options = new android.os.Bundle();
        options.putInt(PULSE_PALETTE,CarPulsePalette.index(pulsePalette));
        android.os.Bundle result = context.getContentResolver().call(
                LauncherSettings.Settings.CONTENT_URI, SELECT_THEME, theme, options);
        return result != null && result.getBoolean(LauncherSettings.Settings.EXTRA_VALUE);
    }

    static boolean selectTheme(Context context, LauncherProvider.DatabaseHelper helper, String theme, int palette) {
        if (!isKnownTheme(theme)) return false;
        if (!BLUE.equals(theme) && !ensureThemePages(context, helper, theme)) return false;
        SharedPreferences.Editor edit=context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putString("activeTheme", theme);
        if(PULSE.equals(theme))edit.putInt(PULSE_PALETTE,CarPulsePalette.index(palette));
        return edit.commit();
    }

    private static boolean ensureThemePages(Context context, LauncherProvider.DatabaseHelper helper, String theme) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SQLiteDatabase db = helper.getWritableDatabase();
        long port = homeScreen(context, theme, false), land = homeScreen(context, theme, true);
        if (port != land && hasScreen(db, port) && hasScreen(db, land)) return true;
        db.beginTransaction();
        try {
            int rank = nextScreenRank(db);
            if (!hasScreen(db, port)) port = addThemePage(context, helper, db, rank++, false, theme);
            if (port == land || !hasScreen(db, land)) land = addThemePage(context, helper, db, rank, true, theme);
            db.setTransactionSuccessful();
        } catch (RuntimeException error) {
            Log.e("AutoSmartCar", "Could not seed theme " + theme, error);
            return false;
        } finally {
            db.endTransaction();
        }
        return prefs.edit().putLong(key(theme, false), port).putLong(key(theme, true), land).commit();
    }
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

    public static List<Tile> tiles(String theme, boolean landscape) {
        if (GOLD_ROAD.equals(theme)) return goldRoadTiles(landscape);
        if (ORBIT.equals(theme)) return orbitTiles(landscape);
        if (SIDE_A.equals(theme)) return sideATiles(landscape);
        if (PULSE.equals(theme)) return pulseTiles(landscape);
        if (LINE.equals(theme)) return lineTiles(landscape);
        if (!RAML.equals(theme)) return tiles(landscape);
        List<Tile> t = new ArrayList<>();
        t.add(new Tile(Kind.HEADER, 0, 0, 16, 2));
        Kind[] favorites = {Kind.MAPS, Kind.PHONE, Kind.MUSIC, Kind.RADIO, Kind.CAMERA,
                Kind.SETTINGS, Kind.APPS, Kind.VIDEO, Kind.APP_SHORTCUT};
        if (landscape) {
            t.add(new Tile(Kind.CLOCK, 0, 4, 3, 5));
            t.add(new Tile(Kind.WEATHER, 3, 4, 3, 5));
            t.add(new Tile(Kind.MEDIA, 0, 10, 6, 7));
            for (int i = 0; i < favorites.length; i++)
                t.add(new Tile(favorites[i], 7 + (i % 3) * 3, 4 + (i / 3) * 5, 3, 4));
            t.add(new Tile(Kind.NAVIGATION, 3, 21, 10, 3));
        } else {
            t.add(new Tile(Kind.CLOCK, 1, 2, 8, 3));
            t.add(new Tile(Kind.WEATHER, 9, 2, 6, 3));
            for (int i = 0; i < favorites.length; i++)
                t.add(new Tile(favorites[i], 2 + (i % 3) * 4, 7 + (i / 3) * 3, 4, 3));
            t.add(new Tile(Kind.MEDIA, 1, 17, 14, 3));
            t.add(new Tile(Kind.NAVIGATION, 1, 21, 14, 3));
        }
        return t;
    }

    private static List<Tile> goldRoadTiles(boolean wide){
        ArrayList<Tile> t=new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,2));
        Kind[] apps={Kind.MAPS,Kind.MUSIC,Kind.PHONE,Kind.RADIO,Kind.VIDEO,Kind.APPS};
        if(wide){
            t.add(new Tile(Kind.NAVIGATION,0,2,2,21));
            t.add(new Tile(Kind.CLOCK,2,4,4,7));
            t.add(new Tile(Kind.ROAD_STATUS,2,11,4,5));
            t.add(new Tile(Kind.MAP,11,4,5,6));
            t.add(new Tile(Kind.MEDIA,11,10,5,6));
            int[] x={2,4,6,8,10,13},w={2,2,2,2,3,3};
            for(int i=0;i<apps.length;i++)t.add(new Tile(apps[i],x[i],18,w[i],5));
        }else{
            t.add(new Tile(Kind.CLOCK,1,2,7,3));
            t.add(new Tile(Kind.ROAD_STATUS,8,2,7,3));
            t.add(new Tile(Kind.MAP,1,10,14,3));
            t.add(new Tile(Kind.MEDIA,1,13,14,3));
            for(int i=0;i<apps.length;i++)
                t.add(new Tile(apps[i],2+(i%3)*4,16+(i/3)*2,4,2));
            t.add(new Tile(Kind.NAVIGATION,1,21,14,3));
        }
        return t;
    }

    private static List<Tile> orbitTiles(boolean wide){
        ArrayList<Tile> t=new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,2));
        Kind[] apps={Kind.MAPS,Kind.PHONE,Kind.MUSIC,Kind.RADIO,Kind.MESSAGES,Kind.PODCASTS,Kind.FILES,Kind.SETTINGS};
        if(wide){
            t.add(new Tile(Kind.NAVIGATION,0,3,2,20));
            int[] x={2,5,8,11},w={3,3,3,2};
            for(int i=0;i<apps.length;i++)t.add(new Tile(apps[i],x[i%4],4+(i/4)*8,w[i%4],7));
            t.add(new Tile(Kind.MEDIA,13,4,3,7));
            t.add(new Tile(Kind.CLOCK,13,12,3,3));
            t.add(new Tile(Kind.WEATHER,13,15,3,4));
        }else{
            for(int i=0;i<apps.length;i++)t.add(new Tile(apps[i],1+(i%2)*7,3+(i/2)*3,7,3));
            t.add(new Tile(Kind.MEDIA,1,15,7,4));
            t.add(new Tile(Kind.WEATHER,8,15,7,4));
            t.add(new Tile(Kind.APPS,1,19,11,2));
            t.add(new Tile(Kind.ADD,12,19,3,2));
            t.add(new Tile(Kind.NAVIGATION,1,21,14,3));
        }
        return t;
    }

    private static List<Tile> sideATiles(boolean wide){
        ArrayList<Tile> t=new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,2));
        Kind[] apps={Kind.MAPS,Kind.PHONE,Kind.MUSIC,Kind.RADIO,Kind.CAMERA,Kind.MESSAGES,Kind.FILES,Kind.SETTINGS};
        if(wide){
            t.add(new Tile(Kind.CLOCK,1,3,4,4));
            t.add(new Tile(Kind.MEDIA,1,7,4,12));
            for(int i=0;i<apps.length;i++)t.add(new Tile(apps[i],5+(i%4)*2+(i%4>=2?1:0),5+(i/4)*7,i%4==1||i%4==3?3:2,6));
            t.add(new Tile(Kind.NAVIGATION,1,21,14,3));
        }else{
            t.add(new Tile(Kind.CLOCK,1,2,8,3));
            t.add(new Tile(Kind.WEATHER,9,2,6,3));
            for(int i=0;i<apps.length;i++)t.add(new Tile(apps[i],1+(i%2)*7,5+(i/2)*3,7,3));
            t.add(new Tile(Kind.MEDIA,1,17,14,3));
            t.add(new Tile(Kind.NAVIGATION,1,21,14,3));
        }
        return t;
    }

    private static List<Tile> pulseTiles(boolean landscape) {
        ArrayList<Tile> t=new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,2));
        Kind[] favorites={Kind.MAPS,Kind.PHONE,Kind.MUSIC,Kind.RADIO,
                Kind.MESSAGES,Kind.CAMERA,Kind.APPS,Kind.SETTINGS};
        if(landscape){
            t.add(new Tile(Kind.SPEED,0,3,6,20));
            int[] x={6,8,11,13}, widths={2,3,2,3};
            for(int i=0;i<favorites.length;i++)
                t.add(new Tile(favorites[i],x[i%4],3+(i/4)*7,widths[i%4],6));
            t.add(new Tile(Kind.MEDIA,6,17,10,5));
        }else{
            t.add(new Tile(Kind.SPEED,0,2,16,7));
            for(int i=0;i<favorites.length;i++)
                t.add(new Tile(favorites[i],1+(i%2)*7,9+(i/2)*2,7,2));
            t.add(new Tile(Kind.MEDIA,1,18,14,3));
            t.add(new Tile(Kind.NAVIGATION,1,21,14,3));
        }
        return t;
    }

    private static List<Tile> lineTiles(boolean landscape) {
        List<Tile> t=new ArrayList<>();
        t.add(new Tile(Kind.HEADER,0,0,16,2));
        if(landscape){
            t.add(new Tile(Kind.CLOCK,0,3,7,4));
            t.add(new Tile(Kind.WEATHER,0,7,7,2));
            t.add(new Tile(Kind.MEDIA,8,4,8,4));
            t.add(new Tile(Kind.MAPS,1,11,3,6));
            t.add(new Tile(Kind.PHONE,4,11,3,6));
            t.add(new Tile(Kind.MUSIC,7,11,3,6));
            t.add(new Tile(Kind.RADIO,10,11,3,6));
            t.add(new Tile(Kind.CAMERA,13,11,3,6));
            t.add(new Tile(Kind.APPS,0,20,5,3));
            t.add(new Tile(Kind.NAVIGATION,8,20,8,3));
        }else{
            t.add(new Tile(Kind.CLOCK,1,3,13,3));
            t.add(new Tile(Kind.WEATHER,1,6,13,2));
            t.add(new Tile(Kind.MAPS,1,9,4,4));
            t.add(new Tile(Kind.PHONE,6,9,4,4));
            t.add(new Tile(Kind.MUSIC,11,9,4,4));
            t.add(new Tile(Kind.RADIO,4,13,4,4));
            t.add(new Tile(Kind.CAMERA,9,13,4,4));
            t.add(new Tile(Kind.MEDIA,1,18,14,3));
            t.add(new Tile(Kind.APPS,1,21,8,3));
            t.add(new Tile(Kind.NAVIGATION,9,21,6,3));
        }
        return t;
    }
    public static long homeScreen(Context context, boolean landscape) {
        return homeScreen(context, activeTheme(context), landscape);
    }

    private static long homeScreen(Context context, String theme, boolean landscape) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getLong(key(theme, landscape), -1);
    }

    public static boolean isDashboardScreen(Context context,long screen) {
        if(screen<0)return false;
        for(String theme:THEMES)if(screen==homeScreen(context,theme,false)
                ||screen==homeScreen(context,theme,true))return true;
        return false;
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
        long portrait = homeScreen(context, BLUE, false), landscape = homeScreen(context, BLUE, true);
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
                && hasScreen(db,homeScreen(context, BLUE, false)) && hasScreen(db,homeScreen(context, BLUE, true))) {
            if(!fresh)moveLegacyIcons(context,helper,prefs);
            return BLUE.equals(activeTheme(context)) || ensureThemePages(context, helper, activeTheme(context));
        }
        long port=homeScreen(context, BLUE, false),land=homeScreen(context, BLUE, true);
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
                .putBoolean("installed",true).putBoolean("cleanDashboardV1",true).commit()
                && (BLUE.equals(activeTheme(context)) || ensureThemePages(context, helper, activeTheme(context)));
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
        return addThemePage(context, helper, db, rank, landscape, BLUE);
    }

    private static long addThemePage(Context context, LauncherProvider.DatabaseHelper helper,
                                     SQLiteDatabase db, int rank, boolean landscape, String theme) {
        long screen=insertScreen(helper,db,rank);
        for(Tile tile:tiles(theme, landscape)) {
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
