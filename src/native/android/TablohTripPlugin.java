package com.altabloh.app;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="TablohTrip")
public class TablohTripPlugin extends Plugin {
    @PluginMethod public void status(PluginCall call){
        try{org.json.JSONObject value=TablohTripService.read(getContext());
            if(!TablohTripService.alive&&"running".equals(value.optString("phase"))){value.put("phase","paused");value.put("interrupted",true);TablohTripService.write(getContext(),"active.json",value);}
            call.resolve(new JSObject(value.toString()));}catch(Exception e){call.reject("trip-storage-unreadable");}
    }
    @PluginMethod public void history(PluginCall call){
        try{JSObject result=new JSObject();result.put("trips",TablohTripService.history(getContext()));call.resolve(result);}catch(Exception e){call.reject("trip-history-unreadable");}
    }
    @Override protected void handleOnPause(){
        org.json.JSONObject s=TablohTripService.read(getContext());
        if(TablohTripService.alive&&!s.optBoolean("background")&&"running".equals(s.optString("phase")))getContext().startService(new Intent(getContext(),TablohTripService.class).setAction("pause"));
        super.handleOnPause();
    }
    @PluginMethod public void control(PluginCall call){
        String command=call.getString("command");
        if(!java.util.Arrays.asList("start","pause","resume","finish").contains(command)){call.reject("invalid-trip-command");return;}
        if(("start".equals(command)||"resume".equals(command))&&getContext().checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){call.reject("precise-location-required");return;}
        if(Build.VERSION.SDK_INT>=33&&getContext().checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){call.reject("notification-permission-required");return;}
        Intent intent=new Intent(getContext(),TablohTripService.class).setAction(command);
        intent.putExtra("vehicleId",call.getString("vehicleId"));intent.putExtra("vehicleLabel",call.getString("vehicleLabel",""));
        intent.putExtra("background",call.getBoolean("background",false));intent.putExtra("extraNotifications",call.getBoolean("extraNotifications",false));
        intent.putExtra("recordRoute",call.getBoolean("recordRoute",false));intent.putExtra("statistics",call.getBoolean("statistics",true));
        getActivity().runOnUiThread(()->{try{if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(intent);else getContext().startService(intent);JSObject reply=new JSObject();reply.put("requested",true);call.resolve(reply);}catch(Exception e){call.reject("trip-service-start-denied");}});
    }
}
