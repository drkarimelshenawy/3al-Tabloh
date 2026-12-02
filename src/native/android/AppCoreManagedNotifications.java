package com.altabloh.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/** Consent-bound general and current-version topics. No notification sending here. */
final class AppCoreManagedNotifications {
    private static final ExecutorService EXEC=Executors.newSingleThreadExecutor();
    private static final AtomicBoolean BUSY=new AtomicBoolean();
    private static final AtomicLong GENERATION=new AtomicLong();
    private static volatile long lastAttempt=-3600000L,lastSuccess=-3600000L;
    private static volatile int lastVersion=0;
    private static volatile String status="idle";
    interface Callback {void done(String state);}
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("appcore_notifications_v2",Context.MODE_PRIVATE);}
    static boolean enabled(Context c){return prefs(c).getBoolean("enabled",false);}
    static String status(){return status;}
    static boolean allowed(Context c){
        return (Build.VERSION.SDK_INT<33||ContextCompat.checkSelfPermission(c,Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)
            && NotificationManagerCompat.from(c).areNotificationsEnabled();
    }
    private static Set<String> tracked(Context c){
        Set<String> out=new HashSet<>();
        for(String topic:prefs(c).getStringSet("tracked",new HashSet<>()))if(AppCoreNotificationTopics.valid(topic))out.add(topic);
        return out;
    }
    private static void persist(Context c,Set<String> topics){
        if(!prefs(c).edit().putStringSet("tracked",new HashSet<>(topics)).commit())throw new IllegalStateException("Topic storage failed");
    }
    private static void done(Callback cb,String value){if(cb!=null)new Handler(Looper.getMainLooper()).post(()->cb.done(value));}
    static void request(Context context,boolean enable,int version,Callback cb){
        Context c=context.getApplicationContext();
        if(enable&&!allowed(c)){done(cb,"permission_denied");return;}
        if(!prefs(c).edit().putBoolean("enabled",enable).commit()){done(cb,"storage_failed");return;}
        if(!enable)AppCoreUpdateNotice.clear(c);
        GENERATION.incrementAndGet();lastSuccess=-3600000L;
        start(c,version,true,cb);
    }
    static void heartbeat(Context context,int version){
        Context c=context.getApplicationContext();
        if(!allowed(c))AppCoreUpdateNotice.clear(c);
        if(enabled(c)&&!allowed(c)){
            if(!prefs(c).edit().putBoolean("enabled",false).commit())return;
            GENERATION.incrementAndGet();lastSuccess=-3600000L;
        }
        if(!enabled(c)&&tracked(c).isEmpty()&&!AppCoreDirectPush.pending(c))return;
        start(c,version,false,null);
    }
    private static void start(Context c,int version,boolean force,Callback cb){
        long now=SystemClock.elapsedRealtime();
        if(!force&&version==lastVersion&&(now-lastAttempt<300000L||now-lastSuccess<3660000L))return;
        if(!BUSY.compareAndSet(false,true)){done(cb,"pending");return;}
        lastAttempt=now;lastVersion=version;long ticket=GENERATION.get();
        EXEC.execute(()->{
            String result="pending";
            try{
                if(!"appcore-2026".equals(FirebaseApp.getInstance().getOptions().getProjectId()))throw new IllegalStateException("Wrong Firebase project");
                boolean want=enabled(c)&&allowed(c);
                Set<String> desired=AppCoreNotificationTopics.desired(want,version),known=tracked(c);
                FirebaseMessaging messaging=FirebaseMessaging.getInstance();
                boolean directOk=true;
                if(!want){messaging.setAutoInitEnabled(false);try{AppCoreDirectPush.remove(c);}catch(Exception pending){directOk=false;}}
                for(String topic:AppCoreNotificationTopics.obsolete(known,desired)){
                    Tasks.await(messaging.unsubscribeFromTopic(topic),20,TimeUnit.SECONDS);
                    known.remove(topic);persist(c,known);
                }
                if(want&&GENERATION.get()==ticket&&enabled(c)&&allowed(c)){
                    messaging.setAutoInitEnabled(true);
                    for(String topic:desired){
                        if(GENERATION.get()!=ticket||!enabled(c)||!allowed(c))break;
                        // Persist before asking FCM: even an uncertain subscribe can later be removed.
                        known.add(topic);persist(c,known);
                        Tasks.await(messaging.subscribeToTopic(topic),20,TimeUnit.SECONDS);
                    }
                }
                if(want&&GENERATION.get()==ticket&&enabled(c)&&allowed(c)){
                    try{AppCoreDirectPush.register(c,version);}catch(Exception pending){directOk=false;}
                }
                if(directOk&&GENERATION.get()==ticket&&want==(enabled(c)&&allowed(c))){
                    lastSuccess=SystemClock.elapsedRealtime();result=want?"accepted":"removed";
                }
            }catch(Exception ignored){result="pending";}
            finally{
                status=result;lastAttempt=SystemClock.elapsedRealtime();BUSY.set(false);done(cb,result);
                if(GENERATION.get()!=ticket)start(c,version,true,null);
            }
        });
    }
}
