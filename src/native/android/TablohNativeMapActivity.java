package com.altabloh.app;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import org.maplibre.android.MapLibre;
import org.maplibre.android.camera.CameraPosition;
import org.maplibre.android.camera.CameraUpdateFactory;
import org.maplibre.android.geometry.LatLng;
import org.maplibre.android.maps.MapLibreMap;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;

/** Opt-in online map preview. Does not start location, routing, trips or guidance. */
public final class TablohNativeMapActivity extends Activity {
    private static final String STYLE_ROOT = "https://tiles.openfreemap.org/styles/";
    private MapView view;
    private MapLibreMap map;
    private Button status;
    private boolean dark;
    private boolean pending;
    private boolean styleAccepted;
    private int generation;
    private final Runnable timeout = () -> { if (pending) showFailure(); };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (!validRequest(getIntent().getDoubleExtra("lat", Double.NaN),
                          getIntent().getDoubleExtra("lon", Double.NaN),
                          getIntent().getDoubleExtra("zoom", Double.NaN))) {
            finish();
            return;
        }
        dark = getIntent().getBooleanExtra("dark", false);
        MapLibre.getInstance(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(dark ? 0xff142337 : 0xfff0eee7);
        view = new MapView(this);
        view.onCreate(state);
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));
        view.addOnDidFailLoadingMapListener(error -> {
            if (pending) showFailure();
        });
        view.addOnDidFinishRenderingMapListener(fully -> {
            if (!fully || !pending || !styleAccepted) return;
            pending = false;
            view.removeCallbacks(timeout);
            status.setVisibility(View.GONE);
            if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
                CameraPosition camera = map.getCameraPosition();
                boolean matches = camera.target != null
                    && Math.abs(camera.target.getLatitude() - getIntent().getDoubleExtra("lat", 0)) < 0.00015
                    && Math.abs(camera.target.getLongitude() - getIntent().getDoubleExtra("lon", 0)) < 0.00015
                    && Math.abs(camera.zoom - getIntent().getDoubleExtra("zoom", 0)) < 0.01;
                android.util.Log.i("TablohNativeMapPreview", "first_full_render camera_handoff="
                    + (matches ? "ok" : "different"));
            }
        });

        Button close = button(R.string.tabloh_native_map_back);
        close.setOnClickListener(v -> finish());
        FrameLayout.LayoutParams closeLayout = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
        closeLayout.setMargins(dp(12), dp(12), dp(12), 0);
        root.addView(close, closeLayout);
        status = button(R.string.tabloh_native_map_loading);
        status.setOnClickListener(v -> loadStyle());
        root.addView(status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));

        TextView credits = new TextView(this);
        credits.setText("© OpenFreeMap · © OpenStreetMap contributors");
        credits.setTextColor(Color.WHITE);
        credits.setBackgroundColor(0xff142337);
        credits.setPadding(dp(6), dp(4), dp(6), dp(4));
        FrameLayout.LayoutParams creditsLayout = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START);
        creditsLayout.setMargins(dp(8), 0, dp(8), dp(12));
        root.addView(credits, creditsLayout);
        setContentView(root);

        view.getMapAsync(renderer -> {
            if (isFinishing() || isDestroyed()) return;
            map = renderer;
            double lat = getIntent().getDoubleExtra("lat", 0.0);
            double lon = getIntent().getDoubleExtra("lon", 0.0);
            double zoom = getIntent().getDoubleExtra("zoom", 12.0);
            double bearing = 0;
            if (state != null && state.containsKey("previewLat")) {
                lat = state.getDouble("previewLat"); lon = state.getDouble("previewLon");
                zoom = state.getDouble("previewZoom"); bearing = state.getDouble("previewBearing");
            }
            map.moveCamera(CameraUpdateFactory.newCameraPosition(new CameraPosition.Builder()
                .target(new LatLng(lat, lon)).zoom(zoom).bearing(bearing).build()));
            loadStyle();
        });
    }

    static boolean validRequest(double lat, double lon, double zoom) {
        return Double.isFinite(lat) && Double.isFinite(lon) && Double.isFinite(zoom)
            && Math.abs(lat) <= 85.051129 && Math.abs(lon) <= 180 && zoom >= 2 && zoom <= 19;
    }

    private Button button(int label) {
        Button b = new Button(this);
        b.setMinHeight(dp(48));
        b.setText(label);
        b.setTextColor(Color.WHITE);
        b.setBackgroundTintList(ColorStateList.valueOf(0xff16263a));
        return b;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private void loadStyle() {
        if (map == null) return;
        final int request = ++generation;
        pending = true;
        styleAccepted = false;
        status.setText(R.string.tabloh_native_map_loading);
        status.setVisibility(View.VISIBLE);
        status.setEnabled(false);
        view.removeCallbacks(timeout);
        view.postDelayed(timeout, 20000);
        map.setStyle(new Style.Builder().fromUri(STYLE_ROOT + (dark ? "dark" : "liberty")),
            style -> { if (pending && request == generation) styleAccepted = true; });
    }

    private void showFailure() {
        pending = false;
        view.removeCallbacks(timeout);
        status.setVisibility(View.VISIBLE);
        status.setEnabled(true);
        status.setText(R.string.tabloh_native_map_retry);
    }

    @Override protected void onStart() { super.onStart(); if (view != null) view.onStart(); }
    @Override protected void onResume() { super.onResume(); if (view != null) view.onResume(); }
    @Override protected void onPause() { if (view != null) view.onPause(); super.onPause(); }
    @Override protected void onStop() { if (view != null) view.onStop(); super.onStop(); }
    @Override public void onLowMemory() { super.onLowMemory(); if (view != null) view.onLowMemory(); }
    @Override protected void onDestroy() {
        if (view != null) { pending = false; view.removeCallbacks(timeout); view.onDestroy(); }
        super.onDestroy();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (map != null) {
            CameraPosition camera = map.getCameraPosition();
            if (camera.target != null) {
                state.putDouble("previewLat", camera.target.getLatitude());
                state.putDouble("previewLon", camera.target.getLongitude());
                state.putDouble("previewZoom", camera.zoom);
                state.putDouble("previewBearing", camera.bearing);
            }
        }
        if (view != null) view.onSaveInstanceState(state);
    }
}
