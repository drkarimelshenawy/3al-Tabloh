package com.altabloh.app;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;
import java.io.ByteArrayOutputStream;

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

    /** Return a tiny on-device icon for an app already visible as a launcher.
     * No icon cache or app inventory is uploaded to any service.
     */
    @PluginMethod
    public void getAppIcon(PluginCall call) {
        String requested = call.getString("packageName");
        if (requested == null || !requested.matches("[a-zA-Z0-9_]+(?:\\.[a-zA-Z0-9_]+)+")
                || requested.equals(getContext().getPackageName())) {
            call.reject("INVALID_APP");
            return;
        }
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent listing = new Intent(Intent.ACTION_MAIN);
            listing.addCategory(Intent.CATEGORY_LAUNCHER);
            Drawable icon = null;
            for (ResolveInfo info : pm.queryIntentActivities(listing, 0)) {
                if (info.activityInfo != null && requested.equals(info.activityInfo.packageName)) {
                    icon = info.loadIcon(pm);
                    break;
                }
            }
            if (icon == null) { call.reject("APP_UNAVAILABLE"); return; }
            Bitmap bitmap = Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            icon.setBounds(0, 0, 64, 64);
            icon.draw(canvas);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 85, bytes);
            bitmap.recycle();
            if (bytes.size() > 48000) { call.reject("ICON_TOO_LARGE"); return; }
            JSObject value = new JSObject();
            value.put("dataUrl", "data:image/png;base64," +
                    Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP));
            call.resolve(value);
        } catch (Exception e) {
            call.reject("ICON_UNAVAILABLE");
        }
    }

    /** Configure immersive chrome only for the active cockpit document.
     * The user can reveal transient bars with Android system gestures.
     * Original status-bar appearance and visible states are restored on exit.
     */
    private Boolean previousLightStatusBar;
    private Boolean previousStatusVisible;
    private Boolean previousNavigationVisible;
    private Integer previousLegacyUiFlags;

    private void applyStatusBar(boolean driving, boolean immersive) {
        android.view.Window window = getActivity().getWindow();
        android.view.View decor = window.getDecorView();
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller = window.getInsetsController();
            if (controller == null) return;
            int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
            if (driving && previousLightStatusBar == null) {
                previousLightStatusBar = (controller.getSystemBarsAppearance() & mask) != 0;
                android.view.WindowInsets insets = decor.getRootWindowInsets();
                previousStatusVisible = insets == null || insets.isVisible(android.view.WindowInsets.Type.statusBars());
                previousNavigationVisible = insets == null || insets.isVisible(android.view.WindowInsets.Type.navigationBars());
            }
            if (previousLightStatusBar != null) {
                controller.setSystemBarsAppearance(!driving && previousLightStatusBar ? mask : 0, mask);
            }
            final int status = android.view.WindowInsets.Type.statusBars();
            final int navigation = android.view.WindowInsets.Type.navigationBars();
            if (driving && immersive) {
                controller.setSystemBarsBehavior(
                    android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(status | navigation);
            } else if (driving) {
                controller.show(status | navigation);
            } else {
                if (Boolean.FALSE.equals(previousStatusVisible)) controller.hide(status);
                else controller.show(status);
                if (Boolean.FALSE.equals(previousNavigationVisible)) controller.hide(navigation);
                else controller.show(navigation);
            }
        } else {
            int flags = decor.getSystemUiVisibility();
            if (driving && previousLegacyUiFlags == null) previousLegacyUiFlags = flags;
            int light = android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (driving && previousLightStatusBar == null)
                previousLightStatusBar = (flags & light) != 0;
            if (!driving && previousLegacyUiFlags != null) {
                decor.setSystemUiVisibility(previousLegacyUiFlags);
            } else if (driving) {
                int next = flags & ~light;
                final int immersiveFlags = android.view.View.SYSTEM_UI_FLAG_FULLSCREEN
                        | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
                next = immersive ? (next | immersiveFlags) : (next & ~immersiveFlags);
                decor.setSystemUiVisibility(next);
            }
        }
        if (!driving) {
            previousLightStatusBar = null;
            previousStatusVisible = null;
            previousNavigationVisible = null;
            previousLegacyUiFlags = null;
        }
    }

    @PluginMethod
    public void setChrome(PluginCall call) {
        Boolean driving = call.getBoolean("driving");
        Boolean immersive = call.getBoolean("immersive");
        if (driving == null) { call.reject("INVALID_CHROME_STATE"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                applyStatusBar(driving, Boolean.TRUE.equals(immersive));
                call.resolve();
            } catch (Exception e) { call.reject("CHROME_UNAVAILABLE"); }
        });
    }

    /** Open the system dialer on user action. No CALL_PHONE or contact permission. */
    @PluginMethod
    public void openDialer(PluginCall call) {
        try {
            Intent dial = new Intent(Intent.ACTION_DIAL, android.net.Uri.parse("tel:"));
            // Android 11+ visibility can hide the handler from resolveActivity;
            // explicit user action can still start the system dialer safely.
            getActivity().startActivity(dial);
            call.resolve();
        } catch (Exception e) {
            call.reject("DIALER_UNAVAILABLE");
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
