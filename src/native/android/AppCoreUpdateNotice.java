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

/** Data-only update notices reuse the existing release policy and installer. No polling or install. */
public final class AppCoreUpdateNotice extends FirebaseMessagingService {
    private static final String CHANNEL="tabloh-updates-v1",TAG="appcore-update-v2";
    private static final int ID=824;
    static final String ACTION="com.altabloh.app.APPCORE_UPDATE_NOTICE";
    private static WeakReference<TablohAppCorePlugin> bridge=new WeakReference<>(null);
    private static boolean foreground;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("appcore_update_notice_v2",Context.MODE_PRIVATE);}
    private static NotificationManager manager(Context c){return (NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);}
    private static boolean consent(Context c){return AppCoreManagedNotifications.enabled(c)&&AppCoreManagedNotifications.allowed(c);}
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
    @Override public void onMessageReceived(RemoteMessage message){
        if(!AppCoreUpdateNoticePolicy.TYPE.equals(message.getData().get("type"))){super.onMessageReceived(message);return;}
        Context c=getApplicationContext();
        try{
            if(!consent(c)){clear(c);return;}
            int code=AppCoreUpdateNoticePolicy.noticeCode(message.getData(),installed(c));
            if(code==0)return;
            if(!published(c,code)){
                // Reconcile existing notice against the actual policy, not an untrusted incoming build.
                read(c,false);return;
            }
            synchronized(AppCoreUpdateNotice.class){
                if(!consent(c)){clear(c);return;}
                SharedPreferences p=prefs(c);
                Set<String> seen=new HashSet<>(p.getStringSet("seen",new HashSet<>()));
                if(seen.contains(Integer.toString(code))||candidate(c)>code)return;
                boolean inApp=foreground&&bridge.get()!=null;
                NotificationManager nm=manager(c);
                if(nm==null)return;
                if(!inApp&&Build.VERSION.SDK_INT>=26){
                    if(nm.getNotificationChannel(CHANNEL)==null)nm.createNotificationChannel(new NotificationChannel(CHANNEL,"التحديثات / Updates",NotificationManager.IMPORTANCE_LOW));
                    if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE)return;
                }
                seen.add(Integer.toString(code));
                if(!p.edit().putStringSet("seen",seen).putInt("pending",inApp?code:0).putInt("active",inApp?0:code).commit())return;
                nm.cancel(TAG,ID);
                if(inApp){signal();return;}
                boolean ar=!"en".equals(p.getString("language","ar"));
                Intent intent=new Intent(c,MainActivity.class).setAction(ACTION)
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,ID,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                NotificationCompat.Builder notification=new NotificationCompat.Builder(c,CHANNEL)
                    .setSmallIcon(R.drawable.tabloh_notification_small)
                    .setContentTitle(ar?"يتوفر تحديث جديد لع التابلوه":"3al-Tabloh update available")
                    .setContentText(ar?"اضغط للتحقق من التحديث وتنزيله":"Tap to check and download the update")
                    .setAutoCancel(true).setOnlyAlertOnce(true).setContentIntent(tap);
                nm.notify(TAG,ID,notification.build());
            }
        }catch(Exception ignored){/* Fail closed; no background retry or unverified download. */}
    }
}
