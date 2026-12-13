package com.altabloh.app;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** User-started location foreground service. Local storage only; no boot autostart. */
public class TablohTripService extends Service implements LocationListener {
    static volatile boolean alive=false;
    static final Object LOCK = new Object();
    static final String CHANNEL="tabloh-trips-v1";
    static final int NOTICE=7312;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private LocationManager locations;
    private JSONObject state;
    private Location previous, lastGoodFix;
    private final TripFixWindow fixWindow = new TripFixWindow();
    private long lastTick;
    // Keep GPS stream continuity separate from the displacement anchor, which can remain
    // unchanged across frequent usable fixes while the vehicle crawls or is stationary.
    static final class TripFixWindow {
        private static final long MAX_AGE_NS=15_000_000_000L, MAX_GAP_NS=60_000_000_000L;
        private long notBeforeNs, lastGoodNs;
        void reset(long startNs){notBeforeNs=startNs;lastGoodNs=0L;}
        boolean accepts(long fixNs,long nowNs){
            return fixNs>0L&&fixNs>=notBeforeNs&&fixNs>lastGoodNs&&fixNs<=nowNs&&nowNs-fixNs<=MAX_AGE_NS;
        }
        boolean reseed(long fixNs){return lastGoodNs==0L||fixNs-lastGoodNs>MAX_GAP_NS;}
        void observed(long fixNs){lastGoodNs=fixNs;}
    }
    private void resetFixes(){
        previous=null;lastGoodFix=null;fixWindow.reset(SystemClock.elapsedRealtimeNanos());
    }
    private boolean running;
    static File directory(Context c){File d=new File(c.getFilesDir(),"tracked-trips");d.mkdirs();return d;}
    static JSONObject read(Context c){
        synchronized(LOCK){try(FileInputStream in=new AtomicFile(new File(directory(c),"active.json")).openRead()){
            ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[4096];int n;
            while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>8*1024*1024)throw new IOException("trip-too-large");}
            return new JSONObject(out.toString("UTF-8"));
        }catch(FileNotFoundException missing){return new JSONObject();}catch(Exception e){JSONObject error=new JSONObject();try{error.put("error","trip-storage-unreadable");}catch(Exception ignored){}return error;}}
    }
    static void write(Context c,String name,JSONObject value)throws IOException{
        synchronized(LOCK){AtomicFile file=new AtomicFile(new File(directory(c),name));FileOutputStream out=null;
            try{out=file.startWrite();out.write(value.toString().getBytes(StandardCharsets.UTF_8));file.finishWrite(out);}
            catch(IOException e){if(out!=null)file.failWrite(out);throw e;}}
    }
    private static File pointsFile(Context c,String id)throws IOException{
        if(id==null||!id.matches("[a-f0-9-]{36}"))throw new IOException("invalid-trip-id");return new File(directory(c),"points-"+id+".ndjson");
    }
    private static JSONObject readTripRecord(Context c,String id)throws Exception {
        if (id==null||!id.matches("[a-f0-9-]{36}")) throw new IOException("invalid-trip-id");
        synchronized (LOCK) {
            try (FileInputStream in=new AtomicFile(new File(directory(c),"trip-"+id+".json")).openRead()) {
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                byte[] b=new byte[4096]; int n;
                while ((n=in.read(b))!=-1) {out.write(b,0,n);if(out.size()>8*1024*1024)throw new IOException("trip-size-limit");}
                return new JSONObject(out.toString("UTF-8"));
            }
        }
    }

    // The active record is the durable finish intent. Rebuild a missing history
    // file only from that completed record, never replace existing history.
    private static void ensureFinishedHistory(Context c,JSONObject active)throws Exception {
        if(!"finished".equals(active.optString("phase")))return;
        synchronized(LOCK){
            String id=active.optString("id"),vehicle=active.optString("vehicleId");
            long start=active.optLong("startedAt",-1),end=active.optLong("endedAt",-1),updated=active.optLong("updatedAt",-1);
            if(!id.matches("[a-f0-9-]{36}")||vehicle.isEmpty()||vehicle.length()>150||start<=0||end<=start||updated<end||active.has("error"))
                throw new IOException("trip-finish-unverified");
            File target=new File(directory(c),"trip-"+id+".json");
            boolean exists=target.exists()||new File(target.getPath()+".bak").exists()||new File(target.getPath()+".new").exists();
            if(exists){
                JSONObject existing=readTripRecord(c,id);
                if(!id.equals(existing.optString("id"))||!vehicle.equals(existing.optString("vehicleId"))
                        ||!"finished".equals(existing.optString("phase"))||existing.has("error")
                        ||existing.optLong("startedAt",-1)!=start||existing.optLong("endedAt",-1)!=end)
                    throw new IOException("trip-finish-conflict");
                return; // Preserve metadata edits and the existing history record.
            }
            // The route is a separate immutable journal after finish. Never invent
            // missing route points or mark missing route data as complete.
            if(!active.has("points")&&active.optInt("pointCount")>0&&!pointsFile(c,id).isFile())
                throw new IOException("route-journal-missing");
            write(c,target.getName(),active);
            JSONObject verified=readTripRecord(c,id);
            if(!id.equals(verified.optString("id"))||!vehicle.equals(verified.optString("vehicleId"))||verified.optLong("endedAt",-1)!=end)
                throw new IOException("trip-finish-unconfirmed");
        }
    }

    static JSONObject statusRecord(Context c)throws Exception{
        synchronized(LOCK){
            JSONObject value=read(c);
            if("finished".equals(value.optString("phase")))ensureFinishedHistory(c,value);
            if(!alive){
                if("running".equals(value.optString("phase"))){
                    value.put("phase","paused").put("interrupted",true);
                    write(c,"active.json",value);
                }
            }
            return value;
        }
    }

    private static String metadataText(String value,int limit,boolean multiline)throws IOException {
        if(value==null||value.length()>limit)throw new IOException("invalid-trip-metadata");
        for(int i=0;i<value.length();i++){
            char ch=value.charAt(i);
            if((ch<32||ch==127)&&!(multiline&&(ch=='\n'||ch=='\r'||ch=='\t')))throw new IOException("invalid-trip-metadata");
        }
        return value.trim();
    }

    // Modify only the existing finished record, never the active service or GPS journal.
    static JSONObject editTripMetadata(Context c,String id,String vehicleId,long expected,String purpose,String category,String notes)throws Exception {
        if(id==null||!id.matches("[a-f0-9-]{36}")||vehicleId==null||vehicleId.isEmpty()||vehicleId.length()>150
                ||expected<0||expected>=9007199254740991L
                ||!java.util.Arrays.asList("","personal","work","commute","errand","maintenance","other","custom").contains(purpose))
            throw new IOException("invalid-trip-metadata");
        String label=metadataText(category,60,false),text=metadataText(notes,400,true);
        if(("custom".equals(purpose)&&label.isEmpty())||(!"custom".equals(purpose)&&!label.isEmpty()))
            throw new IOException("invalid-trip-metadata");
        synchronized (LOCK) {
            JSONObject active=read(c);
            if(active.has("error")||"running".equals(active.optString("phase"))||"paused".equals(active.optString("phase")))
                throw new IOException("active-trip-locked");
            JSONObject row=readTripRecord(c,id);
            if(!id.equals(row.optString("id"))||!vehicleId.equals(row.optString("vehicleId"))||
                    !"finished".equals(row.optString("phase"))||row.has("error")||
                    row.optLong("updatedAt",-1)!=expected)
                throw new IOException("trip-metadata-conflict");
            long updated=Math.max(System.currentTimeMillis(),expected+1);
            row.put("purpose",purpose).put("categoryLabel",label).put("notes",text).put("updatedAt",updated);
            if(row.toString().getBytes(StandardCharsets.UTF_8).length>8*1024*1024)throw new IOException("trip-size-limit");
            write(c,"trip-"+id+".json",row);
            return new JSONObject().put("id",id).put("vehicleId",vehicleId).put("updatedAt",updated)
                    .put("purpose",purpose).put("categoryLabel",label).put("notes",text);
        }
    }

    static JSONObject fullTrip(Context c,String id)throws Exception{
        if(id==null||!id.matches("[a-f0-9-]{36}"))throw new IOException("invalid-trip-id");
        JSONObject row=readTripRecord(c,id);
        if(!row.has("points")){
            JSONArray points=new JSONArray();File file=pointsFile(c,id);if(!file.exists()&&row.optInt("pointCount")>0)throw new IOException("route-journal-missing");
            if(file.exists())try(BufferedReader reader=new BufferedReader(new InputStreamReader(new FileInputStream(file),StandardCharsets.UTF_8))){String line;while((line=reader.readLine())!=null){if(points.length()>=20000||line.length()>1024)throw new IOException("route-size-limit");points.put(new JSONObject(line));}}
            row.put("points",points);row.put("pointCount",points.length());
        }
        return row;
    }
    private void preparePointJournal()throws Exception{
        if(state.optString("id").isEmpty())return;
        File target=pointsFile(this,state.getString("id"));
        if(state.has("points")){
            JSONArray old=state.getJSONArray("points");if(old.length()>20000)throw new IOException("route-size-limit");
            AtomicFile file=new AtomicFile(target);FileOutputStream out=null;
            try{out=file.startWrite();for(int i=0;i<old.length();i++)out.write((old.getJSONObject(i).toString()+"\n").getBytes(StandardCharsets.UTF_8));file.finishWrite(out);}
            catch(Exception e){if(out!=null)file.failWrite(out);throw e;}
            state.put("pointCount",old.length());state.remove("points");write(this,"active.json",state);
        }else if(target.exists()){
            int count=0,bad=0;ByteArrayOutputStream valid=new ByteArrayOutputStream();
            if(target.length()>8*1024*1024)throw new IOException("route-size-limit");
            try(BufferedReader reader=new BufferedReader(new InputStreamReader(new FileInputStream(target),StandardCharsets.UTF_8))){String line;while((line=reader.readLine())!=null){if(count+bad>=20000||line.length()>1024)throw new IOException("route-size-limit");try{JSONObject point=new JSONObject(line);double lat=point.getDouble("lat"),lon=point.getDouble("lon");if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw new JSONException("invalid-point");valid.write((point.toString()+"\n").getBytes(StandardCharsets.UTF_8));count++;}catch(JSONException corrupt){bad++;}}}
            if(bad>0){
                File backup=new File(directory(this),target.getName()+".recovery-"+System.currentTimeMillis());
                try(FileInputStream in=new FileInputStream(target);FileOutputStream out=new FileOutputStream(backup)){byte[] chunk=new byte[4096];int n;while((n=in.read(chunk))!=-1)out.write(chunk,0,n);out.getFD().sync();}
                AtomicFile repaired=new AtomicFile(target);FileOutputStream out=null;try{out=repaired.startWrite();out.write(valid.toByteArray());repaired.finishWrite(out);}catch(Exception error){if(out!=null)repaired.failWrite(out);throw error;}
                state.put("routeRecovered",true);state.put("routeTruncated",true);state.put("quarantinedPointLines",state.optInt("quarantinedPointLines")+bad);
            }
            state.put("pointCount",count);
        }
    }
    private void appendPoint(JSONObject point)throws Exception{
        int count=state.optInt("pointCount");if(count>=20000){state.put("routeTruncated",true);return;}
        try(FileOutputStream out=new FileOutputStream(pointsFile(this,state.getString("id")),true)){out.write((point.toString()+"\n").getBytes(StandardCharsets.UTF_8));out.getFD().sync();}
        state.put("pointCount",count+1);
    }
    static JSONArray history(Context c)throws Exception{
        if(!alive)statusRecord(c);
        JSONArray rows=new JSONArray();File[] files=directory(c).listFiles((d,n)->n.startsWith("trip-")&&n.endsWith(".json"));
        if(files==null)return rows;
        java.util.Arrays.sort(files,(a,b)->Long.compare(b.lastModified(),a.lastModified()));
        for(int i=0;i<Math.min(files.length,1000);i++)try{
            String filename=files[i].getName(),id=filename.substring(5,filename.length()-5);
            JSONObject row=readTripRecord(c,id);JSONArray points=row.optJSONArray("points");row.put("pointCount",points==null?row.optInt("pointCount"):points.length());row.remove("points");rows.put(row);
        }catch(Exception unreadable){rows.put(new JSONObject().put("unavailable",true).put("file",files[i].getName()));}
        return rows;
    }
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){super.onCreate();alive=true;locations=(LocationManager)getSystemService(LOCATION_SERVICE);
        NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Trips / الرحلات",NotificationManager.IMPORTANCE_LOW));
        state=read(this);try{if("finished".equals(state.optString("phase")))ensureFinishedHistory(this,state);else preparePointJournal();
            if(!"finished".equals(state.optString("phase"))&&!state.optString("id").isEmpty()&&"trip-storage-unreadable".equals(state.optString("error")))state.remove("error");
        }catch(Exception error){try{state.put("error","trip-storage-unreadable");}catch(Exception ignored){}}lastTick=SystemClock.elapsedRealtime();
    }
    private final Runnable heartbeat=new Runnable(){public void run(){
        if(!running)return;try{accountTime();persist();notifyState();}catch(Exception e){fail("storage-failed");}handler.postDelayed(this,5000);
    }};
    private void accountTime()throws JSONException{
        long now=SystemClock.elapsedRealtime();
        if("running".equals(state.optString("phase")))state.put("durationMs",state.optLong("durationMs")+Math.max(0,now-lastTick));
        lastTick=now;
    }
    private void persist()throws Exception{state.put("updatedAt",System.currentTimeMillis());write(this,"active.json",state);}
    private PendingIntent action(String command){
        Intent i=new Intent(this,TablohTripService.class).setAction(command);
        return PendingIntent.getService(this,command.hashCode(),i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private Notification notification(){
        Intent launch=getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent content=PendingIntent.getActivity(this,NOTICE,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        boolean paused="paused".equals(state.optString("phase"));
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        return builder.setSmallIcon(R.drawable.tabloh_notification_small)
            .setContentTitle(paused?"Trip paused / الرحلة متوقفة مؤقتًا":"Trip active / رحلة نشطة")
            .setContentText(state.optString("vehicleLabel")+" · "+Math.round(state.optDouble("distanceM")/100)/10.0+" km")
            .setContentIntent(content).setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null,paused?"Resume / استئناف":"Pause / توقف مؤقت",action(paused?"resume":"pause")).build())
            .addAction(new Notification.Action.Builder(null,"Finish / إنهاء",action("finish")).build()).build();
    }
    private void notifyState(){((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(NOTICE,notification());}
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        String command=intent==null?"recover":intent.getAction();
        if("trip-storage-unreadable".equals(state.optString("error"))){stopSelf();return START_NOT_STICKY;}
        try{
            if("finishAutomatic".equals(command)){
                long requested=intent.getLongExtra("requestedAt",-1),now=System.currentTimeMillis();
                long at=lastGoodFix==null?-1:lastGoodFix.getElapsedRealtimeNanos(),age=SystemClock.elapsedRealtimeNanos()-at;
                if(!running||!"running".equals(state.optString("phase"))||state.has("error")
                        ||!state.optString("id").equals(intent.getStringExtra("expectedTripId"))
                        ||!state.optString("vehicleId").equals(intent.getStringExtra("vehicleId"))
                        ||requested<0||requested>now||now-requested>3000
                        ||lastGoodFix==null||at<=0||age<0||age>5_000_000_000L
                        ||!lastGoodFix.hasAccuracy()||lastGoodFix.getAccuracy()>25
                        ||!lastGoodFix.hasSpeed()||!Float.isFinite(lastGoodFix.getSpeed())
                        ||lastGoodFix.getSpeed()<0||lastGoodFix.getSpeed()>0.55f){
                    if(!running)stopSelf();
                    return START_NOT_STICKY;
                }
                command="finish";
            }
            if("start".equals(command)){
                if(running||"running".equals(state.optString("phase"))||"paused".equals(state.optString("phase"))){notifyState();return START_NOT_STICKY;}
                String vehicle=intent.getStringExtra("vehicleId");if(vehicle==null||vehicle.isEmpty()||vehicle.length()>96)throw new IllegalArgumentException("vehicle-required");
                state=new JSONObject();state.put("id",java.util.UUID.randomUUID().toString());state.put("vehicleId",vehicle);
                state.put("vehicleLabel",intent.getStringExtra("vehicleLabel"));state.put("startedAt",System.currentTimeMillis());
                state.put("durationMs",0);state.put("distanceM",0);state.put("pointCount",0);
                state.put("recordRoute",intent.getBooleanExtra("recordRoute",false));state.put("statistics",intent.getBooleanExtra("statistics",true));
                state.put("background",intent.getBooleanExtra("background",false));state.put("extraNotifications",intent.getBooleanExtra("extraNotifications",false));state.put("phase","running");
                lastTick=SystemClock.elapsedRealtime();resetFixes();
            }else if(state.optString("id").isEmpty()||"finished".equals(state.optString("phase"))){stopSelf();return START_NOT_STICKY;}
            else{
                boolean alreadyMeasuring=running&&"running".equals(state.optString("phase"));
                if(running)accountTime();else lastTick=SystemClock.elapsedRealtime();
                if("pause".equals(command)||"recover".equals(command)){state.put("phase","paused");resetFixes();}
                else if("resume".equals(command)){state.put("phase","running");if(!alreadyMeasuring)resetFixes();}
                else if("navigation".equals(command)){/* Destination metadata changes do not alter measured distance. */}
                else if("options".equals(command)){state.put("recordRoute",intent.getBooleanExtra("recordRoute",false));state.put("background",intent.getBooleanExtra("background",false));state.put("extraNotifications",intent.getBooleanExtra("extraNotifications",false));}
                else if("finish".equals(command)){
                    synchronized(LOCK){
                        state.remove("error");state.put("phase","finished");state.put("endedAt",System.currentTimeMillis());persist();
                        // If the second write fails, keep the durable finished active
                        // record for recovery; never roll it back to a paused trip.
                        try{ensureFinishedHistory(this,state);}catch(Exception incomplete){
                            running=false;locations.removeUpdates(this);handler.removeCallbacks(heartbeat);
                            stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();return START_NOT_STICKY;
                        }
                    }
                    running=false;locations.removeUpdates(this);handler.removeCallbacks(heartbeat);stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();return START_NOT_STICKY;
                }else throw new IllegalArgumentException("invalid-trip-command");
            }
            if(intent!=null&&intent.hasExtra("destinationLat")&&intent.hasExtra("destinationLon"))state.put("plannedDestination",new JSONObject().put("lat",intent.getDoubleExtra("destinationLat",0)).put("lon",intent.getDoubleExtra("destinationLon",0)));
            state.remove("error");persist();startForeground(NOTICE,notification());
            locations.removeUpdates(this);
            if("running".equals(state.optString("phase"))){
                if(!running&&previous==null)resetFixes();
                if(checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED)throw new SecurityException("precise-location-required");
                locations.requestLocationUpdates(LocationManager.GPS_PROVIDER,3000,0,this,Looper.getMainLooper());
            }
            running=true;handler.removeCallbacks(heartbeat);handler.postDelayed(heartbeat,5000);
        }catch(Exception e){fail(e instanceof SecurityException?"location-permission-required":e.getMessage());}
        return START_NOT_STICKY;
    }
    private void fail(String reason){try{state.put("phase","paused");state.put("error",reason);persist();}catch(Exception ignored){}running=false;try{locations.removeUpdates(this);}catch(Exception ignored){}handler.removeCallbacks(heartbeat);stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
    @Override public void onLocationChanged(Location point){
        if(!running||!"running".equals(state.optString("phase")))return;
        long fixNs=point.getElapsedRealtimeNanos();
        if(!fixWindow.accepts(fixNs,SystemClock.elapsedRealtimeNanos())||
            !Double.isFinite(point.getLatitude())||!Double.isFinite(point.getLongitude())||Math.abs(point.getLatitude())>90||Math.abs(point.getLongitude())>180||!point.hasAccuracy()||!Float.isFinite(point.getAccuracy())||point.getAccuracy()>50||point.getAccuracy()<0)return;
        try{
            if(fixWindow.reseed(fixNs)||previous==null||lastGoodFix==null){
                previous=new Location(point);
            }else{
                double seconds=(fixNs-previous.getElapsedRealtimeNanos())/1e9;
                double recentSeconds=(fixNs-lastGoodFix.getElapsedRealtimeNanos())/1e9;
                if(seconds<=0||recentSeconds<=0)return;
                float meters=previous.distanceTo(point), recentMeters=lastGoodFix.distanceTo(point);
                // A long-lived movement anchor must not let an implausible fresh jump bypass the speed check.
                if(meters/seconds>70||recentMeters>70*recentSeconds+lastGoodFix.getAccuracy()+point.getAccuracy())return;
                // Ignore drift within the reported uncertainty. Stops still count in duration.
                if(meters>Math.max(5,Math.max(previous.getAccuracy(),point.getAccuracy()))){
                    state.put("distanceM",state.optDouble("distanceM")+meters);previous=new Location(point);
                }
            }
            lastGoodFix=new Location(point);fixWindow.observed(fixNs);
            accountTime();
            state.put("locationAt",point.getTime());
            state.put("lastSpeedKmh",point.hasSpeed()&&Float.isFinite(point.getSpeed())&&point.getSpeed()>=0&&point.getSpeed()<=100?Math.round(point.getSpeed()*3.6):JSONObject.NULL);
            if(state.optBoolean("recordRoute")){
                appendPoint(new JSONObject().put("lat",point.getLatitude()).put("lon",point.getLongitude()).put("at",point.getTime()));
            }
            state.put("locationStatus","tracking");
            if(state.optBoolean("extraNotifications")){
                int milestone=(int)(state.optDouble("distanceM")/10000);
                if(milestone>state.optInt("notifiedMilestone")){state.put("notifiedMilestone",milestone);((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(NOTICE+1,(Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this)).setSmallIcon(R.drawable.tabloh_notification_small).setContentTitle("Trip / الرحلة").setContentText((milestone*10)+" km").setAutoCancel(true).build());}
            }
            persist();
        }catch(Exception e){fail("storage-failed");}
    }
    @Override public void onProviderDisabled(String provider){try{state.put("locationStatus","disabled");persist();}catch(Exception ignored){}}
    @Override public void onProviderEnabled(String provider){try{state.put("locationStatus","waiting");persist();}catch(Exception ignored){}}
    @Override public void onStatusChanged(String p,int status,Bundle extras){}
    @Override public void onDestroy(){alive=false;running=false;handler.removeCallbacks(heartbeat);try{locations.removeUpdates(this);if("running".equals(state.optString("phase"))){accountTime();state.put("phase","paused");state.put("interrupted",true);persist();}}catch(Exception ignored){}super.onDestroy();}
}
