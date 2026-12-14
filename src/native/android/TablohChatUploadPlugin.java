package com.altabloh.app;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

@CapacitorPlugin(name="TablohChatUpload")
public final class TablohChatUploadPlugin extends Plugin {
 private final ExecutorService executor=Executors.newSingleThreadExecutor();
 @Override protected void handleOnDestroy(){executor.shutdown();super.handleOnDestroy();}
 @PluginMethod public void stage(PluginCall call){executor.execute(()->{
  try{
   JSONObject projection=call.getObject("projection");if(projection==null)throw new IllegalArgumentException("projection");
   JSONObject data=new JSONObject().put("origin",call.getString("origin")).put("token",call.getString("token")).put("projection",projection);
   TablohChatUploadWorker.validate(getContext(),data);
   synchronized(TablohChatUploadWorker.LOCK){
    String generation=UUID.randomUUID().toString(),sealed=TablohChatUploadWorker.seal(data);
    if(!TablohChatUploadWorker.prefs(getContext()).edit().putString("generation",generation).putString("sealed",sealed).commit())throw new IllegalStateException("stage-store");
    OneTimeWorkRequest request=new OneTimeWorkRequest.Builder(TablohChatUploadWorker.class).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).setBackoffCriteria(BackoffPolicy.EXPONENTIAL,30,TimeUnit.SECONDS).build();
    WorkManager.getInstance(getContext()).enqueueUniqueWork(TablohChatUploadWorker.WORK,ExistingWorkPolicy.REPLACE,request).getResult().get(15,TimeUnit.SECONDS);
   }
   JSObject result=new JSObject();result.put("accepted",true);call.resolve(result);
  }catch(Exception e){call.reject("Could not stage private chat upload");}
 });}
 @PluginMethod public void clear(PluginCall call){executor.execute(()->{
  try{
   synchronized(TablohChatUploadWorker.LOCK){
    if(!TablohChatUploadWorker.prefs(getContext()).edit().clear().commit())throw new IllegalStateException("queue-clear");
    WorkManager.getInstance(getContext()).cancelUniqueWork(TablohChatUploadWorker.WORK).getResult().get(15,TimeUnit.SECONDS);
   }
   JSObject result=new JSObject();result.put("cleared",true);call.resolve(result);
  }catch(Exception e){call.reject("Could not clear private chat upload");}
 });}
}
