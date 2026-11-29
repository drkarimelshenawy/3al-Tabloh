package com.altabloh.app;

import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;

/** User-controlled HOME settings. No privileged writes, no automatic role changes. */
@CapacitorPlugin(name = "TablohDrive")
public class TablohDrivePlugin extends Plugin {
    @PluginMethod
    public void status(PluginCall call) {
        Intent home = new Intent(Intent.ACTION_MAIN);
        home.addCategory(Intent.CATEGORY_HOME);
        ResolveInfo info = getContext().getPackageManager().resolveActivity(home, 0);
        String selected = info != null && info.activityInfo != null
                ? info.activityInfo.packageName : "";
        JSObject result = new JSObject();
        result.put("supported", true);
        result.put("isDefault", getContext().getPackageName().equals(selected));
        call.resolve(result);
    }

    @PluginMethod
    public void openHomeSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_HOME_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("HOME_SETTINGS_UNAVAILABLE");
        }
    }
}
