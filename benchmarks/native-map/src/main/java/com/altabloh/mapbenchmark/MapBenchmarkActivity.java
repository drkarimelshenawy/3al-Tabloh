package com.altabloh.mapbenchmark;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.maplibre.android.MapLibre;
import org.maplibre.android.camera.CameraPosition;
import org.maplibre.android.camera.CameraUpdateFactory;
import org.maplibre.android.geometry.LatLng;
import org.maplibre.android.maps.MapLibreMap;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;
import org.maplibre.android.module.http.HttpRequestImpl;
import okhttp3.Dispatcher;
import okhttp3.OkHttpClient;

/** Isolated render test. It has no access to the application, trip data or location. */
public final class MapBenchmarkActivity extends Activity {
    private static final String TAG = "TablohNativeMapBench";
    private static final String STYLE_ROOT = "https://tiles.openfreemap.org/styles/";
    private MapView mapView;
    private MapLibreMap map;
    private Button status;
    private boolean dark;
    private boolean offline;
    private boolean styleAccepted;
    private boolean waitingForStyle;
    private long startedAt;
    private long frames;
    private long slowFrames;
    private double maxRenderMs;
    private final Runnable timeout = () -> {
        if (waitingForStyle) showFailure("timeout");
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        MapLibre.getInstance(this);
        Dispatcher dispatcher = new Dispatcher();
        dispatcher.setMaxRequests(4);
        dispatcher.setMaxRequestsPerHost(4);
        HttpRequestImpl.setOkHttpClient(new OkHttpClient.Builder()
            .dispatcher(dispatcher)
            .addInterceptor(chain -> chain.proceed(chain.request().newBuilder()
                .header("User-Agent", "3al-Tabloh-Android-MapBenchmark/1.0").build()))
            .build());
        offline = getIntent().getBooleanExtra("offline", false);
        dark = state != null
            ? state.getBoolean("dark")
            : getIntent().getBooleanExtra("night", (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES);
        FrameLayout screen = new FrameLayout(this);
        screen.setBackgroundColor(Color.rgb(13, 23, 35));
        mapView = new MapView(this);
        screen.addView(mapView, new FrameLayout.LayoutParams(-1, -1));
        mapView.onCreate(state);
        mapView.addOnDidFailLoadingMapListener(error -> {
            if (waitingForStyle) {
                Log.w(TAG, "style_error_detail=" + error);
                showFailure("renderer");
            }
        });
        mapView.addOnDidFinishRenderingFrameListener((fully, encodeSeconds, renderSeconds) -> {
            frames++;
            double frameMs = (encodeSeconds + renderSeconds) * 1000;
            if (frameMs > 16.67) slowFrames++;
            maxRenderMs = Math.max(maxRenderMs, frameMs);
        });
        mapView.addOnDidFinishRenderingMapListener(fully -> {
            if (!fully || !waitingForStyle || !styleAccepted) return;
            waitingForStyle = false;
            mapView.removeCallbacks(timeout);
            status.setVisibility(View.GONE);
            Log.i(TAG, "style_ready_ms=" + (SystemClock.elapsedRealtime() - startedAt)
                + " style=" + styleName() + " source=" + (offline ? "local" : "online"));
        });
        LinearLayout controls = new LinearLayout(this);
        controls.setOrientation(LinearLayout.VERTICAL);
        controls.addView(button(R.string.north, () -> camera(0, null)));
        controls.addView(button(R.string.tilt, () -> {
            if (map != null) camera(null, map.getCameraPosition().tilt == 0 ? 45d : 0d);
        }));
        controls.addView(button(R.string.style, () -> {
            if (map == null) return;
            dark = !dark;
            loadStyle();
        }));
        FrameLayout.LayoutParams controlsLayout = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        controlsLayout.setMargins(dp(12), dp(28), dp(12), 0);
        screen.addView(controls, controlsLayout);

        TextView attribution = new TextView(this);
        attribution.setText(offline ? R.string.attribute_local : R.string.attribute);
        attribution.setTextColor(Color.WHITE);
        attribution.setBackgroundColor(Color.rgb(13, 23, 35));
        attribution.setPadding(dp(6), dp(4), dp(6), dp(4));
        FrameLayout.LayoutParams attributionLayout = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START);
        attributionLayout.setMargins(dp(8), 0, dp(8), dp(36));
        screen.addView(attribution, attributionLayout);

        status = button(R.string.loading, this::loadStyle);
        status.setEnabled(false);
        screen.addView(status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        setContentView(screen);
        mapView.getMapAsync(renderer -> {
            map = renderer;
            if (state == null) {
                LatLng center = offline ? new LatLng(30.045, 31.24) : new LatLng(30.0444, 31.2357);
                map.moveCamera(CameraUpdateFactory.newCameraPosition(new CameraPosition.Builder()
                    .target(center).zoom(offline ? 14 : 13).build()));
            }
            loadStyle();
        });
    }

    private Button button(int label, Runnable action) {
        Button view = new Button(this);
        view.setText(label);
        view.setTextColor(Color.WHITE);
        view.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(22, 38, 58)));
        view.setMinHeight(dp(48));
        view.setOnClickListener(clicked -> action.run());
        return view;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void camera(Integer bearing, Double tilt) {
        if (map == null || waitingForStyle) return;
        CameraPosition current = map.getCameraPosition();
        CameraPosition next = new CameraPosition.Builder(current)
            .bearing(bearing != null ? bearing : current.bearing)
            .tilt(tilt != null ? tilt : current.tilt)
            .build();
        map.animateCamera(CameraUpdateFactory.newCameraPosition(next), 350);
    }

    private void loadStyle() {
        if (map == null) return;
        waitingForStyle = true;
        styleAccepted = false;
        startedAt = SystemClock.elapsedRealtime();
        status.setText(R.string.loading);
        status.setEnabled(false);
        status.setVisibility(View.VISIBLE);
        mapView.removeCallbacks(timeout);
        mapView.postDelayed(timeout, 15000);
        Style.Builder style = new Style.Builder();
        if (offline) style.fromJson(localStyle());
        else style.fromUri(STYLE_ROOT + styleName());
        map.setStyle(style, loaded -> styleAccepted = true);
    }

    private String styleName() { return dark ? "dark" : "liberty"; }

    private String localStyle() {
        String background = dark ? "#142337" : "#f0eee7";
        String roads = dark ? "#91a7bc" : "#566e86";
        return String.format(java.util.Locale.ROOT, """
            {"version":8,"sources":{"cairo":{"type":"geojson","data":"asset://cairo-roads.geojson"}},"layers":[
              {"id":"background","type":"background","paint":{"background-color":"%s"}},
              {"id":"roads","type":"line","source":"cairo","paint":{"line-color":"%s",
               "line-width":["interpolate",["linear"],["zoom"],11,0.5,17,3]}}]}
            """, background, roads);
    }

    private void showFailure(String kind) {
        waitingForStyle = false;
        mapView.removeCallbacks(timeout);
        status.setText(R.string.failed);
        status.setEnabled(true);
        status.setVisibility(View.VISIBLE);
        Log.w(TAG, "style_failed=" + kind);
    }

    @Override protected void onStart() { super.onStart(); mapView.onStart(); }
    @Override protected void onResume() { super.onResume(); mapView.onResume(); }
    @Override protected void onPause() {
        mapView.onPause();
        Log.i(TAG, "rendered_frames=" + frames + " slow_over_16ms=" + slowFrames + " max_render_ms=" + maxRenderMs);
        super.onPause();
    }
    @Override protected void onStop() { mapView.onStop(); super.onStop(); }
    @Override public void onLowMemory() { super.onLowMemory(); mapView.onLowMemory(); }
    @Override protected void onDestroy() { mapView.removeCallbacks(timeout); mapView.onDestroy(); super.onDestroy(); }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putBoolean("dark", dark);
        mapView.onSaveInstanceState(state);
    }
}
