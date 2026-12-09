package com.altabloh.app;

import android.app.Activity;
import android.os.SystemClock;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import java.util.function.BiConsumer;
import org.maplibre.android.MapLibre;
import org.maplibre.android.camera.CameraPosition;
import org.maplibre.android.camera.CameraUpdateFactory;
import org.maplibre.android.geometry.LatLng;
import org.maplibre.android.geometry.LatLngBounds;
import org.maplibre.android.maps.MapLibreMap;
import org.maplibre.android.maps.MapLibreMapOptions;
import org.maplibre.android.maps.MapView;
import org.maplibre.android.maps.Style;
import org.maplibre.android.style.layers.CircleLayer;
import org.maplibre.android.style.layers.SymbolLayer;
import org.maplibre.android.style.expressions.Expression;
import org.maplibre.android.style.layers.LineLayer;
import org.maplibre.android.style.sources.GeoJsonSource;
import org.json.JSONArray;
import static org.maplibre.android.style.layers.PropertyFactory.*;

/** One renderer for the navigation panel, independent of the existing location subscription. */
final class TablohNavigationMap {
    private static final String STYLE_ROOT = "https://tiles.openfreemap.org/styles/";
    private static final String EMPTY = "{\"type\":\"FeatureCollection\",\"features\":[]}";
    private static final String OFFLINE = "{\"version\":8,\"sources\":{},\"layers\":["
        + "{\"id\":\"background\",\"type\":\"background\",\"paint\":{\"background-color\":\"#152739\"}}]}";
    private final Activity activity;
    private final WebView web;
    private final BiConsumer<String, JSObject> event;
    private final FrameLayout frame;
    private final MapView view;
    private final Button status;
    private final Runnable timeout = this::failed;
    private MapLibreMap map;
    private Style style;
    private FrameLayout.LayoutParams lastBounds;
    private boolean running;
    private boolean compact;
    private boolean destroyed;
    private String mode;
    private String requestedMode;
    private String requestedOfflinePackage;
    private String offlineTheme = "day";
    private boolean awaitingRender;
    private int styleRevision;
    private String route = EMPTY;
    private String roads = EMPTY;
    private final TextView credits;
    private String vehicle = EMPTY;
    private LatLng drawnVehicle;
    private LatLng fromVehicle;
    private LatLng toVehicle;
    private double vehicleBearing = Double.NaN;
    private long motionStart;
    private long motionMillis;
    private final Runnable nextVehicleFrame = this::advanceVehicle;
    private String destination = EMPTY;
    private JSObject pendingCamera;
    private JSObject pendingFit;
    private boolean stale;

    TablohNavigationMap(Activity activity, WebView web, BiConsumer<String, JSObject> event) {
        this.activity = activity;
        this.web = web;
        this.event = event;
        MapLibre.getInstance(activity);
        frame = new FrameLayout(activity) {
            @Override public boolean dispatchTouchEvent(MotionEvent event) {
                return !compact && super.dispatchTouchEvent(event);
            }
        };
        frame.setVisibility(View.INVISIBLE);
        view = new MapView(activity, MapLibreMapOptions.createFromAttributes(activity, null).textureMode(true));
        view.onCreate(null);
        view.addOnLayoutChangeListener((v, l, t, r, b, pl, pt, pr, pb) -> applyPendingCamera());
        frame.addView(view, new FrameLayout.LayoutParams(-1, -1));
        status = new Button(activity);
        status.setText(R.string.tabloh_native_map_loading);
        status.setOnClickListener(v -> loadStyle());
        frame.addView(status, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        credits = new TextView(activity);
        credits.setTextColor(Color.WHITE);
        credits.setTextSize(10);
        credits.setPadding(dp(4), dp(2), dp(4), dp(2));
        credits.setBackgroundColor(0xe6152739);
        frame.addView(credits, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START));
        ((FrameLayout) activity.findViewById(android.R.id.content)).addView(frame, new FrameLayout.LayoutParams(0, 0));
        view.addOnDidFailLoadingMapListener(error -> failed());
        view.addOnDidFinishRenderingMapListener(fully -> {
            if (!fully || style == null || !awaitingRender) return;
            awaitingRender = false;
            view.removeCallbacks(timeout);
            status.setVisibility(View.GONE);
            if ((activity.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
                android.util.Log.i("TablohNavigationMap", "first_full_render");
            }
        });
        view.getMapAsync(renderer -> {
            if (destroyed) return;
            map = renderer;
            map.getUiSettings().setCompassEnabled(true);
            map.getUiSettings().setTiltGesturesEnabled(true);
            map.setMinZoomPreference(2);
            map.setMaxZoomPreference(19);
            map.addOnMapClickListener(point -> {
                sendPoint("mapPick", point);
                return true;
            });
            map.addOnMapLongClickListener(point -> {
                sendPoint("mapPick", point);
                return true;
            });
            map.addOnCameraMoveStartedListener(reason -> {
                if (reason == MapLibreMap.OnCameraMoveStartedListener.REASON_API_GESTURE) event.accept("mapGestureStart", new JSObject());
            });
            map.addOnCameraIdleListener(() -> {
                CameraPosition camera = map.getCameraPosition();
                if (camera.target != null) {
                    event.accept("mapGesture", new JSObject().put("lat", camera.target.getLatitude())
                        .put("lon", camera.target.getLongitude()).put("zoom", camera.zoom)
                        .put("bearing", camera.bearing).put("tilt", camera.tilt));
                }
            });
            applyPendingCamera();
            loadStyle();
        });
    }

    private void sendPoint(String name, LatLng point) {
        event.accept(name, new JSObject().put("lat", point.getLatitude()).put("lon", point.getLongitude()));
    }

    void layout(JSObject bounds, String nextMode) {
        mode = nextMode;
        offlineTheme = bounds.optBoolean("dark") ? "night" : "day";
        compact = bounds.optBoolean("compact");
        updateCredits();
        double width = bounds.optDouble("viewportWidth");
        double scale = web.getWidth() / width;
        if (!Double.isFinite(scale) || scale <= 0) {
            hide();
            return;
        }
        int left = (int) Math.round(bounds.optDouble("left") * scale);
        int right = (int) Math.round(bounds.optDouble("right") * scale);
        int top = (int) Math.round(bounds.optDouble("top") * scale);
        int bottom = (int) Math.round(bounds.optDouble("bottom") * scale);
        left = Math.max(0, left);
        right = Math.min(web.getWidth(), right);
        top = Math.max(0, top);
        bottom = Math.min(web.getHeight(), bottom);
        if (right <= left || bottom <= top) {
            hide();
            return;
        }
        int[] webPosition = new int[2];
        int[] parentPosition = new int[2];
        web.getLocationInWindow(webPosition);
        ((View) frame.getParent()).getLocationInWindow(parentPosition);
        FrameLayout.LayoutParams position = new FrameLayout.LayoutParams(right - left, bottom - top, Gravity.TOP | Gravity.LEFT);
        position.leftMargin = left + webPosition[0] - parentPosition[0];
        position.topMargin = top + webPosition[1] - parentPosition[1];
        if (lastBounds == null || lastBounds.width != position.width || lastBounds.height != position.height
                || lastBounds.leftMargin != position.leftMargin || lastBounds.topMargin != position.topMargin) {
            lastBounds = position;
            frame.setLayoutParams(position);
        }
        if (!running) {
            frame.setVisibility(View.VISIBLE);
            view.onStart();
            view.onResume();
            running = true;
        }
        if (!mode.equals(requestedMode) || ("offline".equals(mode) && !offlinePackageName().equals(requestedOfflinePackage))) loadStyle();
    }

    void camera(JSObject data) {
        pendingCamera = data;
        pendingFit = null;
        applyPendingCamera();
    }

    void fit(JSObject bounds) {
        pendingCamera = null;
        pendingFit = bounds;
        if (map != null) view.post(this::applyPendingCamera);
    }

    private void applyPendingCamera() {
        if (map == null) return;
        if (pendingCamera != null) {
            JSObject data = pendingCamera;
            pendingCamera = null;
            LatLng target = point(data);
            if (target == null) return;
            CameraPosition.Builder camera = new CameraPosition.Builder(map.getCameraPosition())
                .target(target).zoom(Math.max(2, Math.min(19, data.optDouble("zoom", 15))))
                .bearing(data.optDouble("bearing", 0)).tilt(data.optDouble("tilt", 0));
            if (data.optBoolean("animate")) map.easeCamera(CameraUpdateFactory.newCameraPosition(camera.build()), 550);
            else map.moveCamera(CameraUpdateFactory.newCameraPosition(camera.build()));
        }
        if (pendingFit != null && view.getWidth() > 0 && view.getHeight() > 0) {
            JSObject data = pendingFit;
            pendingFit = null;
            double south = data.optDouble("south"), west = data.optDouble("west");
            double north = data.optDouble("north"), east = data.optDouble("east");
            if (!TablohNativeMapActivity.validRequest(south, west, 11)
                    || !TablohNativeMapActivity.validRequest(north, east, 11) || south > north || west > east) return;
            if (north == south && east == west) {
                map.moveCamera(CameraUpdateFactory.newLatLngZoom(new LatLng(south, west), 16));
                return;
            }
            int padding = Math.min(dp(30), Math.min(view.getWidth(), view.getHeight()) / 4);
            map.moveCamera(CameraUpdateFactory.newLatLngBounds(new LatLngBounds.Builder()
                .include(new LatLng(south, west)).include(new LatLng(north, east)).build(), padding));
        }
    }

    void draw(JSObject data) {
        if (data.has("roads")) {
            JSONArray segments = data.optJSONArray("roads");
            roads = segments != null && segments.length() > 0 && segments.length() <= 32000
                ? "{\"type\":\"MultiLineString\",\"coordinates\":" + segments + "}" : EMPTY;
            source("tabloh-offline-roads", roads);
            updateCredits();
        }
        if (data.has("route")) {
            JSONArray points = data.optJSONArray("route");
            route = points != null && points.length() >= 2 && points.length() <= 20000
                ? "{\"type\":\"LineString\",\"coordinates\":" + points + "}" : EMPTY;
            source("tabloh-route", route);
            updateCredits();
        }
        if (data.has("destination")) {
            destination = pointGeometry(data.getJSObject("destination"));
            source("tabloh-destination", destination);
        }
        if (data.has("vehicle")) {
            stale = data.optBoolean("stale");
            updateVehicle(data.getJSObject("vehicle"), data.optLong("duration", 0));
            if (style != null) {
                CircleLayer marker = style.getLayerAs("tabloh-vehicle");
                if (marker != null) marker.setProperties(circleColor(stale ? 0xff687783 : 0xff1479dd));
            }
        }
    }

    private void updateCredits() {
        boolean offline = "offline".equals(mode);
        String attribution = offline ? "© OpenStreetMap contributors" : "OpenFreeMap · © OpenStreetMap contributors";
        credits.setText(attribution);
        credits.setVisibility(offline && EMPTY.equals(roads) && EMPTY.equals(route) && !TripPackageStore.mapFile(activity).isFile() ? View.GONE : View.VISIBLE);
    }

    private static LatLng point(JSObject data) {
        if (data == null) return null;
        double lat = data.optDouble("lat"), lon = data.optDouble("lon");
        return TablohNativeMapActivity.validRequest(lat, lon, 11) ? new LatLng(lat, lon) : null;
    }

    private static String pointGeometry(JSObject data) {
        LatLng p = point(data);
        return p == null ? EMPTY : "{\"type\":\"Point\",\"coordinates\":["
            + p.getLongitude() + "," + p.getLatitude() + "]}";
    }

    private void updateVehicle(JSObject fix, long duration) {
        view.removeCallbacks(nextVehicleFrame);
        fromVehicle = drawnVehicle;
        toVehicle = point(fix);
        vehicleBearing = stale || fix == null ? Double.NaN : fix.optDouble("heading");
        motionStart = SystemClock.uptimeMillis();
        motionMillis = running && !stale && fromVehicle != null && toVehicle != null
            ? Math.max(0, Math.min(900, duration)) : 0;
        advanceVehicle();
    }

    private void advanceVehicle() {
        double fraction = motionMillis == 0 ? 1 : Math.min(1, (SystemClock.uptimeMillis() - motionStart) / (double) motionMillis);
        drawnVehicle = toVehicle;
        if (fraction < 1) {
            double lat = fromVehicle.getLatitude() + fraction * (toVehicle.getLatitude() - fromVehicle.getLatitude());
            double delta = (toVehicle.getLongitude() - fromVehicle.getLongitude() + 540) % 360 - 180;
            double lon = (fromVehicle.getLongitude() + fraction * delta + 540) % 360 - 180;
            drawnVehicle = new LatLng(lat, lon);
        }
        vehicle = EMPTY;
        if (drawnVehicle != null) {
            String props = vehicleBearing >= 0 && vehicleBearing < 360 ? "{\"bearing\":" + vehicleBearing + "}" : "{}";
            vehicle = "{\"type\":\"Feature\",\"geometry\":{\"type\":\"Point\",\"coordinates\":["
                + drawnVehicle.getLongitude() + "," + drawnVehicle.getLatitude() + "]},\"properties\":" + props + "}";
        }
        source("tabloh-vehicle", vehicle);
        if (fraction < 1) view.postDelayed(nextVehicleFrame, 32);
    }

    private static Bitmap vehicleArrow() {
        Bitmap marker = Bitmap.createBitmap(18, 18, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(marker);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(Color.WHITE);
        Path arrow = new Path();
        arrow.moveTo(9, 2);
        arrow.lineTo(15, 15);
        arrow.lineTo(9, 12);
        arrow.lineTo(3, 15);
        arrow.close();
        canvas.drawPath(arrow, paint);
        return marker;
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }

    private void source(String id, String json) {
        if (style == null) return;
        GeoJsonSource layer = style.getSourceAs(id);
        if (layer != null) layer.setGeoJson(json);
    }

    private String offlinePackageName() {
        java.io.File archive = TripPackageStore.mapFile(activity);
        return (archive.isFile() ? archive.getName() : "") + "/" + offlineTheme;
    }

    private String offlineStyle() {
        java.io.File mapFile = TripPackageStore.mapFile(activity);
        if (!mapFile.isFile()) return OFFLINE;
        try {
            return TripPackageStore.asset(activity, "tabloh-trip/" + offlineTheme + ".json")
                .replace("file:///TABLOH_MAP_FILE", android.net.Uri.fromFile(mapFile).toString());
        } catch (java.io.IOException e) { return OFFLINE; }
    }

    private void loadStyle() {
        if (map == null || !running || mode == null) return;
        requestedMode = mode;
        requestedOfflinePackage = "offline".equals(mode) ? offlinePackageName() : "";
        int request = ++styleRevision;
        style = null;
        boolean offline = "offline".equals(mode);
        awaitingRender = true;
        status.setVisibility(View.VISIBLE);
        status.setText(R.string.tabloh_native_map_loading);
        status.setEnabled(false);
        view.removeCallbacks(timeout);
        view.postDelayed(timeout, 20000);
        Style.Builder builder = new Style.Builder();
        if (offline) builder.fromJson(offlineStyle());
        else builder.fromUri(STYLE_ROOT + ("dark".equals(mode) ? "dark" : "liberty"));
        map.setStyle(builder, loaded -> {
            if (destroyed || request != styleRevision) return;
            style = loaded;
            loaded.addSource(new GeoJsonSource("tabloh-offline-roads", roads));
            loaded.addLayer(new LineLayer("tabloh-offline-roads", "tabloh-offline-roads").withProperties(
                lineColor(0xff637482), lineWidth(2f), lineCap("round"), lineJoin("round")));
            loaded.addSource(new GeoJsonSource("tabloh-route", route));
            loaded.addSource(new GeoJsonSource("tabloh-destination", destination));
            loaded.addSource(new GeoJsonSource("tabloh-vehicle", vehicle));
            loaded.addLayer(new LineLayer("tabloh-route-outline", "tabloh-route").withProperties(
                lineColor(0xff143759), lineWidth(10f), lineCap("round"), lineJoin("round")));
            loaded.addLayer(new LineLayer("tabloh-route", "tabloh-route").withProperties(
                lineColor(0xff2499ff), lineWidth(6f), lineCap("round"), lineJoin("round")));
            loaded.addLayer(new CircleLayer("tabloh-destination", "tabloh-destination").withProperties(
                circleColor(0xfff45463), circleRadius(7f), circleStrokeWidth(2f), circleStrokeColor(Color.WHITE)));
            loaded.addLayer(new CircleLayer("tabloh-vehicle", "tabloh-vehicle").withProperties(
                circleColor(stale ? 0xff687783 : 0xff1479dd), circleRadius(8f), circleStrokeWidth(2f), circleStrokeColor(Color.WHITE)));
            loaded.addImage("tabloh-vehicle-arrow", vehicleArrow());
            loaded.addLayer(new SymbolLayer("tabloh-vehicle-direction", "tabloh-vehicle")
                .withFilter(Expression.has("bearing"))
                .withProperties(iconImage("tabloh-vehicle-arrow"), iconRotate(Expression.get("bearing")),
                    iconRotationAlignment("map"), iconAllowOverlap(true), iconIgnorePlacement(true)));
            map.getUiSettings().setAttributionEnabled(!offline);
            applyPendingCamera();
        });
    }

    private void failed() {
        if (!awaitingRender || destroyed) return;
        awaitingRender = false;
        view.removeCallbacks(timeout);
        status.setVisibility(View.VISIBLE);
        status.setText(R.string.tabloh_native_map_retry);
        status.setEnabled(true);
    }

    void hide() {
        if (!running) return;
        view.removeCallbacks(nextVehicleFrame);
        motionMillis = 0;
        view.onPause();
        view.onStop();
        running = false;
        frame.setVisibility(View.INVISIBLE);
    }

    void destroy() {
        hide();
        destroyed = true;
        view.removeCallbacks(timeout);
        view.onDestroy();
        if (frame.getParent() instanceof FrameLayout) ((FrameLayout) frame.getParent()).removeView(frame);
    }
}
