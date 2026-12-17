package com.altabloh.app;

import android.content.Intent;
import android.net.Uri;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.Manifest;
import android.app.NotificationManager;
import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.app.role.RoleManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.os.Build;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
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
import com.getcapacitor.WebViewListener;

/** User-controlled cockpit actions. No automatic HOME role or device-admin changes. */
@CapacitorPlugin(name = "TablohDrive", permissions = {@Permission(alias = "launcherNotifications", strings = {Manifest.permission.POST_NOTIFICATIONS})})
public class TablohDrivePlugin extends Plugin {
    static final String OPEN_DRIVE = "com.altabloh.app.action.OPEN_DRIVE";
    static final String OPEN_AUTOHOME = "com.altabloh.app.action.OPEN_AUTOHOME";
    private static final String SHORTCUT_DRIVE = "tabloh-drive";
    private static final String SHORTCUT_AUTOHOME = "tabloh-autohome";

    private final android.util.LruCache<String,String> launcherIcons=new android.util.LruCache<>(120);
    private android.content.BroadcastReceiver packageReceiver;
    // Main-thread only. The view's flag is not a wake lock and cannot turn the screen back on.
    private boolean foreground;
    private boolean driveScreenRequested;
    private boolean standbyScreenRequested;
    private Float previousStandbyBrightness;
    private Float appliedStandbyBrightness;
    private boolean driveScreenListenerRegistered;
    private final WebViewListener driveScreenNavigation = new WebViewListener() {
        @Override public void onPageStarted(WebView view) {
            // Includes Android back, changes of cockpit mode and non-cockpit destinations.
            driveScreenRequested = false;
            standbyScreenRequested = false;
            view.setKeepScreenOn(false);
            restoreStandbyBrightness();
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            onPageStarted(view);
            return false; // Clearing the display flag is not renderer recovery.
        }
    };

    private static boolean isDriveScreen(String url) {
        if (url == null) return false;
        Uri page = Uri.parse(url);
        return "https".equals(page.getScheme()) && "localhost".equals(page.getAuthority())
                && "/cockpit/index.html".equals(page.getPath())
                && "drive".equals(page.getQueryParameter("mode"));
    }

    private static boolean isAutoHomeScreen(String url) {
        if (url == null) return false;
        Uri page = Uri.parse(url);
        return "https".equals(page.getScheme()) && "localhost".equals(page.getAuthority())
                && "/cockpit/index.html".equals(page.getPath())
                && "autohome".equals(page.getQueryParameter("mode"));
    }

    /** Device Admin declares only force-lock; it is never requested automatically. */
    public static final class StandbyLockAdmin extends DeviceAdminReceiver {}

    @PluginMethod public void setStandbyScreenOn(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {call.reject("Standby screen state required");return;}
        getActivity().runOnUiThread(() -> {
            WebView page = getBridge().getWebView();
            if (page == null || !isAutoHomeScreen(page.getUrl()) || (enabled && !foreground)) {
                call.reject("AutoHome not visible");return;
            }
            standbyScreenRequested = enabled;
            updateDriveScreen();
            call.resolve();
        });
    }

    // Window-scoped only: no WRITE_SETTINGS permission or system brightness changes.
    // Main thread, owned by the existing visible AutoHome standby lease.
    private void restoreStandbyBrightness() {
        if (previousStandbyBrightness == null) return;
        try {
            android.view.Window window = getActivity().getWindow();
            android.view.WindowManager.LayoutParams attrs = window.getAttributes();
            if (appliedStandbyBrightness != null && Float.compare(attrs.screenBrightness, appliedStandbyBrightness) == 0) {
                attrs.screenBrightness = previousStandbyBrightness;
                window.setAttributes(attrs);
            }
        } finally {
            previousStandbyBrightness = null;
            appliedStandbyBrightness = null;
        }
    }

    @PluginMethod public void setStandbyBrightness(PluginCall call) {
        Object input = call.getData().opt("percent");
        if (!(input instanceof Number)) { call.reject("standby-brightness-invalid"); return; }
        double percent = ((Number) input).doubleValue();
        if (percent != 50 && percent != 65 && percent != 80 && percent != 100) {
            call.reject("standby-brightness-invalid"); return;
        }
        getActivity().runOnUiThread(() -> {
            WebView page = getBridge().getWebView();
            if (!foreground || !standbyScreenRequested || page == null || !isAutoHomeScreen(page.getUrl())) {
                call.reject("standby-brightness-not-visible"); return;
            }
            try {
                android.view.Window window = getActivity().getWindow();
                android.view.WindowManager.LayoutParams attrs = window.getAttributes();
                if (previousStandbyBrightness == null || (appliedStandbyBrightness != null
                        && Float.compare(attrs.screenBrightness, appliedStandbyBrightness) != 0))
                    previousStandbyBrightness = attrs.screenBrightness;
                appliedStandbyBrightness = (float) (percent / 100.0);
                attrs.screenBrightness = appliedStandbyBrightness;
                window.setAttributes(attrs);
                call.resolve(new JSObject().put("percent", (int) percent));
            } catch (RuntimeException unavailable) {
                restoreStandbyBrightness();
                call.reject("standby-brightness-unavailable");
            }
        });
    }

    private static void standbyLockResult(PluginCall call, String status) {
        JSObject result = new JSObject();
        result.put("status",status);
        call.resolve(result);
    }

    @PluginMethod public void lockStandbyScreen(PluginCall call) {
        final boolean requestPermission = Boolean.TRUE.equals(call.getBoolean("requestPermission",false));
        getActivity().runOnUiThread(() -> {
            WebView page = getBridge().getWebView();
            if (!foreground || !standbyScreenRequested || page == null || !isAutoHomeScreen(page.getUrl())) {
                standbyLockResult(call,"failed");return;
            }
            PackageManager pm = getContext().getPackageManager();
            DevicePolicyManager policy = getContext().getSystemService(DevicePolicyManager.class);
            // Automotive OS intentionally does not power off the display through lockNow().
            if (policy == null || pm.hasSystemFeature(PackageManager.FEATURE_AUTOMOTIVE)
                    || !pm.hasSystemFeature(PackageManager.FEATURE_DEVICE_ADMIN)) {
                standbyLockResult(call,"unsupported");return;
            }
            ComponentName admin = new ComponentName(getContext(),StandbyLockAdmin.class);
            try {
                if (requestPermission) {
                    if (!policy.isAdminActive(admin)) {
                        Intent request = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN)
                                .putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN,admin)
                                .putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                                        getContext().getString(R.string.tabloh_standby_lock_description));
                        getActivity().startActivity(request);
                    }
                    // No lock is performed by the permission request, even if authorization already exists.
                    standbyLockResult(call,"permission_requested");return;
                }
                if (!policy.isAdminActive(admin)) {
                    standbyLockResult(call,"permission_required");return;
                }
                standbyScreenRequested = false;
                updateDriveScreen();
                policy.lockNow();
                standbyLockResult(call,"locked");
            } catch (android.content.ActivityNotFoundException unavailable) {
                standbyLockResult(call,"unsupported");
            } catch (SecurityException denied) {
                standbyScreenRequested = foreground && isAutoHomeScreen(page.getUrl());
                updateDriveScreen();
                standbyLockResult(call,"failed");
            }
        });
    }

    // Read-only, on-demand device snapshot. No permission requests, receivers,
    // device identifiers, service control or background monitoring.
    private String devicePermission(String permission, int requiredSdk) {
        if (Build.VERSION.SDK_INT < requiredSdk) return "not-required";
        try {
            return getContext().checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
                    ? "granted" : "denied";
        } catch (RuntimeException unavailable) { return "unknown"; }
    }

    /** Foreground cockpit state, without scanning, identifiers or permission prompts. */
    @PluginMethod public void cockpitSignals(PluginCall call) {
        JSObject state = new JSObject();
        try {
            android.net.ConnectivityManager manager =
                    getContext().getSystemService(android.net.ConnectivityManager.class);
            if (manager != null) {
                android.net.Network network = manager.getActiveNetwork();
                android.net.NetworkCapabilities caps = network == null ? null : manager.getNetworkCapabilities(network);
                String value = "offline";
                if (caps != null) {
                    boolean validated = caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED);
                    boolean wifi = caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI);
                    boolean cellular = caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR);
                    // Some VPNs expose no underlying transport, or more than one.
                    // Only display a transport-specific icon when it is unambiguous.
                    if (wifi && !cellular) value = validated ? "wifi" : "noInternet";
                    else if (cellular && !wifi) value = validated ? "cellular" : "cellularNoInternet";
                    else value = validated ? "online" : "offline";
                }
                state.put("network", value);
            }
        } catch (RuntimeException unavailable) { /* Unknown is not disconnected. */ }
        try {
            android.bluetooth.BluetoothManager manager =
                    getContext().getSystemService(android.bluetooth.BluetoothManager.class);
            android.bluetooth.BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            String permission = devicePermission(Manifest.permission.BLUETOOTH_CONNECT, 31);
            if (adapter == null) state.put("bluetooth", "unsupported");
            else if ("granted".equals(permission) || "not-required".equals(permission)) {
                String value = adapter.isEnabled() ? "enabled" : "disabled";
                if ("enabled".equals(value)) {
                    for (int profile : new int[]{android.bluetooth.BluetoothProfile.A2DP, android.bluetooth.BluetoothProfile.HEADSET}) {
                        if (adapter.getProfileConnectionState(profile) == android.bluetooth.BluetoothProfile.STATE_CONNECTED) {
                            value = "connected";
                            break;
                        }
                    }
                }
                state.put("bluetooth", value);
            }
        } catch (RuntimeException unavailable) { /* Other Bluetooth profiles can remain unknown. */ }
        try {
            android.location.LocationManager manager =
                    getContext().getSystemService(android.location.LocationManager.class);
            if (manager != null) {
                boolean enabled = Build.VERSION.SDK_INT >= 28 ? manager.isLocationEnabled()
                        : manager.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)
                          || manager.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER);
                state.put("location", enabled ? "enabled" : "disabled");
            }
        } catch (RuntimeException unavailable) { /* Never infer a location fix here. */ }
        call.resolve(state);
    }

    /** Only explicit user gestures open well-known Android panels; no state is toggled. */
    @PluginMethod public void openCockpitSystemSettings(PluginCall call) {
        String kind = call.getString("kind", "");
        String action;
        switch (kind) {
            case "network": action = Build.VERSION.SDK_INT >= 29
                    ? Settings.Panel.ACTION_INTERNET_CONNECTIVITY : Settings.ACTION_WIFI_SETTINGS; break;
            case "bluetooth": action = Settings.ACTION_BLUETOOTH_SETTINGS; break;
            case "location": action = Settings.ACTION_LOCATION_SOURCE_SETTINGS; break;
            case "date": action = Settings.ACTION_DATE_SETTINGS; break;
            default: call.reject("INVALID_COCKPIT_SETTINGS"); return;
        }
        try {
            getActivity().startActivity(new Intent(action));
            call.resolve();
        } catch (RuntimeException unavailable) {
            if ("network".equals(kind) && Build.VERSION.SDK_INT >= 29) {
                try {
                    getActivity().startActivity(new Intent(Settings.ACTION_WIFI_SETTINGS));
                    call.resolve();
                    return;
                } catch (RuntimeException ignored) { /* No Android settings activity. */ }
            }
            call.reject("COCKPIT_SETTINGS_UNAVAILABLE");
        }
    }

    @PluginMethod public void deviceCheckup(PluginCall call) {
        JSObject result = new JSObject();
        result.put("schema", 1);
        String connect = devicePermission(Manifest.permission.BLUETOOTH_CONNECT, 31);
        result.put("bluetoothConnect", connect);
        result.put("bluetoothScan", devicePermission(Manifest.permission.BLUETOOTH_SCAN, 31));
        result.put("backgroundLocation", devicePermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION, 29));
        try {
            android.os.PowerManager power = getContext().getSystemService(android.os.PowerManager.class);
            if (power != null) {
                result.put("powerSaver", power.isPowerSaveMode());
                if (Build.VERSION.SDK_INT >= 29) {
                    int thermal = power.getCurrentThermalStatus();
                    if (thermal >= 0 && thermal <= 6) result.put("thermalStatus", thermal);
                }
            }
        } catch (RuntimeException unavailable) { /* Unknown stays absent. */ }
        try {
            android.bluetooth.BluetoothManager manager =
                    getContext().getSystemService(android.bluetooth.BluetoothManager.class);
            if (manager != null) {
                android.bluetooth.BluetoothAdapter adapter = manager.getAdapter();
                if (adapter == null) result.put("bluetooth", "unsupported");
                else if ("granted".equals(connect) || "not-required".equals(connect))
                    result.put("bluetooth", adapter.isEnabled() ? "enabled" : "disabled");
            }
        } catch (RuntimeException unavailable) { /* No inference from an exception. */ }
        try {
            // ACTION_BATTERY_CHANGED is a sticky system broadcast; no receiver is installed.
            Intent battery = getContext().registerReceiver(null,
                    new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (battery != null) {
                int level = battery.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1);
                int scale = battery.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, -1);
                int status = battery.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
                if (scale > 0 && level >= 0 && level <= scale) {
                    result.put("batteryPercent", (int)Math.round(100.0 * level / scale));
                }
                if (status == android.os.BatteryManager.BATTERY_STATUS_CHARGING
                        || status == android.os.BatteryManager.BATTERY_STATUS_FULL) result.put("charging", true);
                else if (status == android.os.BatteryManager.BATTERY_STATUS_DISCHARGING
                        || status == android.os.BatteryManager.BATTERY_STATUS_NOT_CHARGING) result.put("charging", false);
            }
        } catch (RuntimeException unavailable) { /* Unsupported values remain unknown. */ }
        call.resolve(result);
    }

    /** A visible Drive Mode control adjusts only the Android media stream. */
    @PluginMethod public void adjustMediaVolume(PluginCall call) {
        Integer step = call.getInt("step");
        if (step == null || (step != -1 && step != 1)) {call.reject("Invalid volume step");return;}
        getActivity().runOnUiThread(() -> {
            WebView page = getBridge().getWebView();
            if (!foreground || page == null || !isDriveScreen(page.getUrl())) {call.reject("Drive Mode not visible");return;}
            android.media.AudioManager audio = getContext().getSystemService(android.media.AudioManager.class);
            JSObject result = new JSObject();
            if (audio == null || audio.isVolumeFixed()) {result.put("available",false);call.resolve(result);return;}
            try {
                int stream = android.media.AudioManager.STREAM_MUSIC;
                audio.adjustStreamVolume(stream,step == 1 ? android.media.AudioManager.ADJUST_RAISE : android.media.AudioManager.ADJUST_LOWER,0);
                int max = audio.getStreamMaxVolume(stream);
                result.put("available",max > 0);
                result.put("max",max);
                result.put("level",audio.getStreamVolume(stream));
                call.resolve(result);
            } catch (SecurityException rejected) {call.reject("Media volume unavailable");}
        });
    }

    private void updateDriveScreen() {
        WebView view = getBridge() == null ? null : getBridge().getWebView();
        if (view == null) { restoreStandbyBrightness(); return; }
        String url = view.getUrl();
        if (!foreground || !standbyScreenRequested || !isAutoHomeScreen(url)) restoreStandbyBrightness();
        view.setKeepScreenOn(foreground && ((driveScreenRequested && isDriveScreen(url))
                || (standbyScreenRequested && isAutoHomeScreen(url))));
    }

    @Override protected void handleOnResume() {
        super.handleOnResume();
        // The bridge installs its final WebView listeners after plugin load.
        if (!driveScreenListenerRegistered) {
            getBridge().addWebViewListener(driveScreenNavigation);
            driveScreenListenerRegistered = true;
        }
        foreground = true;
        updateDriveScreen();
    }

    @Override protected void handleOnPause() {
        foreground = false;
        standbyScreenRequested = false;
        updateDriveScreen();
        super.handleOnPause();
    }

    @Override public void load(){
        packageReceiver=new android.content.BroadcastReceiver(){@Override public void onReceive(android.content.Context context,Intent intent){
            String pkg=intent.getData()==null?null:intent.getData().getSchemeSpecificPart();if(pkg!=null)launcherIcons.remove(pkg);else launcherIcons.evictAll();
            JSObject change=new JSObject();change.put("packageName",pkg==null?"":pkg);notifyListeners("appsChanged",change);
        }};
        android.content.IntentFilter filter=new android.content.IntentFilter();filter.addAction(Intent.ACTION_PACKAGE_ADDED);filter.addAction(Intent.ACTION_PACKAGE_REMOVED);filter.addAction(Intent.ACTION_PACKAGE_CHANGED);filter.addDataScheme("package");
        if(android.os.Build.VERSION.SDK_INT>=33)getContext().registerReceiver(packageReceiver,filter,android.content.Context.RECEIVER_NOT_EXPORTED);else getContext().registerReceiver(packageReceiver,filter);
    }
    @Override protected void handleOnDestroy(){
        foreground = false;
        driveScreenRequested = false;
        standbyScreenRequested = false;
        updateDriveScreen();
        if (driveScreenListenerRegistered && getBridge() != null) {
            getBridge().removeWebViewListener(driveScreenNavigation);
            driveScreenListenerRegistered = false;
        }
        if(packageReceiver!=null){try{getContext().unregisterReceiver(packageReceiver);}catch(Exception ignored){}packageReceiver=null;}
        launcherIcons.evictAll();hiddenUnlockedAt=0;super.handleOnDestroy();
    }

    private long hiddenUnlockedAt=0;
    private android.content.SharedPreferences hiddenPrefs(){return getContext().getSharedPreferences("autohome-hidden-protection",0);}
    @PluginMethod public void hiddenProtectionStatus(PluginCall call){
        android.app.KeyguardManager guard=(android.app.KeyguardManager)getContext().getSystemService(android.content.Context.KEYGUARD_SERVICE);
        JSObject out=new JSObject();out.put("available",guard!=null&&guard.isDeviceSecure());out.put("enabled",hiddenPrefs().getBoolean("enabled",false));call.resolve(out);
    }
    @PluginMethod public void setHiddenProtection(PluginCall call){
        if(android.os.SystemClock.elapsedRealtime()-hiddenUnlockedAt>30000||hiddenUnlockedAt==0){call.reject("authentication-required");return;}
        hiddenPrefs().edit().putBoolean("enabled",Boolean.TRUE.equals(call.getBoolean("enabled",false))).apply();hiddenUnlockedAt=0;call.resolve();
    }
    @PluginMethod public void authenticateHidden(PluginCall call){
        getActivity().runOnUiThread(()->{
            hiddenUnlockedAt=0;
            android.app.KeyguardManager guard=(android.app.KeyguardManager)getContext().getSystemService(android.content.Context.KEYGUARD_SERVICE);
            if(guard==null||!guard.isDeviceSecure()){call.reject("device-lock-unavailable");return;}
            if(android.os.Build.VERSION.SDK_INT>=30){
                try{
                    new android.hardware.biometrics.BiometricPrompt.Builder(getContext())
                    .setTitle("AutoHome / التطبيقات المخفية")
                    .setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    .build().authenticate(new android.os.CancellationSignal(),getContext().getMainExecutor(),new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
                        @Override public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult result){hiddenUnlockedAt=android.os.SystemClock.elapsedRealtime();call.resolve();}
                        @Override public void onAuthenticationError(int code,CharSequence message){call.reject("authentication-cancelled-or-unavailable");}
                    });
                }catch(Exception unavailable){call.reject("authentication-unavailable");}
            }else{
                Intent intent=guard.createConfirmDeviceCredentialIntent("AutoHome","التطبيقات المخفية / Hidden apps");
                if(intent==null){call.reject("device-lock-unavailable");return;}
                startActivityForResult(call,intent,"hiddenCredentialResult");
            }
        });
    }
    @com.getcapacitor.annotation.ActivityCallback
    private void hiddenCredentialResult(PluginCall call,androidx.activity.result.ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()==android.app.Activity.RESULT_OK){hiddenUnlockedAt=android.os.SystemClock.elapsedRealtime();call.resolve();}
        else call.reject("authentication-cancelled");
    }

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
    private boolean launcherNotificationsAllowed() {
        final NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        return manager != null && manager.areNotificationsEnabled();
    }

    @PluginMethod public void shortcutSetupStatus(PluginCall call) {
        JSObject result = new JSObject();
        boolean supported = false;
        if (Build.VERSION.SDK_INT >= 26) {
            final ShortcutManager manager = getContext().getSystemService(ShortcutManager.class);
            try { supported = manager != null && manager.isRequestPinShortcutSupported(); }
            catch (IllegalStateException ignored) { /* Launcher unavailable while device is locked. */ }
        }
        result.put("pinSupported", supported);
        result.put("notificationsAllowed", launcherNotificationsAllowed());
        call.resolve(result);
    }

    @PluginMethod public void pinCockpitShortcut(PluginCall call) {
        final String mode = call.getString("mode");
        if (!"drive".equals(mode) && !"autohome".equals(mode)) { call.reject("INVALID_COCKPIT_MODE"); return; }
        if (Build.VERSION.SDK_INT < 26) { call.reject("PIN_UNSUPPORTED"); return; }
        final boolean auto = "autohome".equals(mode);
        getActivity().runOnUiThread(() -> {
            try {
                final ShortcutManager manager = getContext().getSystemService(ShortcutManager.class);
                if (manager == null || !manager.isRequestPinShortcutSupported()) {
                    call.reject("PIN_UNSUPPORTED");
                    return;
                }
                final String id = auto ? SHORTCUT_AUTOHOME : SHORTCUT_DRIVE;
                final Intent target = new Intent(getContext(), MainActivity.class)
                    .setAction(auto ? OPEN_AUTOHOME : OPEN_DRIVE)
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                final ShortcutInfo shortcut = new ShortcutInfo.Builder(getContext(), id)
                    .setShortLabel(auto ? "AutoHome" : "Drive Mode")
                    .setLongLabel(auto ? "3al-Tabloh AutoHome" : "3al-Tabloh Drive Mode")
                    .setIcon(Icon.createWithResource(getContext(), auto ? R.drawable.tabloh_shortcut_autohome : R.drawable.tabloh_shortcut_drive))
                    .setIntent(target)
                    .build();
                if (!manager.requestPinShortcut(shortcut, null)) { call.reject("PIN_UNSUPPORTED"); return; }
                final JSObject result = new JSObject();
                result.put("requested", true); // Android still waits for the user's launcher confirmation.
                call.resolve(result);
            } catch (RuntimeException unavailable) { call.reject("PIN_UNAVAILABLE"); }
        });
    }

    @PluginMethod public void requestLauncherRole(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 29) {
            final RoleManager role = getContext().getSystemService(RoleManager.class);
            if (role != null && role.isRoleAvailable(RoleManager.ROLE_HOME)) {
                if (role.isRoleHeld(RoleManager.ROLE_HOME)) { status(call); return; }
                try {
                    startActivityForResult(call, role.createRequestRoleIntent(RoleManager.ROLE_HOME), "launcherRoleResult");
                    return;
                } catch (RuntimeException unavailable) { /* Fall back to the standard HOME picker. */ }
            }
        }
        openHomeSettings(call);
    }

    @com.getcapacitor.annotation.ActivityCallback
    private void launcherRoleResult(PluginCall call, androidx.activity.result.ActivityResult result) {
        if (call != null) status(call);
    }

    @PluginMethod public void requestLauncherNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("launcherNotifications") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("launcherNotifications", call, "launcherNotificationsResult");
            return;
        }
        launcherNotificationsResult(call);
    }

    @PermissionCallback private void launcherNotificationsResult(PluginCall call) {
        final JSObject result = new JSObject();
        result.put("allowed", launcherNotificationsAllowed());
        call.resolve(result);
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
                if(android.os.Build.VERSION.SDK_INT>=26&&info.activityInfo.applicationInfo!=null){
                    int category=info.activityInfo.applicationInfo.category;
                    String kind=category==android.content.pm.ApplicationInfo.CATEGORY_AUDIO||category==android.content.pm.ApplicationInfo.CATEGORY_VIDEO?"media":category==android.content.pm.ApplicationInfo.CATEGORY_MAPS?"navigation":category==android.content.pm.ApplicationInfo.CATEGORY_SOCIAL?"communication":category==android.content.pm.ApplicationInfo.CATEGORY_GAME?"games":"other";
                    item.put("category",kind);
                }

                rows.add(item);
                if (rows.size() >= 2000) break;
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
            String cached=launcherIcons.get(requested);if(cached!=null){JSObject hit=new JSObject();hit.put("dataUrl",cached);call.resolve(hit);return;}
            PackageManager pm = getContext().getPackageManager();
            Intent listing = new Intent(Intent.ACTION_MAIN);
            listing.addCategory(Intent.CATEGORY_LAUNCHER);
            if(pm.getLaunchIntentForPackage(requested)==null){call.reject("APP_UNAVAILABLE");return;}
            Drawable icon=pm.getApplicationIcon(requested);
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
            launcherIcons.put(requested,value.optString("dataUrl"));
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
    private Integer previousCutoutMode;
    private Integer previousBarsBehavior;

    private void applyStatusBar(boolean driving, boolean immersive) {
        android.view.Window window = getActivity().getWindow();
        android.view.View decor = window.getDecorView();
        if (!driving && previousLightStatusBar == null) return;
        if (driving && previousLegacyUiFlags == null)
            previousLegacyUiFlags = decor.getSystemUiVisibility();
        if (android.os.Build.VERSION.SDK_INT >= 28) {
            android.view.WindowManager.LayoutParams attributes = window.getAttributes();
            if (driving && previousCutoutMode == null)
                previousCutoutMode = attributes.layoutInDisplayCutoutMode;
            if (driving) attributes.layoutInDisplayCutoutMode = immersive
                    ? android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
                    : previousCutoutMode;
            else if (previousCutoutMode != null)
                attributes.layoutInDisplayCutoutMode = previousCutoutMode;
            window.setAttributes(attributes);
        }
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController controller = window.getInsetsController();
            if (controller == null) return;
            int mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
            if (driving && previousLightStatusBar == null) {
                previousLightStatusBar = (controller.getSystemBarsAppearance() & mask) != 0;
                previousBarsBehavior = controller.getSystemBarsBehavior();
                android.view.WindowInsets insets = decor.getRootWindowInsets();
                previousStatusVisible = insets == null || insets.isVisible(android.view.WindowInsets.Type.statusBars());
                previousNavigationVisible = insets == null || insets.isVisible(android.view.WindowInsets.Type.navigationBars());
            }
            // Let Capacitor dispatch current visible bar and cutout insets to the cockpit.
            window.setDecorFitsSystemWindows(!driving);
            if (!driving && previousLegacyUiFlags != null)
                decor.setSystemUiVisibility(previousLegacyUiFlags);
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
                if (previousBarsBehavior != null) controller.setSystemBarsBehavior(previousBarsBehavior);
                controller.show(status | navigation);
            } else {
                if (previousBarsBehavior != null) controller.setSystemBarsBehavior(previousBarsBehavior);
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
                final int layoutFlags = android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
                next = immersive ? (next | immersiveFlags | layoutFlags)
                        : (previousLegacyUiFlags & ~light & ~immersiveFlags);
                decor.setSystemUiVisibility(next);
            }
        }
        decor.requestApplyInsets();
        decor.requestLayout();
        if (getBridge() != null && getBridge().getWebView() != null)
            getBridge().getWebView().requestApplyInsets();
        if (!driving) {
            previousLightStatusBar = null;
            previousStatusVisible = null;
            previousNavigationVisible = null;
            previousLegacyUiFlags = null;
            previousCutoutMode = null;
            previousBarsBehavior = null;
        }
    }

    @PluginMethod
    public void setChrome(PluginCall call) {
        Boolean driving = call.getBoolean("driving");
        Boolean immersive = call.getBoolean("immersive");
        if (driving == null) { call.reject("INVALID_CHROME_STATE"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                driveScreenRequested = driving && isDriveScreen(getBridge().getWebView().getUrl());
                updateDriveScreen();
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


    /** Media-only picker. Other launcher apps (documents, settings, etc.) are excluded. */
    private static final String MEDIA_BROWSER_ACTION = "android.media.browse.MediaBrowserService";
    private static final String MEDIA_SEARCH_ACTION = "android.intent.action.MEDIA_SEARCH";
    private static final java.util.Set<String> KNOWN_MUSIC_PACKAGES = new java.util.HashSet<>(
            java.util.Arrays.asList(
                "com.hihonor.music", "com.hihonor.android.music",
                "com.huawei.music", "com.android.music",
                "com.google.android.apps.youtube.music", "com.spotify.music",
                "com.sec.android.app.music", "com.samsung.android.app.music",
                "com.miui.player", "com.oppo.music", "com.coloros.music",
                "com.vivo.music", "com.amazon.mp3",
                "com.soundcloud.android", "com.apple.android.music",
                "com.google.android.music",
                "com.huawei.android.music", "com.hihonor.android.mediacenter",
                "com.huawei.mediacenter", "com.netease.cloudmusic",
                "com.deezer.android.app", "com.anghami",
                "com.pandora.android", "com.aspiro.tidal"));

    private static boolean recognizableMusicName(CharSequence label) {
        if (label == null) return false;
        String name = label.toString().trim().toLowerCase(java.util.Locale.ROOT);
        return name.equals("music") || name.equals("music player") ||
                name.equals("audio player") || name.equals("موسيقى") ||
                name.equals("مشغل الموسيقى") || name.equals("مشغل موسيقى") ||
                name.contains("youtube music") || name.equals("spotify") ||
                name.equals("anghami") || name.equals("أنغامي") ||
                name.equals("deezer") || name.equals("tidal") ||
                name.equals("soundcloud");
    }

    private static boolean validMediaPackage(String pkg) {
        return pkg != null && pkg.length() <= 180 &&
                pkg.matches("[a-zA-Z0-9_]+(?:\\.[a-zA-Z0-9_]+)+");
    }

    private boolean isLaunchableMediaApp(PackageManager pm, String pkg) {
        if (!validMediaPackage(pkg) || pkg.equals(getContext().getPackageName())) return false;
        return pm.getLaunchIntentForPackage(pkg) != null;
    }

    private static int mediaCandidateRank(JSObject obj) {
        String kind = obj.optString("kind", "launch-only");
        if ("active-session".equals(kind)) return 0;
        if ("media-library".equals(kind)) return 1;
        return "music-app".equals(kind) ? 2 : 3;
    }

    private void registerMediaCandidate(java.util.Map<String, JSObject> rows, PackageManager pm,
            String pkg, String kind, String browserComponent) {
        if (!isLaunchableMediaApp(pm, pkg)) return;
        JSObject existing = rows.get(pkg);
        if (existing != null && mediaCandidateRank(existing) <= mediaCandidateRank(
                newMediaCandidate(pm, pkg, kind, browserComponent))) return;
        rows.put(pkg, newMediaCandidate(pm, pkg, kind, browserComponent));
    }

    private JSObject newMediaCandidate(PackageManager pm, String pkg, String kind,
            String browserComponent) {
        JSObject item = new JSObject();
        item.put("packageName", pkg);
        String name = pkg;
        try {
            android.content.pm.ApplicationInfo appInfo = pm.getApplicationInfo(pkg, 0);
            CharSequence label = pm.getApplicationLabel(appInfo);
            if (label != null && label.length() > 0) name = label.toString();
        } catch (Exception ignored) { /* Show the verified package name. */ }
        item.put("label", name);
        item.put("kind", kind);
        item.put("canBrowse", "media-library".equals(kind));
        if (browserComponent != null) item.put("browserComponent", browserComponent);
        return item;
    }

    @PluginMethod
    public void listMediaApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        java.util.Map<String, JSObject> candidates = new java.util.LinkedHashMap<>();
        try {
            // Strict sources: media library services, music launch intents and active sessions.
            Intent browse = new Intent(MEDIA_BROWSER_ACTION);
            for (ResolveInfo info : pm.queryIntentServices(browse, 0)) {
                if (info.serviceInfo == null || !info.serviceInfo.exported) continue;
                String pkg = info.serviceInfo.packageName;
                registerMediaCandidate(candidates, pm, pkg, "media-library",
                    info.serviceInfo.name);
            }
            Intent music = new Intent(Intent.ACTION_MAIN);
            music.addCategory(Intent.CATEGORY_APP_MUSIC);
            for (ResolveInfo info : pm.queryIntentActivities(music, 0)) {
                if (info.activityInfo == null) continue;
                registerMediaCandidate(candidates, pm, info.activityInfo.packageName,
                    "music-app", null);
            }
            Intent search = new Intent(MEDIA_SEARCH_ACTION);
            for (ResolveInfo info : pm.queryIntentActivities(search, 0)) {
                if (info.activityInfo == null) continue;
                registerMediaCandidate(candidates, pm, info.activityInfo.packageName,
                    "music-app", null);
            }
            // OEM/streaming players do not always advertise the standard music category.
            // Restrict these fallbacks to a known music-package allowlist, never generic audio VIEW handlers.
            Intent launcher = new Intent(Intent.ACTION_MAIN);
            launcher.addCategory(Intent.CATEGORY_LAUNCHER);
            for (ResolveInfo info : pm.queryIntentActivities(launcher, 0)) {
                if (info.activityInfo == null) continue;
                String pkg = info.activityInfo.packageName;
                if (KNOWN_MUSIC_PACKAGES.contains(pkg) ||
                        recognizableMusicName(info.loadLabel(pm)))
                    registerMediaCandidate(candidates, pm, pkg, "launch-only", null);
            }
            boolean access = false;
            try {
                for (android.media.session.MediaController controller : activeMediaControllers()) {
                    registerMediaCandidate(candidates, pm, controller.getPackageName(),
                        "active-session", null);
                }
                access = true;
            } catch (SecurityException denied) { /* User has not enabled media access. */ }
            java.util.ArrayList<JSObject> sorted = new java.util.ArrayList<>(candidates.values());
            sorted.sort((a, b) -> {
                int byRank = Integer.compare(mediaCandidateRank(a), mediaCandidateRank(b));
                if (byRank != 0) return byRank;
                return a.optString("label", "").compareToIgnoreCase(b.optString("label", ""));
            });
            JSArray apps = new JSArray();
            for (JSObject row : sorted) {
                if (apps.length() >= 60) break;
                apps.put(row);
            }
            JSObject response = new JSObject();
            response.put("apps", apps);
            response.put("mediaAccess", access);
            call.resolve(response);
        } catch (Exception e) { call.reject("MEDIA_APP_DISCOVERY_FAILED"); }
    }

    /** Best-effort real playback: active session, then exported MediaBrowser, then open the app.
     * Never claim that playback began based only on sending a command or opening another app.
     */
    @PluginMethod
    public void resumeMedia(PluginCall call) {
        String pkg = call.getString("packageName");
        if (!validMediaPackage(pkg) || pkg.equals(getContext().getPackageName())) {
            call.reject("INVALID_MEDIA_APP");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        if (!isLaunchableMediaApp(pm, pkg)) { call.reject("MEDIA_APP_UNAVAILABLE"); return; }
        getActivity().runOnUiThread(() -> {
            if (!canOpenSelectedMediaApp()) { call.reject("MEDIA_APP_NOT_FOREGROUND"); return; }
            try {
                // An active but paused session is the most reliable route.
                for (android.media.session.MediaController controller : activeMediaControllers()) {
                    if (!pkg.equals(controller.getPackageName())) continue;
                    android.media.session.PlaybackState state = controller.getPlaybackState();
                    if (state == null) continue;
                    if (state.getState() == android.media.session.PlaybackState.STATE_PLAYING) {
                        JSObject response = new JSObject();
                        response.put("status", "already-playing"); call.resolve(response); return;
                    }
                    if (requestControllerPlay(controller)) {
                        JSObject response = new JSObject();
                        response.put("status", "play-requested"); call.resolve(response); return;
                    }
                }
            } catch (SecurityException ignored) {
                // A MediaBrowser connection might still work without notification access.
            } catch (Exception ignored) { /* Fall back to browsing the selected app. */ }
            connectOrOpenMediaApp(pkg, call);
        });
    }

    private static boolean sendMediaToggle(android.media.session.MediaController controller) {
        android.view.KeyEvent down = new android.view.KeyEvent(
            android.view.KeyEvent.ACTION_DOWN, android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
        android.view.KeyEvent up = new android.view.KeyEvent(
            android.view.KeyEvent.ACTION_UP, android.view.KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
        boolean accepted = controller.dispatchMediaButtonEvent(down);
        controller.dispatchMediaButtonEvent(up);
        return accepted;
    }

    private static boolean requestControllerPause(android.media.session.MediaController controller) {
        android.media.session.PlaybackState state = controller.getPlaybackState();
        if (state == null) return false;
        long flags = state.getActions();
        if ((flags & android.media.session.PlaybackState.ACTION_PAUSE) != 0) {
            controller.getTransportControls().pause(); return true;
        }
        return (flags & android.media.session.PlaybackState.ACTION_PLAY_PAUSE) != 0 &&
            state.getState() == android.media.session.PlaybackState.STATE_PLAYING && sendMediaToggle(controller);
    }

    private static boolean requestControllerPlay(android.media.session.MediaController controller) {
        android.media.session.PlaybackState state = controller.getPlaybackState();
        if (state == null) return false;
        long flags = state.getActions();
        if ((flags & android.media.session.PlaybackState.ACTION_PLAY) != 0) {
            controller.getTransportControls().play(); return true;
        }
        int phase = state.getState();
        return (flags & android.media.session.PlaybackState.ACTION_PLAY_PAUSE) != 0 &&
            (phase == android.media.session.PlaybackState.STATE_PAUSED ||
                phase == android.media.session.PlaybackState.STATE_STOPPED) && sendMediaToggle(controller);
    }

    private boolean canOpenSelectedMediaApp() {
        android.app.Activity activity = getActivity();
        return activity != null && !activity.isFinishing() && !activity.isDestroyed() && activity.hasWindowFocus();
    }

    private void openSelectedMediaApp(String pkg, PluginCall call) {
        if (!canOpenSelectedMediaApp()) { call.reject("MEDIA_APP_NOT_FOREGROUND"); return; }
        Intent launch = getContext().getPackageManager().getLaunchIntentForPackage(pkg);
        if (launch == null) { call.reject("MEDIA_APP_UNAVAILABLE"); return; }
        try {
            getActivity().startActivity(launch);
            JSObject result = new JSObject();
            result.put("status", "opened");
            result.put("reason", "NO_RESUMABLE_SESSION");
            call.resolve(result);
        } catch (Exception e) { call.reject("MEDIA_APP_LAUNCH_FAILED"); }
    }

    private void connectOrOpenMediaApp(String pkg, PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        java.util.List<ResolveInfo> services;
        try { services = pm.queryIntentServices(new Intent(MEDIA_BROWSER_ACTION), 0); }
        catch (Exception unavailable) { openSelectedMediaApp(pkg, call); return; }
        android.content.ComponentName target = null;
        for (ResolveInfo info : services) {
            if (info.serviceInfo != null && info.serviceInfo.exported &&
                    pkg.equals(info.serviceInfo.packageName)) {
                target = new android.content.ComponentName(pkg, info.serviceInfo.name);
                break;
            }
        }
        if (target == null) { openSelectedMediaApp(pkg, call); return; }
        final android.os.Handler handler = new android.os.Handler(android.os.Looper.getMainLooper());
        final android.media.browse.MediaBrowser[] browserHolder = new android.media.browse.MediaBrowser[1];
        final boolean[] completed = {false};
        final Runnable[] timeoutHolder = new Runnable[1];
        final Runnable fallback = () -> {
            if (completed[0]) return;
            completed[0] = true;
            if (timeoutHolder[0] != null) handler.removeCallbacks(timeoutHolder[0]);
            try {
                // disconnect() also aborts an outstanding bind, not just an established connection.
                if (browserHolder[0] != null) browserHolder[0].disconnect();
            } catch (Exception ignored) { }
            openSelectedMediaApp(pkg, call);
        };
        android.media.browse.MediaBrowser.ConnectionCallback callback =
            new android.media.browse.MediaBrowser.ConnectionCallback() {
                @Override public void onConnected() {
                    if (completed[0]) return;
                    if (!canOpenSelectedMediaApp()) { fallback.run(); return; }
                    try {
                        android.media.session.MediaController controller =
                            new android.media.session.MediaController(getContext(),
                                browserHolder[0].getSessionToken());
                        if (requestControllerPlay(controller)) {
                            completed[0] = true;
                            handler.removeCallbacks(timeoutHolder[0]);
                            try { browserHolder[0].disconnect(); } catch (Exception ignored) { }
                            JSObject response = new JSObject();
                            response.put("status", "play-requested");
                            call.resolve(response);
                            return;
                        }
                    } catch (Exception ignored) { }
                    fallback.run();
                }
                @Override public void onConnectionFailed() { fallback.run(); }
                @Override public void onConnectionSuspended() { fallback.run(); }
            };
        try {
            browserHolder[0] = new android.media.browse.MediaBrowser(
                getContext(), target, callback, null);
            timeoutHolder[0] = fallback;
            handler.postDelayed(timeoutHolder[0], 4500);
            browserHolder[0].connect();
        } catch (Exception e) { fallback.run(); }
    }

    /**
     * User-authorized local MediaSession inspection. Never reads notification
     * content and never exports artwork, app inventory or media metadata.
     * No MEDIA_CONTENT_CONTROL privileged permission is requested.
     */
    private java.util.List<android.media.session.MediaController> activeMediaControllers() {
        android.media.session.MediaSessionManager manager =
            (android.media.session.MediaSessionManager) getContext().getSystemService(
                android.content.Context.MEDIA_SESSION_SERVICE);
        if (manager == null) return java.util.Collections.emptyList();
        return manager.getActiveSessions(new android.content.ComponentName(
            getContext(), TablohMediaListenerService.class));
    }

    @PluginMethod
    public void mediaSessions(PluginCall call) {
        JSObject result = new JSObject();
        JSArray sessions = new JSArray();
        try {
            for (android.media.session.MediaController controller : activeMediaControllers()) {
                if (sessions.length() >= 12) break;
                android.media.session.PlaybackState state = controller.getPlaybackState();
                android.media.MediaMetadata metadata = controller.getMetadata();
                JSObject item = new JSObject();
                item.put("packageName", controller.getPackageName());
                item.put("playing", state != null &&
                    state.getState() == android.media.session.PlaybackState.STATE_PLAYING);
                long actions = state == null ? 0 : state.getActions();
                item.put("canPlay", (actions & (android.media.session.PlaybackState.ACTION_PLAY |
                        android.media.session.PlaybackState.ACTION_PLAY_PAUSE)) != 0);
                item.put("canPause", (actions & (android.media.session.PlaybackState.ACTION_PAUSE |
                        android.media.session.PlaybackState.ACTION_PLAY_PAUSE)) != 0);
                item.put("canNext", (actions & android.media.session.PlaybackState.ACTION_SKIP_TO_NEXT) != 0);
                item.put("canPrevious", (actions & android.media.session.PlaybackState.ACTION_SKIP_TO_PREVIOUS) != 0);
                item.put("canSeek", (actions & android.media.session.PlaybackState.ACTION_SEEK_TO) != 0);
                item.put("position", state == null ? -1 : state.getPosition());
                if (metadata != null) {
                    String title = metadata.getString(android.media.MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
                    if (title == null) title = metadata.getString(android.media.MediaMetadata.METADATA_KEY_TITLE);
                    String artist = metadata.getString(android.media.MediaMetadata.METADATA_KEY_ARTIST);
                    item.put("title", title == null ? "" : title);
                    item.put("artist", artist == null ? "" : artist);
                    item.put("duration", metadata.getLong(android.media.MediaMetadata.METADATA_KEY_DURATION));
                }
                sessions.put(item);
            }
            result.put("access", true);
        } catch (SecurityException denied) {
            result.put("access", false);
        } catch (Exception unexpected) {
            call.reject("MEDIA_SESSION_UNAVAILABLE");
            return;
        }
        result.put("sessions", sessions);
        call.resolve(result);
    }

    /** A real session action is sent only to a currently active package. */
    @PluginMethod
    public void controlMedia(PluginCall call) {
        String requested = call.getString("packageName");
        String action = call.getString("action");
        if (requested == null || requested.length() == 0 || requested.length() > 180 ||
                action == null) { call.reject("INVALID_MEDIA_ACTION"); return; }
        try {
            android.media.session.MediaController selected = null;
            for (android.media.session.MediaController controller : activeMediaControllers()) {
                if (requested.equals(controller.getPackageName())) {
                    selected = controller;
                    break;
                }
            }
            if (selected == null) { call.reject("MEDIA_SESSION_NOT_ACTIVE"); return; }
            android.media.session.PlaybackState state = selected.getPlaybackState();
            if (state == null) { call.reject("MEDIA_STATE_UNAVAILABLE"); return; }
            long supported = state.getActions();
            android.media.session.MediaController.TransportControls controls = selected.getTransportControls();
            switch (action) {
                case "playPause":
                    boolean success =
                        state.getState() == android.media.session.PlaybackState.STATE_PLAYING
                        ? requestControllerPause(selected) : requestControllerPlay(selected);
                    if (!success) { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                    break;
                case "next":
                    if ((supported & android.media.session.PlaybackState.ACTION_SKIP_TO_NEXT) == 0)
                        { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                    controls.skipToNext();
                    break;
                case "previous":
                    if ((supported & android.media.session.PlaybackState.ACTION_SKIP_TO_PREVIOUS) == 0)
                        { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                    controls.skipToPrevious();
                    break;
                case "seek":
                    if ((supported & android.media.session.PlaybackState.ACTION_SEEK_TO) == 0)
                        { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                    Long ms = call.getLong("position");
                    if (ms == null || ms < 0) { call.reject("INVALID_MEDIA_POSITION"); return; }
                    controls.seekTo(ms);
                    break;
                default:
                    call.reject("UNSUPPORTED_MEDIA_ACTION");
                    return;
            }
            call.resolve();
        } catch (SecurityException denied) {
            call.reject("MEDIA_ACCESS_REQUIRED");
        } catch (Exception e) {
            call.reject("MEDIA_CONTROL_FAILED");
        }
    }

    /** User action only; never enables notification access automatically. */
    @PluginMethod
    public void openMediaAccessSettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(
                android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            call.resolve();
        } catch (Exception e) { call.reject("MEDIA_SETTINGS_UNAVAILABLE"); }
    }

}

