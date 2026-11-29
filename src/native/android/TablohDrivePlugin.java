package com.altabloh.app;

import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.content.pm.PackageManager;
import com.getcapacitor.JSArray;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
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
        result.put("supported", new Intent(Settings.ACTION_HOME_SETTINGS).resolveActivity(getContext().getPackageManager()) != null);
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
    /** Visible launchable apps only. Android 11+ queries are limited to MAIN/LAUNCHER. */
    @PluginMethod
    public void listApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent launchable = new Intent(Intent.ACTION_MAIN);
        launchable.addCategory(Intent.CATEGORY_LAUNCHER);
        ArrayList<JSObject> rows = new ArrayList<>();
        HashSet<String> seen = new HashSet<>();
        try {
            for (ResolveInfo info : pm.queryIntentActivities(launchable, 0)) {
                if (info.activityInfo == null || info.activityInfo.packageName == null) continue;
                String pkg = info.activityInfo.packageName;
                if (pkg.equals(getContext().getPackageName()) || !seen.add(pkg)) continue;
                CharSequence label = info.loadLabel(pm);
                JSObject item = new JSObject();
                item.put("packageName", pkg);
                item.put("label", label == null ? pkg : label.toString());
                rows.add(item);
                if (rows.size() >= 250) break;
            }
            rows.sort(Comparator.comparing(o -> o.optString("label", ""), String.CASE_INSENSITIVE_ORDER));
            JSArray apps = new JSArray();
            for (JSObject row : rows) apps.put(row);
            JSObject result = new JSObject();
            result.put("apps", apps);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("APP_LIST_UNAVAILABLE");
        }
    }

    /** Launch user-selected, actually visible apps only. Never accepts arbitrary URLs. */
    @PluginMethod
    public void launchApp(PluginCall call) {
        String requested = call.getString("packageName");
        if (requested == null || !requested.matches("[a-zA-Z0-9_]+(?:\\.[a-zA-Z0-9_]+)+")
                || requested.equals(getContext().getPackageName())) {
            call.reject("INVALID_APP");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        Intent listing = new Intent(Intent.ACTION_MAIN);
        listing.addCategory(Intent.CATEGORY_LAUNCHER);
        boolean visible = false;
        for (ResolveInfo info : pm.queryIntentActivities(listing, 0)) {
            if (info.activityInfo != null && requested.equals(info.activityInfo.packageName)) {
                visible = true;
                break;
            }
        }
        if (!visible) {
            call.reject("APP_UNAVAILABLE");
            return;
        }
        Intent launch = pm.getLaunchIntentForPackage(requested);
        if (launch == null) {
            call.reject("APP_UNAVAILABLE");
            return;
        }
        try {
            getActivity().startActivity(launch);
            call.resolve();
        } catch (Exception e) {
            call.reject("APP_LAUNCH_FAILED");
        }
    }

}
