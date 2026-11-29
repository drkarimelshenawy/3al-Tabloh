package com.altabloh.app;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.graphics.BitmapFactory;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.text.ParsePosition;
import java.util.Date;
import java.util.Locale;

public class TablohReminderWorker extends Worker {
    static final Object LOCK=new Object();
    static final String WORK="tabloh-reminder-queue-v1",CHANNEL="tabloh-reminder-summary";
    static final int SUMMARY=2000000042;
    public TablohReminderWorker(@NonNull Context context,@NonNull WorkerParameters parameters){super(context,parameters);}
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("tabloh-reminder-queue-v1",Context.MODE_PRIVATE);}
    static JSONArray jobs(Context c)throws Exception{return new JSONArray(prefs(c).getString("jobs","[]"));}
    static JSONObject delivered(Context c)throws Exception{return new JSONObject(prefs(c).getString("delivered","{}"));}
    static Date dueAt(String day){
        if(day==null||!day.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return null;
        SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd HH:mm",Locale.US);f.setLenient(false);
        String value=day+" 09:00";ParsePosition p=new ParsePosition(0);Date date=f.parse(value,p);
        return date!=null&&p.getIndex()==value.length()&&f.format(date).equals(value)?date:null;
    }
    static void cancelSummary(Context c){NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);if(nm!=null)nm.cancel(SUMMARY);}
    @NonNull @Override public Result doWork(){
        Context c=getApplicationContext();
        synchronized(LOCK){
            try{
                JSONArray rows=jobs(c),due=new JSONArray();JSONObject done=delivered(c);long now=System.currentTimeMillis();
                for(int i=0;i<rows.length();i++){
                    JSONObject row=rows.getJSONObject(i);String key=row.getString("key");Date date=dueAt(row.getString("day"));
                    if(!done.has(key)&&date!=null&&date.getTime()<=now)due.put(key);
                }
                int count=due.length();
                if(count==0){prefs(c).edit().putLong("lastRun",now).apply();return Result.success();}
                NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
                if(nm==null||(Build.VERSION.SDK_INT>=24&&!nm.areNotificationsEnabled())){prefs(c).edit().putLong("lastRun",now).apply();return Result.success();}
                if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED){prefs(c).edit().putLong("lastRun",now).apply();return Result.success();}
                if(Build.VERSION.SDK_INT>=26){
                    nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Vehicle reminders / تذكيرات المركبات",NotificationManager.IMPORTANCE_DEFAULT));
                    if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE){prefs(c).edit().putLong("lastRun",now).apply();return Result.success();}
                }
                boolean en="en".equals(prefs(c).getString("lang","ar"));
                String route="#/settings/notifications";
                java.util.HashSet<String> dueKeys=new java.util.HashSet<>();for(int j=0;j<due.length();j++)dueKeys.add(due.getString(j));
                String kind=null;boolean mixed=false;
                for(int i=0;i<rows.length();i++){JSONObject row=rows.getJSONObject(i);String key=row.getString("key");if(!dueKeys.contains(key))continue;String next=row.optString("kind");if(kind==null)kind=next;else if(!kind.equals(next))mixed=true;}
                if(!mixed){if("maintenance".equals(kind))route="#/maintenance";else if("driver".equals(kind))route="#/settings/drivers";else if("document".equals(kind))route="#/cars";}
                Intent intent=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("tabloh_notification_route",route);
                PendingIntent pending=PendingIntent.getActivity(c,SUMMARY,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
                b.setSmallIcon(R.drawable.tabloh_notification_small).setLargeIcon(BitmapFactory.decodeResource(c.getResources(),R.drawable.brand_splash_logo)).setColor(0xFFF49A28).setContentTitle(en?"AlTabloh reminders":"تذكيرات ع التابلوه")
                    .setContentText(en?count+" due reminders. Open app to review.":"عدد التذكيرات المستحقة: "+count+"، افتح التطبيق للمراجعة.")
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(pending).setAutoCancel(true).setOnlyAlertOnce(false);
                b.setStyle(new Notification.BigTextStyle().bigText(en?count+" due reminders. Open app to review.":"عدد التذكيرات المستحقة: "+count+"، افتح التطبيق للمراجعة."));
                nm.notify(SUMMARY,b.build());
                for(int i=0;i<due.length();i++)done.put(due.getString(i),true);
                if(!prefs(c).edit().putString("delivered",done.toString()).putLong("lastRun",now).commit())return Result.retry();
                return Result.success();
            }catch(Exception e){return Result.retry();}
        }
    }
}
