package com.altabloh.app;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import androidx.core.content.ContextCompat;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/** Keeps a single, explicitly requested APK download active when the UI is backgrounded. */
public final class AppCoreUpdateDownloadService extends Service {
    private static final String CHANNEL="tabloh-apk-transfer-v1";
    private static final int NOTIFICATION=21406;
    private static final AtomicLong IDS=new AtomicLong();
    private static volatile Lease pending;
    private Lease attached;

    static final class Lease {
        final long id=IDS.incrementAndGet();
        final CountDownLatch started=new CountDownLatch(1);
        volatile boolean active;
        volatile boolean closed;
        boolean await() throws InterruptedException {
            return started.await(5,TimeUnit.SECONDS)&&active&&!closed;
        }
    }

    static Lease request(Context context) {
        Lease lease=new Lease();
        pending=lease;
        try{
            ContextCompat.startForegroundService(context,new Intent(context,AppCoreUpdateDownloadService.class).putExtra("lease",lease.id));
        }catch(RuntimeException unavailable){
            lease.started.countDown();
            if(pending==lease)pending=null;
        }
        return lease;
    }

    static void finish(Context context,Lease lease){
        if(lease==null)return;
        lease.closed=true;
        lease.started.countDown();
        if(pending==lease){
            pending=null;
            context.stopService(new Intent(context,AppCoreUpdateDownloadService.class));
        }
    }

    @Override public IBinder onBind(Intent intent){return null;}

    @Override public int onStartCommand(Intent intent,int flags,int startId){
        Lease lease=pending;
        if(lease==null||lease.closed||intent==null||lease.id!=intent.getLongExtra("lease",-1)){
            stopSelfResult(startId);return START_NOT_STICKY;
        }
        attached=lease;
        try{
            boolean ar="ar".equals(java.util.Locale.getDefault().getLanguage());
            String title=ar?"تنزيل تحديث عَ التابلوه":"Downloading 3al-Tabloh update";
            Notification.Builder builder;
            if(Build.VERSION.SDK_INT>=26){
                NotificationManager nm=getSystemService(NotificationManager.class);
                if(nm!=null)nm.createNotificationChannel(new NotificationChannel(CHANNEL,ar?"تنزيل تحديث التطبيق":"App update download",NotificationManager.IMPORTANCE_LOW));
                builder=new Notification.Builder(this,CHANNEL);
            }else builder=new Notification.Builder(this);
            Notification notification=builder.setSmallIcon(R.drawable.tabloh_notification_small)
                .setContentTitle(title).setOngoing(true).setOnlyAlertOnce(true).setProgress(0,0,true).build();
            startForeground(NOTIFICATION,notification);
            lease.active=true;
        }catch(RuntimeException unavailable){stopSelfResult(startId);}
        finally{lease.started.countDown();}
        return START_NOT_STICKY;
    }

    @Override public void onTimeout(int startId,int fgsType){
        if(attached!=null)attached.closed=true;
        stopSelfResult(startId);
    }

    @Override public void onDestroy(){
        if(attached!=null){attached.closed=true;attached.started.countDown();}
        super.onDestroy();
    }
}
