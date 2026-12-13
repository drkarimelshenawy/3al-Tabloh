package com.altabloh.app;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="TablohTrip")
public class TablohTripPlugin extends Plugin {
    @PluginMethod public void openBatterySettings(PluginCall call){
        try{getActivity().startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));call.resolve();}catch(Exception e){call.reject("battery-settings-unavailable");}
    }
    @PluginMethod public void status(PluginCall call){
        try{org.json.JSONObject value=TablohTripService.statusRecord(getContext());
            org.json.JSONArray points=value.optJSONArray("points");if(points!=null)value.put("pointCount",points.length());value.remove("points");call.resolve(new JSObject(value.toString()));}catch(Exception e){call.reject("trip-storage-unreadable");}
    }
    @PluginMethod public void trip(PluginCall call){
        String id=call.getString("id","");if(!id.matches("[a-f0-9-]{36}")){call.reject("invalid-trip-id");return;}
        try{call.resolve(new JSObject(TablohTripService.fullTrip(getContext(),id).toString()));}catch(Exception e){call.reject("trip-unavailable");}
    }
    @PluginMethod public void editTripMetadata(PluginCall call) {
        Object input=call.getData().opt("expectedUpdatedAt");
        if(!(input instanceof Number)){call.reject("invalid-trip-metadata");return;}
        double number=((Number)input).doubleValue();long expected=((Number)input).longValue();
        if(!Double.isFinite(number)||number!=(double)expected||expected<0||expected>=9007199254740991L){
            call.reject("invalid-trip-metadata");return;
        }
        try{
            org.json.JSONObject result=TablohTripService.editTripMetadata(getContext(),call.getString("id"),call.getString("vehicleId"),expected,
                    call.getString("purpose"),call.getString("categoryLabel",""),call.getString("notes",""));
            call.resolve(new JSObject(result.toString()));
        }catch(Exception failure){
            String reason=failure.getMessage();
            call.reject("active-trip-locked".equals(reason)||"trip-metadata-conflict".equals(reason)||"invalid-trip-metadata".equals(reason)
                    ? reason : "trip-metadata-unavailable");
        }
    }
    @PluginMethod public void history(PluginCall call){
        try{JSObject result=new JSObject();result.put("trips",TablohTripService.history(getContext()));call.resolve(result);}catch(Exception e){call.reject("trip-history-unreadable");}
    }
    @Override protected void handleOnPause(){
        org.json.JSONObject s=TablohTripService.read(getContext());
        if(TablohTripService.alive&&!s.optBoolean("background")&&"running".equals(s.optString("phase")))try{getContext().startService(new Intent(getContext(),TablohTripService.class).setAction("pause"));}catch(Exception denied){getContext().stopService(new Intent(getContext(),TablohTripService.class));}
        super.handleOnPause();
    }
    @PluginMethod public void control(PluginCall call){
        String command=call.getString("command");
        if(!java.util.Arrays.asList("start","pause","resume","finish","finishAutomatic","options","navigation").contains(command)){call.reject("invalid-trip-command");return;}
        if(("start".equals(command)||"resume".equals(command))&&getContext().checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED){call.reject("precise-location-required");return;}
        if(("start".equals(command)||"resume".equals(command))&&Build.VERSION.SDK_INT>=33&&getContext().checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){call.reject("notification-permission-required");return;}
        if("start".equals(command)){
            try{
                org.json.JSONObject saved=TablohTripService.statusRecord(getContext());
                if(saved.has("error")){call.reject("trip-storage-unreadable");return;}
                String phase=saved.optString("phase");
                if("running".equals(phase)||"paused".equals(phase)){call.reject("trip-already-active");return;}
            }catch(Exception incomplete){call.reject("trip-storage-unreadable");return;}
        }
        Intent intent=new Intent(getContext(),TablohTripService.class).setAction(command);
        if("finishAutomatic".equals(command)){
            String id=call.getString("expectedTripId",""),vehicle=call.getString("vehicleId","");
            Long requested=call.getLong("requestedAt");long now=System.currentTimeMillis();
            if(!TablohTripService.alive||!id.matches("[a-f0-9-]{36}")||vehicle.isEmpty()||vehicle.length()>96||requested==null||requested>now||requested<now-3000){call.reject("automatic-finish-unavailable");return;}
            intent.putExtra("expectedTripId",id);intent.putExtra("requestedAt",requested.longValue());
        }
        Double lat=call.getDouble("destinationLat"),lon=call.getDouble("destinationLon");
        if(lat!=null&&lon!=null&&Double.isFinite(lat)&&Double.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){intent.putExtra("destinationLat",lat.doubleValue());intent.putExtra("destinationLon",lon.doubleValue());}
        intent.putExtra("vehicleId",call.getString("vehicleId"));intent.putExtra("vehicleLabel",call.getString("vehicleLabel",""));
        intent.putExtra("background",call.getBoolean("background",false));intent.putExtra("extraNotifications",call.getBoolean("extraNotifications",false));
        intent.putExtra("recordRoute",call.getBoolean("recordRoute",false));intent.putExtra("statistics",call.getBoolean("statistics",true));
        getActivity().runOnUiThread(()->{try{if("finishAutomatic".equals(command)){if(!TablohTripService.alive){call.reject("automatic-finish-unavailable");return;}getContext().startService(intent);}else if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(intent);else getContext().startService(intent);JSObject reply=new JSObject();reply.put("requested",true);call.resolve(reply);}catch(Exception e){call.reject("trip-service-start-denied");}});
    }
}
