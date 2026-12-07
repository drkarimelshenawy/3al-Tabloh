package com.altabloh.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.json.JSONObject;

/** The message is a hint; the published tariff endpoint is the source of truth. */
final class AppCoreFuelPriceNotice {
    static final String TYPE="appcore_fuel_prices_v1";
    static final String CHANNEL="tabloh-fuel-prices-v1";
    static final String ROUTE="#/settings/fuel";
    static final String ACTION="com.altabloh.app.APPCORE_FUEL_PRICES";
    private static final int ID=825;
    private static final String ENDPOINT="https://appcore-poc.dr-karimelshenawy.workers.dev/api/v1/apps/altabloh/management";
    static void createChannel(Context c){
        if(Build.VERSION.SDK_INT<26)return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm!=null&&nm.getNotificationChannel(CHANNEL)==null){
            NotificationChannel channel=new NotificationChannel(CHANNEL,"أسعار الوقود / Fuel prices",NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("3al-Tabloh · Published fuel price changes");
            nm.createNotificationChannel(channel);
        }
    }
    static long candidate(Map<String,String> data){
        if(!TYPE.equals(data.get("type"))||!"altabloh".equals(data.get("projectId"))||!ROUTE.equals(data.get("route")))return 0;
        String raw=data.get("fuelRevision");if(raw==null||!raw.matches("[1-9][0-9]{0,14}"))return 0;
        try{return Long.parseLong(raw);}catch(NumberFormatException ignored){return 0;}
    }
    private static boolean published(long revision) throws Exception {
        HttpURLConnection connection=(HttpURLConnection)new URL(ENDPOINT).openConnection();
        try{
            connection.setConnectTimeout(2200);connection.setReadTimeout(2200);
            connection.setInstanceFollowRedirects(false);connection.setRequestProperty("Cache-Control","no-cache");
            if(connection.getResponseCode()!=200)return false;
            try(InputStream stream=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buffer=new byte[1024];int length;
                while((length=stream.read(buffer))!=-1){if(out.size()+length>16384)return false;out.write(buffer,0,length);}
                JSONObject document=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
                JSONObject fuel=document.optJSONObject("fuel");
                return document.optInt("schemaVersion")==1&&fuel!=null&&fuel.optLong("revision")==revision
                    &&fuel.optLong("effectiveAt",Long.MAX_VALUE)<=System.currentTimeMillis();
            }
        }finally{connection.disconnect();}
    }
    static boolean receive(Context c,Map<String,String> data,boolean ar){
        long revision=candidate(data);
        if(revision<=0||!AppCoreManagedNotifications.allowed(c))return false;
        SharedPreferences prefs=c.getSharedPreferences("appcore_fuel_price_notices_v1",Context.MODE_PRIVATE);
        if(revision<=prefs.getLong("last",0))return false;
        try{
            if(!published(revision))return false;
            synchronized(AppCoreFuelPriceNotice.class){
                if(!AppCoreManagedNotifications.allowed(c)||revision<=prefs.getLong("last",0))return false;
                NotificationManager nm=c.getSystemService(NotificationManager.class);
                if(nm==null)return true;
                createChannel(c);
                if(Build.VERSION.SDK_INT>=26&&(nm.getNotificationChannel(CHANNEL)==null||nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE))return true;
                Intent intent=new Intent(c,MainActivity.class).setAction(ACTION)
                    .putExtra("tabloh_notification_route",ROUTE).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                PendingIntent tap=PendingIntent.getActivity(c,ID,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                NotificationCompat.Builder notice=new NotificationCompat.Builder(c,CHANNEL).setSmallIcon(R.drawable.tabloh_notification_small)
                    .setContentTitle(ar?"أسعار الوقود اتحدّثت":"Fuel prices updated")
                    .setContentText(ar?"اضغط لعرض الأسعار الجديدة للبنزين والسولار والغاز":"Tap to see the new petrol, diesel and CNG prices")
                    .setOnlyAlertOnce(true).setAutoCancel(true).setContentIntent(tap);
                AppCoreNotificationArtwork.apply(c,notice);
                nm.notify(CHANNEL,ID,notice.build());
                prefs.edit().putLong("last",revision).apply();
                return true;
            }
        }catch(Exception unavailable){return false;}
    }
}
