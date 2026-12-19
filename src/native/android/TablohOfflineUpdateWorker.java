package com.altabloh.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** Only fetch the bounded publisher index, never a tile, search file or routing graph. */
public final class TablohOfflineUpdateWorker extends Worker {
    static final String ACTION="com.altabloh.app.REVIEW_OFFLINE_UPDATES";
    private static final String WORK="tabloh-offline-updates-v1", CHANNEL="tabloh-offline-pack-updates-v1";
    private static final int NOTICE=0x31100804, MAX_META=256*1024;
    // Publisher is an existing operator-managed data origin, independent of Geoapify.
    private static final String BACKUP_INDEX="https://raw.githubusercontent.com/drkarimelshenawy/3al-Tabloh/feat/altabloh-promax-data/offline-data/update-index.json";
    static final String INDEX="https://3al-tabloh-egypt-maps.pages.dev/offline-data/update-index.json";

    public TablohOfflineUpdateWorker(@NonNull Context context,@NonNull WorkerParameters params){super(context,params);}
    static SharedPreferences prefs(Context context){return context.getSharedPreferences(WORK,Context.MODE_PRIVATE);}
    static boolean enabled(Context context){return prefs(context).getBoolean("enabled",true);}
    static void schedule(Context context){
        if(!enabled(context))return;
        try {
            Constraints network=new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).setRequiresBatteryNotLow(true).build();
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(WORK,ExistingPeriodicWorkPolicy.KEEP,
                new PeriodicWorkRequest.Builder(TablohOfflineUpdateWorker.class,7,TimeUnit.DAYS).setConstraints(network).build());
        }catch(RuntimeException ignored){}
    }
    static void setEnabled(Context context,boolean on){
        prefs(context).edit().putBoolean("enabled",on).apply();
        if(on){schedule(context);return;}
        try{WorkManager.getInstance(context).cancelUniqueWork(WORK);}catch(RuntimeException ignored){}
        NotificationManager manager=context.getSystemService(NotificationManager.class);
        if(manager!=null)manager.cancel(NOTICE);
    }
    private static final class Pack {
        final String kind,key,id,name,sha;
        final long generation,bytes;
        final boolean installed;
        Pack(String kind,String id,String name,String sha,long bytes,boolean installed){
            this.kind=kind;this.id=id;this.name=name;this.sha=sha;this.bytes=bytes;this.installed=installed;
            int split=id.lastIndexOf('-');key=split>0?id.substring(0,split):id;
            String version=split<0?"":id.substring(split+1);generation=version.matches("20[0-9]{6}")?Long.parseLong(version):0;
        }
    }
    // Directory and presence are always read through the existing validated download stores.
    private static List<Pack> local(Context context) throws Exception {
        List<Pack> packs=new ArrayList<>();
        JSONArray maps=new JSONArray(TripPackageStore.asset(context,"tabloh-trip/catalog.json"));
        if(maps.length()>64)throw new IOException("invalid-map-catalog");
        for(int i=0;i<maps.length();i++){
            String id=maps.getString(i);
            if(!id.matches("eg-[a-z0-9]{1,4}-map-20[0-9]{6}"))continue;
            TripPackageStore s=new TripPackageStore(context,id);JSONObject m=s.metadata("balanced");
            if(s.mapOnly&&m!=null)packs.add(new Pack("map",id,s.name,m.getString("sha256"),m.getLong("bytes"),s.mapInstalled("balanced")));
        }
        for(String kind:new String[]{"search","graph"}){
            JSONArray rows=new JSONArray(TripPackageStore.asset(context,"tabloh-trip/"+kind+"-catalog.json"));
            if(rows.length()>64)throw new IOException("invalid-offline-catalog");
            for(int i=0;i<rows.length();i++){
                JSONObject row=rows.getJSONObject(i);
                if("search".equals(kind)){
                    TripSearchStore s=new TripSearchStore(context,row);
                    packs.add(new Pack(kind,s.id,s.name,s.spec.installedSha,s.spec.bytes,s.installed()));
                }else{
                    TripGraphStore s=new TripGraphStore(context,row);
                    packs.add(new Pack(kind,s.id,s.name,s.spec.installedSha,s.spec.bytes,s.installed()));
                }
            }
        }
        return packs;
    }
    static List<OfflinePackUpdateCore.Release> parse(String body) throws Exception {
        JSONObject index=new JSONObject(body);
        if(!"tabloh-offline-updates/1".equals(index.optString("schema")))throw new IOException("invalid-update-index");
        JSONArray rows=index.getJSONArray("packages");if(rows.length()>256)throw new IOException("invalid-update-count");
        List<OfflinePackUpdateCore.Release> result=new ArrayList<>();
        for(int i=0;i<rows.length();i++){
            JSONObject x=rows.getJSONObject(i);
            String target=x.getString("targetId"),key=x.getString("key"),reason=x.optString("reason","");
            if(!target.matches("[a-z0-9][a-z0-9-]{0,63}")||!target.startsWith(key+"-"))throw new IOException("invalid-update-target");
            JSONArray previous=x.optJSONArray("replaces");
            List<String> replaces=new ArrayList<>();
            if(previous!=null){if(previous.length()>32)throw new IOException("invalid-predecessors");for(int j=0;j<previous.length();j++)replaces.add(previous.getString(j));}
            result.add(new OfflinePackUpdateCore.Release(x.getString("kind"),key,x.getString("sha256"),x.optLong("generation",0),
                replaces,x.getLong("downloadBytes"),x.optBoolean("available",false),reason,target));
        }
        return result;
    }
    private static List<OfflinePackUpdateCore.Baseline> baselines(List<Pack> local) {
        Map<String,Pack> newest=new LinkedHashMap<>();
        for(Pack x:local)if(x.installed){
            final String id=x.kind+":"+x.key;Pack old=newest.get(id);
            if(old==null||x.generation>old.generation)newest.put(id,x);
        }
        List<OfflinePackUpdateCore.Baseline> result=new ArrayList<>();
        for(Pack x:newest.values())result.add(new OfflinePackUpdateCore.Baseline(x.kind,x.key,x.sha,x.generation));
        return result;
    }
    private static Pack candidate(List<Pack> local,OfflinePackUpdateCore.Release release) {
        for(Pack x:local)if(!x.installed&&x.id.equals(release.target)&&x.key.equals(release.key)&&x.kind.equals(release.kind)
            &&x.sha.equals(release.sha)&&x.bytes==release.bytes)return x;
        return null;
    }
    private static String name(List<Pack> local,OfflinePackUpdateCore.Baseline installed){
        for(Pack x:local)if(x.installed&&x.kind.equals(installed.kind)&&x.key.equals(installed.key)&&x.sha.equals(installed.sha))
            return x.name;
        return installed.key;
    }
    private static JSONArray rows(String body,List<Pack> catalog) throws Exception {
        JSONArray result=new JSONArray();
        for(OfflinePackUpdateCore.Offer offer:OfflinePackUpdateCore.compare(baselines(catalog),parse(body))){
            Pack target=candidate(catalog,offer.next);
            result.put(new JSONObject().put("key",offer.notificationKey).put("kind",offer.next.kind)
                .put("name",name(catalog,offer.old)).put("downloadBytes",offer.next.bytes)
                .put("reason",offer.next.reason==null?JSONObject.NULL:offer.next.reason)
                .put("targetId",target==null?JSONObject.NULL:target.id));
        }
        return result;
    }
    static JSONArray cached(Context context) throws Exception {
        String body=prefs(context).getString("index",null);
        return body==null?new JSONArray():rows(body,local(context));
    }
    static JSONArray selection(Context context,String key) throws Exception {
        JSONArray updates=cached(context);
        for(int i=0;i<updates.length();i++){
            JSONObject row=updates.getJSONObject(i);
            if(key!=null&&key.equals(row.getString("key"))&&!row.isNull("targetId"))return new JSONArray().put(new JSONObject()
                .put("kind",row.getString("kind")).put("id",row.getString("targetId"))
                .put("profile","map".equals(row.getString("kind"))?"balanced":""));
        }
        throw new IOException("offline-update-catalog-required");
    }

    private static String fetch(String endpoint,java.util.function.BooleanSupplier stop) throws IOException {
        HttpURLConnection c=(HttpURLConnection)new URL(endpoint).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(8000);c.setUseCaches(false);
            c.setRequestProperty("Accept","application/json");c.setRequestProperty("Accept-Encoding","identity");
            int status=c.getResponseCode();
            if(status==404||status==410)throw new FileNotFoundException("update-index-unpublished");
            if(status!=200||c.getContentLengthLong()>MAX_META)throw new IOException("offline-update-index-unavailable");
            try(InputStream input=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] block=new byte[8192];int read;
                while((read=input.read(block))!=-1){
                    if(stop.getAsBoolean()||out.size()+read>MAX_META)throw new IOException("offline-update-stopped");
                    out.write(block,0,read);
                }
                return out.toString("UTF-8");
            }
        }finally{c.disconnect();}
    }
    private static final java.util.concurrent.locks.ReentrantLock SCAN=new java.util.concurrent.locks.ReentrantLock();
    static JSONObject scan(Context context,boolean background,java.util.function.BooleanSupplier stop) throws Exception {
        if(!SCAN.tryLock())return new JSONObject().put("status","busy");
        try {
            List<Pack> catalog=local(context);
            if(baselines(catalog).isEmpty())return new JSONObject().put("status","no-installed").put("packages",new JSONArray());
            String body;try{body=fetch(INDEX,stop);}catch(FileNotFoundException missing){body=fetch(BACKUP_INDEX,stop);}
            JSONArray updates=rows(body,catalog);
            if(stop.getAsBoolean()||background&&!enabled(context))return new JSONObject().put("status","cancelled");
            prefs(context).edit().putString("index",body).putLong("checkedAt",System.currentTimeMillis()).remove("unavailable").apply();
            if(updates.length()==0){
                NotificationManager manager=context.getSystemService(NotificationManager.class);
                if(manager!=null)manager.cancel(NOTICE);
            }else if(background)notifyUpdates(context,updates);
            return new JSONObject().put("status","ready").put("packages",updates);
        }catch(FileNotFoundException unpublished){
            if(!stop.getAsBoolean())prefs(context).edit().putBoolean("unavailable",true).remove("index").apply();
            return new JSONObject().put("status","unpublished").put("packages",new JSONArray());
        }finally{SCAN.unlock();}
    }
    @NonNull @Override public Result doWork(){
        Context context=getApplicationContext();
        if(!enabled(context))return Result.success();
        try{return "busy".equals(scan(context,true,this::isStopped).optString("status"))?Result.retry():Result.success();}
        catch(Exception e){return getRunAttemptCount()<2?Result.retry():Result.success();}
    }
    private static void notifyUpdates(Context context,JSONArray updates) throws Exception {
        NotificationManager manager=context.getSystemService(NotificationManager.class);
        if(manager==null||!manager.areNotificationsEnabled()||Build.VERSION.SDK_INT>=33
            &&context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        SharedPreferences prefs=prefs(context);
        java.util.Set<String> retained=new java.util.HashSet<>(),previous=prefs.getStringSet("notified",java.util.Collections.emptySet());
        JSONObject first=null;
        for(int i=0;i<updates.length();i++){JSONObject row=updates.getJSONObject(i);String key=row.getString("key");retained.add(key);if(first==null&&!previous.contains(key))first=row;}
        if(first==null)return;
        boolean ar="ar".equals(Locale.getDefault().getLanguage());
        String title=ar?"تحديثات الخرائط بدون إنترنت":"Offline package updates";
        String bytes=java.text.NumberFormat.getNumberInstance(Locale.getDefault()).format(Math.round(first.getLong("downloadBytes")/10000.0)/100.0)+" MB";
        String note=first.isNull("reason")?(ar?"الناشر لم يوضح سبب التحديث":"No release notes provided"):first.getString("reason");
        String desc=first.getString("name")+" · "+bytes+"\n"+note+(updates.length()>1?(ar?" · وفيه حزم تانية":" · More updates available"):"");
        if(Build.VERSION.SDK_INT>=26){
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,title,NotificationManager.IMPORTANCE_LOW));
            NotificationChannel channel=manager.getNotificationChannel(CHANNEL);
            if(channel!=null&&channel.getImportance()==NotificationManager.IMPORTANCE_NONE)return;
        }
        PendingIntent intent=PendingIntent.getActivity(context,421,
            new Intent(context,MainActivity.class).setAction(ACTION).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,CHANNEL):new Notification.Builder(context);
        manager.notify(NOTICE,builder.setSmallIcon(R.drawable.tabloh_notification_small).setContentTitle(title)
            .setContentText(desc).setStyle(new Notification.BigTextStyle().bigText(desc)).setContentIntent(intent)
            .setAutoCancel(true).setOnlyAlertOnce(true).build());
        prefs.edit().putStringSet("notified",retained).apply();
    }
}
