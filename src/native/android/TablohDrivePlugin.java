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
                    if (state.getState() == android.media.session.PlaybackState.STATE_PLAYING) {
                        if ((supported & (android.media.session.PlaybackState.ACTION_PAUSE |
                                android.media.session.PlaybackState.ACTION_PLAY_PAUSE)) == 0)
                            { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                        controls.pause();
                    } else {
                        if ((supported & (android.media.session.PlaybackState.ACTION_PLAY |
                                android.media.session.PlaybackState.ACTION_PLAY_PAUSE)) == 0)
                            { call.reject("UNSUPPORTED_MEDIA_ACTION"); return; }
                        controls.play();
                    }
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
