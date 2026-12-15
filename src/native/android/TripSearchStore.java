package com.altabloh.app;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import org.json.*;
import java.io.*;
import java.net.URL;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;

/** Only immutable, bundled manifests may install an independent offline search index. */
final class TripSearchStore {
    final String id, name, governorate;
    final long records;
    final TripDataInstaller.Spec spec;
    final File directory;
    private final Context context;
    private static final String CODES="sin js asn ba mt wad alx is suz gh fym bns mn ast shg kn lx gz mnf bh c kb dk dt kfs pts shr";
    TripSearchStore(Context context, JSONObject m) throws Exception {
        this.context=context.getApplicationContext();
        id=m.getString("id");name=m.getString("name");governorate=m.getString("governorate");records=m.getLong("records");
        if(!"tabloh-search-sqlite/1".equals(m.getString("schema"))||!"ODbL-1.0".equals(m.getString("license"))
                ||!governorate.startsWith("eg-")||!Arrays.asList(CODES.split(" ")).contains(governorate.substring(3))
                ||!id.matches(governorate+"-search-[0-9]{8}")||records<=0||records>10000000L)
            throw new IOException("invalid-search-manifest");
        JSONObject db=m.getJSONObject("database"),gz=m.getJSONObject("compressed");
        if(!"places.sqlite".equals(db.getString("name"))||!"places.sqlite.gz".equals(gz.getString("name")))
            throw new IOException("invalid-search-format");
        JSONArray chunks=m.getJSONArray("chunks");
        if(chunks.length()>2048)throw new IOException("invalid-search-parts");
        List<TripDataInstaller.Part> parts=new ArrayList<>();
        for(int i=0;i<chunks.length();i++){
            JSONObject p=chunks.getJSONObject(i);
            if(!String.format(Locale.ROOT,"places.sqlite.gz.%04d",i).equals(p.getString("file")))throw new IOException("invalid-search-part-order");
            parts.add(new TripDataInstaller.Part(p.getString("file"),p.getInt("bytes"),p.getString("sha256")));
        }
        spec=new TripDataInstaller.Spec(id,gz.getString("name"),db.getString("name"),gz.getLong("bytes"),gz.getString("sha256"),
                db.getLong("bytes"),db.getString("sha256"),parts);
        File root=new File(this.context.getNoBackupFilesDir(),"navigation-search");
        directory=new File(root,id);
        if(!directory.getCanonicalFile().equals(new File(root.getCanonicalFile(),id)))throw new IOException("invalid-search-path");
    }
    private File database() {return new File(directory,spec.installed);}
    boolean installed() {File file=database();return file.isFile()&&file.length()==spec.expanded;}
    long partial() {return Math.min(spec.bytes,new File(directory,spec.compressed+".partial").length());}
    JSONObject info() throws JSONException {
        boolean ready=installed();
        return new JSONObject().put("id",id).put("name",name).put("governorate",governorate).put("records",records)
            .put("bytes",spec.bytes).put("installedBytes",spec.expanded).put("received",ready?spec.bytes:partial()).put("installed",ready);
    }
    private static SQLiteDatabase open(File file) {
        return SQLiteDatabase.openDatabase(file.getAbsolutePath(),null,SQLiteDatabase.OPEN_READONLY|SQLiteDatabase.NO_LOCALIZED_COLLATORS);
    }
    private long count(SQLiteDatabase db,String table) throws IOException {
        try(Cursor c=db.rawQuery("SELECT count(*) FROM "+table,null)){
            if(!c.moveToFirst())throw new IOException("invalid-search-index");
            return c.getLong(0);
        }
    }
    private void validate(File file) throws Exception {
        try(SQLiteDatabase db=open(file)){
            try(Cursor c=db.rawQuery("PRAGMA quick_check",null)){
                if(!c.moveToFirst()||!"ok".equals(c.getString(0)))throw new IOException("invalid-search-database");
            }
            if(count(db,"places")!=records||count(db,"search")!=records)throw new IOException("invalid-search-records");
            try(Cursor c=db.rawQuery("SELECT p.name,p.name_en,p.address,p.category,p.lon,p.lat FROM search JOIN places p ON p.id=search.docid WHERE search MATCH ? LIMIT 1",new String[]{"\"tablohcheck\""})){c.moveToFirst();}
        }
    }
    void install(AtomicBoolean paused,boolean wifiOnly) throws Exception {
        URL base=new URL(TripPackageStore.asset(context,"tabloh-trip/maps-endpoint.txt").trim());
        TripDataInstaller.install(spec,base,directory,paused,u->TripPackageStore.connect(context,u,wifiOnly),this::validate);
    }
    synchronized void remove() throws IOException {
        for(String name:new String[]{spec.installed,spec.compressed+".partial",spec.installed+".partial"}){
            File f=TripDataInstaller.checkedFile(directory,name);
            if(f.exists()&&!f.delete())throw new IOException("search-remove-failed");
        }
        directory.delete();
    }
    static final class Hit {
        final JSONObject item;final int rank;final double distance;final String key;
        Hit(JSONObject item,int rank,double distance,String key){this.item=item;this.rank=rank;this.distance=distance;this.key=key;}
    }
    private static boolean named(Hit hit,String name){
        return TripLandmarkSearch.named(TripSearchQuery.normalize(hit.item.optString("name","")),name)
            ||TripLandmarkSearch.named(TripSearchQuery.normalize(hit.item.optString("nameEn","")),name);
    }
    static List<Hit> nearLandmarks(TripLandmarkSearch.Plan plan,List<Hit> landmarks,List<Hit> candidates)throws JSONException{
        List<TripLandmarkSearch.Anchor> anchors=new ArrayList<>();Set<String> seen=new HashSet<>();
        for(Hit hit:landmarks){
            if(!named(hit,plan.landmark)||!seen.add(hit.key))continue;
            JSONArray point=hit.item.optJSONArray("location");if(point==null)continue;
            anchors.add(new TripLandmarkSearch.Anchor(hit.item.optString("name"),point.optDouble(0),point.optDouble(1)));
            if(anchors.size()>=128)break;
        }
        List<Hit> result=new ArrayList<>();seen.clear();
        if(anchors.isEmpty())return result;
        for(Hit hit:candidates){
            if(!named(hit,plan.name)||(plan.category!=null&&!plan.category.equals(hit.item.optString("category")))||!seen.add(hit.key))continue;
            JSONArray point=hit.item.optJSONArray("location");if(point==null)continue;
            double x=point.optDouble(0),y=point.optDouble(1);
            TripLandmarkSearch.Anchor near=TripLandmarkSearch.nearest(x,y,anchors);
            if(near==null)continue;
            double distance=TripLandmarkSearch.meters(x,y,near.lon,near.lat);
            JSONObject item=new JSONObject(hit.item.toString()).put("matchQuality","nearby")
                .put("landmark",near.name).put("landmarkDistance",distance);
            result.add(new Hit(item,25,distance,hit.key));
        }
        return result;
    }
    synchronized List<Hit> search(String query,String expression,double lon,double lat) throws Exception {
        List<Hit> result=new ArrayList<>();
        if(!installed()||expression.isEmpty())return result;
        String normalized=TripSearchQuery.normalize(query);
        Set<String> seen=new HashSet<>();
        try(SQLiteDatabase db=open(database())){
         for(TripSearchQuery.Variant variant:TripSearchQuery.variants(query)){
          try(Cursor c=db.rawQuery(
                "SELECT p.name,p.name_en,p.address,p.category,p.lon,p.lat FROM search JOIN places p ON p.id=search.docid WHERE search MATCH ? ORDER BY p.id LIMIT 150",new String[]{variant.expression})){
            while(c.moveToNext()){
                String ar=c.getString(0),en=c.getString(1),address=c.getString(2),category=c.getString(3);
                double x=c.getDouble(4),y=c.getDouble(5);
                if(ar==null||ar.isEmpty()||!Double.isFinite(x)||!Double.isFinite(y)||x<24||x>37.5||y<21.5||y>33)continue;
                String a=TripSearchQuery.normalize(ar),b=TripSearchQuery.normalize(en);
                String key=a+"|"+b+"|"+x+"|"+y;
                if(!seen.add(key))continue;
                int rank=variant.quality*10+(a.equals(normalized)||b.equals(normalized)?3:a.startsWith(normalized+" ")||b.startsWith(normalized+" ")?2:1);
                double distance=Double.isFinite(lon)&&Double.isFinite(lat)?TripSearchQuery.distance(lon,lat,x,y):Double.POSITIVE_INFINITY;
                JSONObject item=new JSONObject().put("name",ar).put("nameEn",en).put("address",address).put("category",category)
                        .put("governorate",name).put("location",new JSONArray().put(x).put(y))
                        .put("distance",Double.isFinite(distance)?distance:JSONObject.NULL)
                        .put("matchQuality",variant.quality==3?"full":variant.quality==2?"variant":"partial");
                result.add(new Hit(item,rank,distance,key));
            }
          }catch(android.database.sqlite.SQLiteException unsupported){if(variant.quality==3)throw unsupported;}
         }
        }
        return result;
    }
}
