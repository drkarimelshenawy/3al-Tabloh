package com.altabloh.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.crashlytics.FirebaseCrashlytics;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.perf.FirebasePerformance;
import com.google.firebase.perf.metrics.Trace;

@CapacitorPlugin(name="TablohAppCore", permissions={@Permission(alias="notifications",strings={Manifest.permission.POST_NOTIFICATIONS})})
public class TablohAppCorePlugin extends Plugin {
    private SharedPreferences prefs() { return getContext().getSharedPreferences("appcore_diagnostics_v1",Context.MODE_PRIVATE); }
    private boolean correctProject() { return "appcore-2026".equals(FirebaseApp.getInstance().getOptions().getProjectId()); }
    @PluginMethod public void diagnosticsStatus(PluginCall call) {
        JSObject out=new JSObject(); out.put("enabled",prefs().getBoolean("enabled",false)); call.resolve(out);
    }
    @PluginMethod public void diagnostics(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null || !Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try {
            if(!correctProject() || !prefs().edit().putBoolean("enabled",enabled).commit()) throw new IllegalStateException();
            FirebaseAnalytics.getInstance(getContext()).setAnalyticsCollectionEnabled(enabled);
            FirebaseCrashlytics.getInstance().setCrashlyticsCollectionEnabled(enabled);
            FirebasePerformance.getInstance().setPerformanceCollectionEnabled(enabled);
            JSObject out=new JSObject();out.put("enabled",enabled);call.resolve(out);
        } catch(Exception ex) {
            prefs().edit().putBoolean("enabled",false).commit();
            try{FirebaseAnalytics.getInstance(getContext()).setAnalyticsCollectionEnabled(false);}catch(Exception ignored){}
            try{FirebaseCrashlytics.getInstance().setCrashlyticsCollectionEnabled(false);}catch(Exception ignored){}
            try{FirebasePerformance.getInstance().setPerformanceCollectionEnabled(false);}catch(Exception ignored){}
            call.reject("Diagnostics unavailable");
        }
    }
    private boolean notificationAllowed() {return Build.VERSION.SDK_INT<33 || ContextCompat.checkSelfPermission(getContext(),Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;}
    @PluginMethod public void testNotifications(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null||!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        if(enabled&&!notificationAllowed()){requestPermissionForAlias("notifications",call,"notificationPermission");return;}
        subscribe(call,enabled);
    }
    @PermissionCallback private void notificationPermission(PluginCall call){if(notificationAllowed())subscribe(call,true);else call.reject("Permission denied");}
    private void subscribe(PluginCall call,boolean enable){
        try{
            if(!correctProject())throw new IllegalStateException();
            FirebaseMessaging messaging=FirebaseMessaging.getInstance();
            Trace trace=null;
            if(prefs().getBoolean("enabled",false))try{trace=FirebasePerformance.getInstance().newTrace("appcore_test_topic_request");trace.start();}catch(Exception ignored){}
            final Trace measured=trace;
            (enable?messaging.subscribeToTopic("altabloh_test"):messaging.unsubscribeFromTopic("altabloh_test")).addOnCompleteListener(task->{
                if(measured!=null)try{measured.stop();}catch(Exception ignored){}
                if(task.isSuccessful()){JSObject out=new JSObject();out.put("subscribed",enable);call.resolve(out);}else call.reject("FCM request failed");
            });
        }catch(Exception ex){call.reject("FCM unavailable");}
    }
    @PluginMethod public void checkAttestation(PluginCall call) {
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try{AppCoreRegistry.checkAttestation(getContext(),result->{JSObject out=new JSObject();out.put("result",result);call.resolve(out);});}catch(Exception ex){call.reject("App Check unavailable");}
    }
    @PluginMethod public void registryHeartbeat(PluginCall call) {
        try { AppCoreRegistry.heartbeat(getContext(),androidVersion());call.resolve(); }catch(Exception ex){call.reject("Registration unavailable");}
    }
    private int androidVersion() throws Exception {
        android.content.pm.PackageInfo info=getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0);
        long v=android.os.Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
        if(v<1||v>2100000000L)throw new IllegalStateException();return (int)v;
    }
    @PluginMethod public void registryStatus(PluginCall call) {
        JSObject out=new JSObject();out.put("enabled",AppCoreRegistry.enabled(getContext()));out.put("deletePending",AppCoreRegistry.deletionPending(getContext()));call.resolve(out);
    }
    @PluginMethod public void registryConsent(PluginCall call) {
        Boolean enabled=call.getBoolean("enabled");
        if(enabled==null||!Boolean.TRUE.equals(call.getBoolean("confirm"))){call.reject("Confirmation required");return;}
        try{AppCoreRegistry.consent(getContext(),enabled,androidVersion(),result->{JSObject out=new JSObject();out.put("result",result);call.resolve(out);});}catch(Exception ex){call.reject("Registration unavailable");}
    }
}
