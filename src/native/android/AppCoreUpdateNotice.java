package com.altabloh.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.Source;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.lang.ref.WeakReference;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/** Data-only update notices reuse the existing release policy and installer. One scoped retry on transient failure; no periodic work or automatic installation. */
public final class AppCoreUpdateNotice extends FirebaseMessagingService {
    private static final String CHANNEL="tabloh-updates-v1",TAG="appcore-update-v2";
    private static final int ID=824;
    static final String ACTION="com.altabloh.app.APPCORE_UPDATE_NOTICE";
    private static WeakReference<TablohAppCorePlugin> bridge=new WeakReference<>(null);
    private static boolean foreground;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("appcore_update_notice_v2",Context.MODE_PRIVATE);}
    private static NotificationManager manager(Context c){return (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);}
    private static boolean consent(Context c){return AppCoreManagedNotifications.allowed(c);}
    private static long installed(Context c) throws Exception {
        PackageInfo p=c.getPackageManager().getPackageInfo(c.getPackageName(),0);
        return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;
    }
    private static boolean published(Context c,int code) throws Exception {
        if(!"appcore-2026".equals(FirebaseApp.getInstance().getOptions().getProjectId()))return false;
        DocumentSnapshot d=Tasks.await(FirebaseFirestore.getInstance().collection("simpleReleases")
            .document("altabloh_android_production").get(Source.SERVER),5,TimeUnit.SECONDS);
        return AppCoreUpdateNoticePolicy.available(d.getData(),code,installed(c),System.currentTimeMillis());
    }
    static synchronized void lifecycle(TablohAppCorePlugin plugin,boolean resumed){
        if(resumed){bridge=new WeakReference<>(plugin);foreground=true;}
        else if(bridge.get()==plugin){foreground=false;bridge.clear();}
        if(resumed)signal();
    }
    private static void signal(){
        new Handler(Looper.getMainLooper()).post(()->{
            TablohAppCorePlugin plugin;
            synchronized(AppCoreUpdateNotice.class){plugin=foreground?bridge.get():null;}
            if(plugin!=null)plugin.signalUpdateNotice();
        });
    }
    static synchronized void clear(Context c){
        prefs(c).edit().remove("pending").remove("active").commit();
        NotificationManager nm=manager(c);if(nm!=null)nm.cancel(TAG,ID);
    }
    static void language(Context c,String value){
        if("ar".equals(value)||"en".equals(value))prefs(c).edit().putString("language",value).apply();
    }
    private static int candidate(Context c){
        SharedPreferences p=prefs(c);return Math.max(p.getInt("pending",0),p.getInt("active",0));
    }
    /** Server-only verification again on tap/resume; unavailable network is not approval. */
    static int read(Context c,boolean consume){
        int code;
        synchronized(AppCoreUpdateNotice.class){
            if(!consent(c)){clear(c);return 0;}
            code=candidate(c);
        }
        if(code==0)return 0;
        try{
            if(code<=installed(c)){synchronized(AppCoreUpdateNotice.class){if(candidate(c)==code)clear(c);}return 0;}
            boolean valid=published(c,code);
            synchronized(AppCoreUpdateNotice.class){
                if(candidate(c)!=code)return 0;
                if(!valid||!consent(c)){clear(c);return 0;}
                if(consume){
                    if(!foreground)return 0;
                    if(!prefs(c).edit().remove("pending").remove("active").commit())return 0;
                    NotificationManager nm=manager(c);if(nm!=null)nm.cancel(TAG,ID);
                }
                return code;
            }
        }catch(Exception unavailable){return 0;}
    }
    private static final long RETRY_TTL_MS=5L*60*1000;
    @Override public void onNewToken(@NonNull String token){
        Context c=getApplicationContext();
        try{
            long version=installed(c);
            if(version>0&&version<=2100000000)AppCoreManagedNotifications.request(c,(int)version,null);
        }catch(Exception ignored){/* Foreground heartbeat remains available. */}
    }
    @Override public void onMessageReceived(RemoteMessage message){
        if(AppCoreGeneralNoticePolicy.TYPE.equals(message.getData().get("type"))){
            // Mixed notification+data envelopes belong to Firebase's legacy display path.
            if(message.getNotification()==null)AppCoreGeneralNotice.receive(getApplicationContext(),message.getData());
            return;
        }
        if(AppCoreFuelPriceNotice.TYPE.equals(message.getData().get("type"))){
            Context c=getApplicationContext();
            if(AppCoreFuelPriceNotice.receive(c,message.getData(),!"en".equals(prefs(c).getString("language","ar")))){
                new Handler(Looper.getMainLooper()).post(()->{
                    TablohAppCorePlugin plugin;
                    synchronized(AppCoreUpdateNotice.class){plugin=foreground?bridge.get():null;}
                    if(plugin!=null)plugin.signalFuelPrices();
                });
            }
            return;
        }
        if(!AppCoreUpdateNoticePolicy.TYPE.equals(message.getData().get("type"))){super.onMessageReceived(message);return;}
        Context c=getApplicationContext();
        try{
            if(!consent(c)){clear(c);return;}
            int code=AppCoreUpdateNoticePolicy.noticeCode(message.getData(),installed(c));
            if(code==0)return;
            long receivedAt=System.currentTimeMillis();
            if(!deliver(c,code,receivedAt))scheduleRetry(c,code,receivedAt);
        }catch(Exception ignored){/* Do not use unverified payloads. */}
    }
    private static void scheduleRetry(Context c,int code,long receivedAt){
        OneTimeWorkRequest retry=new OneTimeWorkRequest.Builder(NoticeRetryWorker.class)
            .setInputData(new Data.Builder().putInt("code",code).putLong("receivedAt",receivedAt).build())
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInitialDelay(10,TimeUnit.SECONDS)
            .build();
        WorkManager.getInstance(c).enqueueUniqueWork("tabloh-appcore-update-"+code,ExistingWorkPolicy.KEEP,retry);
    }
    /** A transient verification or delivery failure can schedule one bounded retry. */
    private static boolean deliver(Context c,int code,long receivedAt){
        if(!consent(c)){clear(c);return true;}
        long age=System.currentTimeMillis()-receivedAt;
        if(code<=0||receivedAt<=0||age<0||age>RETRY_TTL_MS)return true;
        final boolean available;
        try{
            if(code<=installed(c))return true;
            available=published(c,code);
        }catch(Exception unavailable){return false;}
        try {
            if(!available){
                // Reconcile existing notice against the actual policy, not an untrusted incoming build.
                read(c,false);return true;
            }
            synchronized(AppCoreUpdateNotice.class){
                if(!consent(c)){clear(c);return true;}
                SharedPreferences p=prefs(c);
                Set<String> seen=new HashSet<>(p.getStringSet("seen",new HashSet<>()));
                if(seen.contains(Integer.toString(code))||candidate(c)>code)return true;
                boolean inApp=foreground&&bridge.get()!=null;
                NotificationManager nm=manager(c);
                if(nm==null)return true;
                if(!inApp&&Build.VERSION.SDK_INT>=26){
                    if(nm.getNotificationChannel(CHANNEL)==null)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"التحديثات / Updates",NotificationManager.IMPORTANCE_DEFAULT));
                    if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE)return true;
                }
                seen.add(Integer.toString(code));
                SharedPreferences.Editor record=p.edit().putStringSet("seen",seen)
                    .putInt("pending",inApp?code:0).putInt("active",inApp?0:code);
                if(inApp){
                    if(!record.commit())return false;
                    nm.cancel(TAG,ID);
                    signal();return true;
                }
                boolean ar=!"en".equals(p.getString("language","ar"));
                Intent intent=new Intent(c,MainActivity.class).setAction(ACTION)
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,ID,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                NotificationCompat.Builder notification=new NotificationCompat.Builder(c,CHANNEL)
                    .setSmallIcon(R.drawable.tabloh_notification_small)
                    .setContentTitle(ar?"يتوفر تحديث جديد لع التابلوه":"3al-Tabloh update available")
                    .setContentText(ar?"اضغط للتحقق من التحديث وتنزيله":"Tap to check and download the update")
                    .setAutoCancel(true).setOnlyAlertOnce(true).setContentIntent(tap);
                // A failed OS post must not suppress a later delivery for this build.
                AppCoreNotificationArtwork.apply(c,notification);
                nm.notify(TAG,ID,notification.build());
                if(!record.commit())return false;
            }
        }catch(RuntimeException postingFailed){return false;}
        return true;
    }
    public static final class NoticeRetryWorker extends Worker{
        public NoticeRetryWorker(@NonNull Context c,@NonNull WorkerParameters p){super(c,p);}
        @NonNull @Override public Result doWork(){
            if(isStopped())return Result.success();
            deliver(getApplicationContext(),getInputData().getInt("code",0),getInputData().getLong("receivedAt",0));
            return Result.success();
        }
    }
}
