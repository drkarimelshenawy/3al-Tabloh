package com.altabloh.app;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "TablohReminderQueue")
public class TablohReminderQueuePlugin extends Plugin {
    private final ExecutorService queueExecutor=Executors.newSingleThreadExecutor();
    @Override protected void handleOnDestroy(){queueExecutor.shutdown();super.handleOnDestroy();}
    @PluginMethod public void replace(PluginCall call) {queueExecutor.execute(()->replaceInternal(call));}
    private void replaceInternal(PluginCall call){
        try {
            JSArray supplied=call.getArray("jobs");
            if(supplied==null||supplied.length()>10000)throw new IllegalArgumentException("queue-capacity");
            JSONArray clean=new JSONArray();HashSet<String> keys=new HashSet<>();
            for(int i=0;i<supplied.length();i++){
                JSONObject row=supplied.getJSONObject(i);
                String key=row.getString("key"),day=row.getString("day"),kind=row.getString("kind");
                if(key.isEmpty()||key.length()>650||!keys.add(key)||TablohReminderWorker.dueAt(day)==null||
                   !("maintenance".equals(kind)||"document".equals(kind)||"driver".equals(kind)))throw new IllegalArgumentException("invalid-job");
                clean.put(new JSONObject().put("key",key).put("day",day).put("kind",kind));
            }
            synchronized(TablohReminderWorker.LOCK){
                JSONObject prior=TablohReminderWorker.delivered(getContext()),kept=new JSONObject();
                for(String key:keys)if(prior.has(key))kept.put(key,true);
                if(!TablohReminderWorker.prefs(getContext()).edit().putString("jobs",clean.toString()).putString("delivered",kept.toString())
                    .putString("lang","en".equals(call.getString("lang"))?"en":"ar").commit())throw new IllegalStateException("queue-store");
                WorkManager.getInstance(getContext()).enqueueUniquePeriodicWork(TablohReminderWorker.WORK,
                    ExistingPeriodicWorkPolicy.KEEP,new PeriodicWorkRequest.Builder(TablohReminderWorker.class,15,TimeUnit.MINUTES).build()).getResult().get(15,TimeUnit.SECONDS);
                JSObject result=new JSObject();result.put("accepted",true);result.put("pending",clean.length()-kept.length());call.resolve(result);
            }
        }catch(Exception e){call.reject("Could not persist reminder queue");}
    }
    @PluginMethod public void clear(PluginCall call){queueExecutor.execute(()->clearInternal(call));}
    private void clearInternal(PluginCall call){
        try{
            synchronized(TablohReminderWorker.LOCK){
                if(!TablohReminderWorker.prefs(getContext()).edit().clear().commit())throw new IllegalStateException("queue-clear");
                WorkManager.getInstance(getContext()).cancelUniqueWork(TablohReminderWorker.WORK).getResult().get(15,TimeUnit.SECONDS);
                TablohReminderWorker.cancelSummary(getContext());
            }
            JSObject result=new JSObject();result.put("cleared",true);call.resolve(result);
        }catch(Exception e){call.reject("Could not clear reminder queue");}
    }
    @PluginMethod public void status(PluginCall call){queueExecutor.execute(()->statusInternal(call));}
    private void statusInternal(PluginCall call){
        try{
            synchronized(TablohReminderWorker.LOCK){
                JSObject out=new JSObject();out.put("pending",TablohReminderWorker.jobs(getContext()).length()-TablohReminderWorker.delivered(getContext()).length());
                out.put("lastRun",TablohReminderWorker.prefs(getContext()).getLong("lastRun",0));call.resolve(out);
            }
        }catch(Exception e){call.reject("Could not read reminder queue");}
    }
}
