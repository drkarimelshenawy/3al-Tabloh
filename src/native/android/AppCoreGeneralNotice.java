package com.altabloh.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Map;

/** The capable receiver is the sole display owner for data-only general AppCore notices. */
final class AppCoreGeneralNotice {
    static final String CHANNEL="tabloh-alerts-v1";
    private static final String ACTION="com.altabloh.app.APPCORE_GENERAL_NOTICE";
    private static final int ID=826;
    private static final String TAG_PREFIX="appcore-general-v2:";
    static synchronized void receive(Context c,Map<String,String> data){
        AppCoreGeneralNoticePolicy.Notice notice=AppCoreGeneralNoticePolicy.parse(data);
        if(notice==null||!AppCoreManagedNotifications.allowed(c))return;
        SharedPreferences ledger=c.getSharedPreferences("appcore_general_notice_v2",Context.MODE_PRIVATE);
        long now=System.currentTimeMillis();
        Map<String,?> recorded=ledger.getAll();
        Object previous=recorded.get(notice.id);
        if(previous instanceof Long&&AppCoreGeneralNoticePolicy.seen((Long)previous,now))return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm==null)return;
        try{
            if(Build.VERSION.SDK_INT>=26){
                NotificationChannel channel=nm.getNotificationChannel(CHANNEL);
                if(channel==null){
                    channel=new NotificationChannel(CHANNEL,"التنبيهات / Alerts",NotificationManager.IMPORTANCE_HIGH);
                    channel.enableVibration(true);
                    channel.setDescription("3al-Tabloh · التنبيهات / Alerts");
                    nm.createNotificationChannel(channel);
                    channel=nm.getNotificationChannel(CHANNEL);
                }
                if(channel==null||channel.getImportance()==NotificationManager.IMPORTANCE_NONE)return;
            }
            Intent intent=new Intent(c,MainActivity.class).setAction(ACTION)
                .setData(Uri.parse("appcore-notice://altabloh/"+notice.id))
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
            if(notice.route!=null)intent.putExtra("tabloh_notification_route",notice.route);
            PendingIntent tap=PendingIntent.getActivity(c,ID,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            NotificationCompat.Builder card=new NotificationCompat.Builder(c,CHANNEL)
                .setSmallIcon(R.drawable.tabloh_notification_small)
                .setContentTitle(notice.title).setContentText(notice.body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(notice.body))
                .setOnlyAlertOnce(true).setAutoCancel(true).setContentIntent(tap);
            if(!AppCoreManagedNotifications.allowed(c))return;
            nm.notify(TAG_PREFIX+notice.id,ID,AppCoreNotificationArtwork.apply(c,card).build());
            // Ordering matters: if OS post fails, a legitimate retry must not be suppressed.
            SharedPreferences.Editor done=ledger.edit().putLong(notice.id,now);
            for(String expired:AppCoreGeneralNoticePolicy.discard(recorded,notice.id,now))done.remove(expired);
            done.commit();
        }catch(RuntimeException ignored){/* Stable tag replaces the same still-visible card if storage/post is interrupted. */}
    }
}
