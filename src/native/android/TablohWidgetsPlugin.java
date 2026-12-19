package com.altabloh.app;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Outline;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.SizeF;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.WebViewListener;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

/** Android widget hosting belongs to AutoHome, not Drive Mode or other app pages. */
@CapacitorPlugin(name = "TablohWidgets")
public final class TablohWidgetsPlugin extends Plugin {
    private static final int HOST_ID = 41380;
    static final int CONFIGURE_REQUEST = 41381;
    private static final int MAX_VISIBLE = 12;
    private static final int MAX_INSTANCES = 128;
    private final AtomicInteger generation = new AtomicInteger();
    private final AtomicInteger document = new AtomicInteger();
    private final Map<Integer, SlotFrame> frames = new HashMap<>();
    private Host host;
    private AppWidgetManager manager;
    private SharedPreferences state;
    private boolean foreground, loading, listening, installedListener;
    private Binding pending;

    private static final class Host extends AppWidgetHost {
        Host(Context context) { super(context, HOST_ID); }
        void forgetViews() { clearViews(); }
    }
    private static final class SlotFrame extends FrameLayout {
        boolean interactive;
        int lastWidth = -1, lastHeight = -1;
        float radius;
        AppWidgetHostView widget;
        SlotFrame(Context context) {
            super(context);
            setClipChildren(true);
            setClipToPadding(true);
            setClipToOutline(true);
            setOutlineProvider(new ViewOutlineProvider() {
                @Override public void getOutline(View view, Outline outline) {
                    outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
                }
            });
        }
        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            return interactive && super.dispatchTouchEvent(event);
        }
        @Override public boolean dispatchGenericMotionEvent(MotionEvent event) {
            return interactive && super.dispatchGenericMotionEvent(event);
        }
    }
    private static final class Binding {
        final int id, document;
        final PluginCall call;
        final ComponentName key;
        Binding(int id, int document, PluginCall call, ComponentName key) {
            this.id = id; this.document = document; this.call = call; this.key = key;
        }
    }

    private final WebViewListener pageListener = new WebViewListener() {
        @Override public void onPageStarted(WebView web) {
            generation.incrementAndGet();
            document.incrementAndGet();
            loading = true;
            hideAll(true);
            if (pending != null) abandon("widget-inactive");
        }
        @Override public void onPageLoaded(WebView web) {
            loading = false;
            if (active()) notifyListeners("widgetsResume", new JSObject());
        }
        @Override public boolean onRenderProcessGone(WebView web, android.webkit.RenderProcessGoneDetail detail) {
            onPageStarted(web);
            return false;
        }
    };

    private WebView web() { return getBridge() == null ? null : getBridge().getWebView(); }
    private boolean autoHome() {
        WebView view = web();
        if (loading || view == null || view.getUrl() == null) return false;
        Uri uri = Uri.parse(view.getUrl());
        return "https".equals(uri.getScheme()) && "localhost".equals(uri.getAuthority())
                && "/cockpit/index.html".equals(uri.getPath()) && "autohome".equals(uri.getQueryParameter("mode"));
    }
    private boolean active() {
        Activity activity = getActivity();
        return foreground && activity != null && !activity.isFinishing() && !activity.isDestroyed() && autoHome();
    }
    private void services() {
        if (host != null) return;
        Context context = getContext();
        manager = AppWidgetManager.getInstance(context);
        host = new Host(context);
        state = context.getSharedPreferences("tabloh-autohome-widget-host", Context.MODE_PRIVATE);
        int abandoned = state.getInt("pending", 0);
        if (abandoned > 0 && !owns(abandoned)) delete(abandoned);
        if (abandoned > 0) state.edit().remove("pending").apply();
    }
    private boolean owns(int id) { return id > 0 && state.getBoolean("id:" + id, false); }
    private void delete(int id) {
        try { host.deleteAppWidgetId(id); } catch (RuntimeException ignored) { }
    }
    private void onActive(PluginCall call, Runnable work) {
        final int token = generation.get();
        Activity activity = getActivity();
        if (activity == null) { call.reject("widget-inactive"); return; }
        activity.runOnUiThread(() -> {
            if (token != generation.get() || !active()) { call.reject("widget-inactive"); return; }
            try { services(); work.run(); }
            catch (RuntimeException failure) { call.reject("widget-unavailable"); }
        });
    }
    private static String clean(CharSequence value, String fallback) {
        if (value == null) return fallback;
        String text = value.toString().replaceAll("[\\p{Cc}\\u202a-\\u202e\\u2066-\\u2069]", "").trim();
        return text.isEmpty() ? fallback : text.substring(0, Math.min(120, text.length()));
    }
    private JSObject describe(AppWidgetProviderInfo info) {
        PackageManager pm = getContext().getPackageManager();
        String pkg = info.provider.getPackageName(), app = pkg;
        try { app = clean(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)), pkg); }
        catch (PackageManager.NameNotFoundException ignored) { }
        JSObject result = new JSObject();
        result.put("key", info.provider.flattenToString());
        result.put("app", app);
        result.put("label", clean(info.loadLabel(pm), app));
        // Android exposes provider sizes in pixels for the device; the bridge reports dp.
        float density = getContext().getResources().getDisplayMetrics().density;
        result.put("minWidth", dp(info.minWidth, density));
        result.put("minHeight", dp(info.minHeight, density));
        result.put("minResizeWidth", dp(info.minResizeWidth, density));
        result.put("minResizeHeight", dp(info.minResizeHeight, density));
        result.put("maxResizeWidth", Build.VERSION.SDK_INT >= 31 ? dp(info.maxResizeWidth, density) : 0);
        result.put("maxResizeHeight", Build.VERSION.SDK_INT >= 31 ? dp(info.maxResizeHeight, density) : 0);
        result.put("resizeMode", info.resizeMode & 3);
        return result;
    }
    private static int dp(int pixels, float density) { return Math.max(0, Math.round(pixels / density)); }
    private AppWidgetProviderInfo find(String key) {
        if (key == null || key.length() > 400) return null;
        ComponentName component = ComponentName.unflattenFromString(key);
        if (component == null) return null;
        for (AppWidgetProviderInfo info : manager.getInstalledProviders())
            if (component.equals(info.provider)) return info;
        return null;
    }

    @PluginMethod public void listProviders(PluginCall call) {
        onActive(call, () -> {
            JSONArray rows = new JSONArray();
            for (AppWidgetProviderInfo info : manager.getInstalledProviders()) {
                if (info.provider == null) continue;
                if ((info.widgetCategory & AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN) == 0) continue;
                try { rows.put(describe(info)); } catch (RuntimeException ignored) { }
            }
            JSObject result = new JSObject(); result.put("providers", rows); call.resolve(result);
        });
    }

    @PluginMethod public void preview(PluginCall call) {
        onActive(call, () -> {
            AppWidgetProviderInfo info = find(call.getString("key"));
            if (info == null) { call.reject("widget-provider-unavailable"); return; }
            int density = getContext().getResources().getDisplayMetrics().densityDpi;
            Drawable picture = info.loadPreviewImage(getContext(), density);
            if (picture == null) picture = info.loadIcon(getContext(), density);
            JSObject result = new JSObject();
            if (picture != null && picture.getIntrinsicWidth() > 0 && picture.getIntrinsicHeight() > 0) {
                float scale = Math.min(1f, 256f / Math.max(picture.getIntrinsicWidth(), picture.getIntrinsicHeight()));
                int width = Math.max(1, Math.round(picture.getIntrinsicWidth() * scale));
                int height = Math.max(1, Math.round(picture.getIntrinsicHeight() * scale));
                Bitmap image = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                try {
                    picture.setBounds(0, 0, width, height);
                    picture.draw(new Canvas(image));
                    ByteArrayOutputStream data = new ByteArrayOutputStream();
                    image.compress(Bitmap.CompressFormat.PNG, 100, data);
                    result.put("image", "data:image/png;base64," + Base64.encodeToString(data.toByteArray(), Base64.NO_WRAP));
                } finally { image.recycle(); }
            }
            call.resolve(result);
        });
    }

    @PluginMethod public void bind(PluginCall call) {
        onActive(call, () -> {
            if (pending != null) { call.reject("widget-binding-busy"); return; }
            if (state.getAll().size() >= MAX_INSTANCES) { call.reject("widget-limit"); return; }
            AppWidgetProviderInfo info = find(call.getString("key"));
            if (info == null || (info.widgetCategory & AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN) == 0) {
                call.reject("widget-provider-unavailable"); return;
            }
            final int id = host.allocateAppWidgetId();
            if (id <= 0) { call.reject("widget-unavailable"); return; }
            pending = new Binding(id, document.get(), call, info.provider);
            if (!state.edit().putInt("pending", id).commit()) { abandon("widget-unavailable"); return; }
            Bundle options = new Bundle();
            options.putInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY, AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN);
            try {
                if (manager.bindAppWidgetIdIfAllowed(id, info.provider, options)) {
                    configureOrComplete();
                } else {
                    Intent intent = new Intent(AppWidgetManager.ACTION_APPWIDGET_BIND)
                            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_PROVIDER, info.provider)
                            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_OPTIONS, options);
                    startActivityForResult(call, intent, "bindingResult");
                }
            } catch (RuntimeException unavailable) { abandon("widget-bind-unavailable"); }
        });
    }
    @ActivityCallback private void bindingResult(PluginCall call, ActivityResult result) {
        if (pending == null || pending.call != call) return;
        if (result.getResultCode() != Activity.RESULT_OK) { abandon("widget-cancelled"); return; }
        Intent answer = result.getData();
        if (answer != null && answer.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, pending.id) != pending.id) {
            abandon("widget-binding-invalid"); return;
        }
        configureOrComplete();
    }
    private AppWidgetProviderInfo bound() {
        if (pending == null || pending.document != document.get() || !autoHome()) return null;
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(pending.id);
        return info != null && pending.key.equals(info.provider) ? info : null;
    }
    private void configureOrComplete() {
        try {
            AppWidgetProviderInfo info = bound();
            if (info == null) { abandon("widget-binding-invalid"); return; }
            boolean optional = Build.VERSION.SDK_INT >= 31 && (info.widgetFeatures
                    & (AppWidgetProviderInfo.WIDGET_FEATURE_CONFIGURATION_OPTIONAL | AppWidgetProviderInfo.WIDGET_FEATURE_RECONFIGURABLE))
                    == (AppWidgetProviderInfo.WIDGET_FEATURE_CONFIGURATION_OPTIONAL | AppWidgetProviderInfo.WIDGET_FEATURE_RECONFIGURABLE);
            if (info.configure == null || optional) { complete(info); return; }
            host.startAppWidgetConfigureActivityForResult(getActivity(), pending.id, 0, CONFIGURE_REQUEST, null);
        } catch (RuntimeException failure) { abandon("widget-config-unavailable"); }
    }
    void configurationResult(int result, Intent intent) {
        if (pending == null) return;
        if (result != Activity.RESULT_OK) { abandon("widget-cancelled"); return; }
        try {
            if (intent != null && intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, pending.id) != pending.id) {
                abandon("widget-binding-invalid"); return;
            }
            AppWidgetProviderInfo info = bound();
            if (info == null) { abandon("widget-binding-invalid"); return; }
            complete(info);
        } catch (RuntimeException failure) { abandon("widget-config-unavailable"); }
    }
    private void complete(AppWidgetProviderInfo info) {
        Binding current = pending;
        JSObject result = describe(info); result.put("id", current.id);
        if (!state.edit().putBoolean("id:" + current.id, true).remove("pending").commit()) {
            abandon("widget-unavailable"); return;
        }
        pending = null;
        current.call.resolve(result);
    }
    private void abandon(String reason) {
        Binding current = pending;
        if (current == null) return;
        pending = null;
        delete(current.id);
        state.edit().remove("pending").apply();
        current.call.reject(reason);
    }

    @PluginMethod public void remove(PluginCall call) {
        onActive(call, () -> {
            int id = call.getInt("id", 0);
            if (!owns(id)) { call.reject("widget-not-owned"); return; }
            detach(id); delete(id); state.edit().remove("id:" + id).apply(); call.resolve();
        });
    }

    @PluginMethod public void sync(PluginCall call) {
        final JSONArray rows = call.getData().optJSONArray("widgets");
        if (rows == null || rows.length() > MAX_VISIBLE) { call.reject("widget-invalid-layout"); return; }
        onActive(call, () -> applyLayout(call, rows));
    }
    private static int clamp(int v, int min, int max) { return Math.max(min, Math.min(max, v)); }
    private void applyLayout(PluginCall call, JSONArray rows) {
        WebView view = web();
        View content = getActivity().findViewById(android.R.id.content);
        if (!(content instanceof FrameLayout) || view.getWidth() <= 0 || view.getHeight() <= 0) {
            hideAll(false); call.reject("widget-no-viewport"); return;
        }
        FrameLayout parent = (FrameLayout) content;
        int[] webOrigin = new int[2], parentOrigin = new int[2];
        view.getLocationInWindow(webOrigin); parent.getLocationInWindow(parentOrigin);
        int x0 = webOrigin[0] - parentOrigin[0], y0 = webOrigin[1] - parentOrigin[1];
        Set<Integer> present = new HashSet<>();
        JSONArray shown = new JSONArray(), missing = new JSONArray();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            int id = row.optInt("id", 0);
            if (!owns(id) || present.contains(id)) continue;
            AppWidgetProviderInfo info = manager.getAppWidgetInfo(id);
            if (info == null) { missing.put(id); continue; }
            double x = row.optDouble("left"), y = row.optDouble("top"), w = row.optDouble("width"), h = row.optDouble("height");
            double viewport = row.optDouble("viewportWidth");
            if (!(Double.isFinite(x) && Double.isFinite(y) && w > 0 && h > 0 && w < 20000 && h < 20000
                    && viewport >= 20 && viewport < 20000 && Math.abs(x) < 20000 && Math.abs(y) < 20000)) continue;
            double scale = view.getWidth() / viewport;
            int left = clamp((int) Math.ceil(x * scale), 0, view.getWidth());
            int top = clamp((int) Math.ceil(y * scale), 0, view.getHeight());
            int right = clamp((int) Math.floor((x+w) * scale), 0, view.getWidth());
            int bottom = clamp((int) Math.floor((y+h) * scale), 0, view.getHeight());
            // Never shrink only the native layer when part of its backing cell is outside the window.
            if (x * scale < -1 || y * scale < -1 || (x+w)*scale > view.getWidth()+1 ||
                    (y+h)*scale > view.getHeight()+1 || left >= right || top >= bottom) continue;
            SlotFrame frame = frames.get(id);
            try {
                if (frame == null) {
                    frame = new SlotFrame(parent.getContext());
                    frame.widget = host.createView(parent.getContext(), id, info);
                    frame.addView(frame.widget, new FrameLayout.LayoutParams(-1, -1));
                    frames.put(id, frame);
                }
                frame.interactive = row.optBoolean("interactive", false);
                frame.setDescendantFocusability(frame.interactive ? ViewGroup.FOCUS_AFTER_DESCENDANTS : ViewGroup.FOCUS_BLOCK_DESCENDANTS);
                frame.setImportantForAccessibility(frame.interactive ? View.IMPORTANT_FOR_ACCESSIBILITY_AUTO : View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
                frame.radius = (float)Math.min(Math.min(right-left, bottom-top)/2d,
                        Math.max(0, row.optDouble("radius", 0)*scale));
                frame.invalidateOutline();
                FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(right-left, bottom-top, android.view.Gravity.TOP | android.view.Gravity.LEFT);
                params.leftMargin = x0 + left; params.topMargin = y0 + top;
                if (frame.getParent() == null) parent.addView(frame, params);
                else {
                    FrameLayout.LayoutParams old = (FrameLayout.LayoutParams)frame.getLayoutParams();
                    if (old.width != params.width || old.height != params.height || old.leftMargin != params.leftMargin || old.topMargin != params.topMargin)
                        frame.setLayoutParams(params);
                }
                float density = getContext().getResources().getDisplayMetrics().density;
                int widthDp = dp(params.width, density), heightDp = dp(params.height, density);
                if (frame.lastWidth != widthDp || frame.lastHeight != heightDp) {
                    if (Build.VERSION.SDK_INT >= 31)
                        frame.widget.updateAppWidgetSize(null, Collections.singletonList(new SizeF(widthDp, heightDp)));
                    else
                        frame.widget.updateAppWidgetSize(null, widthDp, heightDp, widthDp, heightDp);
                    frame.lastWidth = widthDp; frame.lastHeight = heightDp;
                }
                frame.setVisibility(View.VISIBLE);
                present.add(id); shown.put(id);
            } catch (RuntimeException unavailable) { if (frame != null) frame.setVisibility(View.GONE); }
        }
        for (Map.Entry<Integer, SlotFrame> entry : frames.entrySet())
            if (!present.contains(entry.getKey())) entry.getValue().setVisibility(View.GONE);
        listen(!present.isEmpty());
        JSObject response = new JSObject(); response.put("shown", shown); response.put("missing", missing); call.resolve(response);
    }
    private void detach(int id) {
        SlotFrame frame = frames.remove(id);
        if (frame != null && frame.getParent() instanceof ViewGroup) ((ViewGroup) frame.getParent()).removeView(frame);
    }
    private void listen(boolean wanted) {
        if (host == null || wanted == listening) return;
        try {
            if (wanted) host.startListening(); else host.stopListening();
            listening = wanted;
        } catch (RuntimeException ignored) { }
    }
    private void hideAll(boolean detach) {
        for (SlotFrame frame : frames.values()) {
            frame.setVisibility(View.GONE);
            if (detach && frame.getParent() instanceof ViewGroup) ((ViewGroup) frame.getParent()).removeView(frame);
        }
        listen(false);
        if (detach) {
            frames.clear();
            if (host != null) host.forgetViews();
        }
    }
    @Override protected void handleOnResume() {
        super.handleOnResume();
        if (!installedListener && getBridge() != null) {
            getBridge().addWebViewListener(pageListener);
            installedListener = true;
        }
        foreground = true;
        if (active()) notifyListeners("widgetsResume", new JSObject());
    }
    @Override protected void handleOnPause() {
        foreground = false;
        generation.incrementAndGet();
        hideAll(false);
        super.handleOnPause();
    }
    @Override protected void handleOnDestroy() {
        foreground = false;
        generation.incrementAndGet();
        document.incrementAndGet();
        hideAll(true);
        if (installedListener && getBridge() != null) getBridge().removeWebViewListener(pageListener);
        if (pending != null) abandon("widget-inactive");
        super.handleOnDestroy();
    }
}

