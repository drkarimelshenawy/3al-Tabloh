package com.altabloh.app;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.os.SystemClock;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PointF;
import android.graphics.RectF;
import org.maplibre.geojson.Feature;
import org.maplibre.android.gestures.MoveGestureDetector;
import org.maplibre.android.gestures.RotateGestureDetector;
import org.maplibre.android.gestures.StandardScaleGestureDetector;
import android.graphics.Path;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.InsetDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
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
import org.maplibre.android.style.layers.FillExtrusionLayer;
import org.maplibre.android.style.sources.GeoJsonSource;
import org.json.JSONArray;
import org.json.JSONObject;
import org.maplibre.android.style.layers.Property;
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
    private boolean darkOnlineStyle() { return "dark".equals(onlineStyle) || "fiord".equals(onlineStyle); }
    private String cockpitRoutePalette = "";
    private boolean lightCockpit;
    private int routeColor() {
        if ("obsidian".equals(cockpitRoutePalette)) return lightCockpit ? 0xff933b20 : 0xfff1ba90;
        if ("circuit".equals(cockpitRoutePalette)) return lightCockpit ? 0xffaf470c : 0xffff8a24;
        if ("titanium-metal".equals(cockpitRoutePalette)) return lightCockpit ? 0xff654d7d : 0xffe1c3eb;
        if ("silver-light".equals(cockpitRoutePalette)) return lightCockpit ? 0xff2d638d : 0xff91cdf6;
        if ("crystal".equals(cockpitRoutePalette)) return lightCockpit ? 0xff03587a : 0xff9ee8ff;
        if ("egyptian-gt".equals(cockpitRoutePalette)) return lightCockpit ? 0xff824b0a : 0xffffcc73;
        return ("offline".equals(mode) ? "night".equals(offlineTheme) : darkOnlineStyle()) ? 0xff42dbfb : 0xff145bc9;
    }
    private int alternativeRouteColor() { return darkOnlineStyle() ? 0xffa3b6ef : 0xff6457a9; }
    private int routeOutlineColor() { return 0xff143759; }
    private void updateRoutePalette() {
        if (style == null) return;
        LineLayer routeLayer = style.getLayerAs("tabloh-route");
        LineLayer routeOutline = style.getLayerAs("tabloh-route-outline");
        if (routeLayer != null) routeLayer.setProperties(lineColor(showProgress ? 0xff798995 : routeColor()), lineWidth(showProgress ? 4f : 6f));
        if (routeOutline != null) routeOutline.setProperties(lineColor(routeOutlineColor()), lineOpacity(showProgress ? 0f : 1f));
        LineLayer remainingLayer = style.getLayerAs("tabloh-route-remaining");
        if (remainingLayer != null) remainingLayer.setProperties(lineColor(routeColor()));
        LineLayer alternativesLayer = style.getLayerAs("tabloh-route-alternatives");
        if (alternativesLayer != null) alternativesLayer.setProperties(lineColor(alternativeRouteColor()));
    }
    private FrameLayout.LayoutParams lastBounds;
    private FrameLayout driveHost;
    private boolean running;
    private boolean compact;
    private boolean destroyed;
    private String mode;
    private String requestedMode;
    private String onlineStyle = "liberty", requestedOnlineStyle;
    private boolean arabic;
    private boolean showBuildings;
    private String requestedOfflinePackage;
    private String offlineTheme = "day";
    private boolean awaitingRender;
    private int styleRevision;
    private String route = EMPTY;
    private JSONArray routeCoordinates;
    private String remainingRoute = EMPTY;
    private boolean showProgress;
    private String alternatives = EMPTY;
    private String roads = EMPTY;
    private final TextView credits;
    private boolean geoapifyCredit;
    private final LinearLayout tools;
    private final FrameLayout cardTools;
    private String cardToolsSignature = "";
    private final MapTool compass;
    private Boolean darkTools;
    private String vehicle = EMPTY;
    private LatLng drawnVehicle;
    private LatLng fromVehicle;
    private LatLng toVehicle;
    private double vehicleBearing = Double.NaN;
    private String vehicleMarker = "disc";
    private long motionStart;
    private long motionMillis;
    private JSObject tracking;
    private double fromBearing, toBearing, fromZoom = Double.NaN;
    private static final double MAX_MANUAL_ZOOM = 21;
    private boolean scaling, userCameraChange, manualExploring;
    private final Runnable nextVehicleFrame = this::advanceVehicle;
    private String destination = EMPTY;
    private String origin = EMPTY;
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
                int action = event.getActionMasked();
                if (!compact && (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL)) {
                    TablohNavigationMap.this.event.accept("mapTouch", new JSObject().put("down", action == MotionEvent.ACTION_DOWN));
                }
                if (!compact || action != MotionEvent.ACTION_DOWN) return super.dispatchTouchEvent(event);
                android.graphics.Rect r = new android.graphics.Rect();
                if (hits(tools, r, event) || hits(credits, r, event) || hits(status, r, event)) return super.dispatchTouchEvent(event);
                for (int i = 0; i < cardTools.getChildCount(); i++) {
                    if (hits(cardTools.getChildAt(i), r, event)) return super.dispatchTouchEvent(event);
                }
                return false;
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
        credits.setTextSize(11);
        credits.setFocusable(true);
        credits.setOnClickListener(v -> {
            final java.util.ArrayList<String> labels = new java.util.ArrayList<>();
            final java.util.ArrayList<String> urls = new java.util.ArrayList<>();
            labels.add("OpenStreetMap"); urls.add("https://www.openstreetmap.org/copyright");
            if (!"offline".equals(mode)) { labels.add("OpenMapTiles"); urls.add("https://openmaptiles.org/terms/"); }
            if (geoapifyCredit) { labels.add("Geoapify"); urls.add("https://www.geoapify.com/"); }
            new android.app.AlertDialog.Builder(activity)
                .setTitle(arabic ? "مصادر بيانات الخريطة والمسار" : "Map and route data credits")
                .setItems(labels.toArray(new String[0]), (dialog, index) -> {
                    try { activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(urls.get(index)))); }
                    catch (android.content.ActivityNotFoundException ignored) {}
                }).setNegativeButton(arabic ? "إغلاق" : "Close", null).show();
        });
        credits.setPadding(dp(4), dp(2), dp(4), dp(2));
        credits.setBackgroundColor(0xe6152739);
        frame.addView(credits, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.RIGHT));
        tools = new LinearLayout(activity);
        tools.setOrientation(LinearLayout.VERTICAL);
        FrameLayout.LayoutParams toolParams = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.LEFT);
        toolParams.leftMargin = dp(8);
        toolParams.topMargin = dp(12);
        frame.addView(tools, toolParams);
        addMapTool("plus", "Zoom in", () -> changeZoom(1));
        addMapTool("minus", "Zoom out", () -> changeZoom(-1));
        addMapTool("locate", "My location", () -> event.accept("mapRecenter", new JSObject()));
        compass = addMapTool("compass", "Map orientation", null);
        styleMapTools(false);
        cardTools = new FrameLayout(activity);
        frame.addView(cardTools, new FrameLayout.LayoutParams(-1, -1));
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
            map.getUiSettings().setCompassEnabled(false);
            map.getUiSettings().setRotateGesturesEnabled(true);
            map.getUiSettings().setTiltGesturesEnabled(false);
            map.setMinZoomPreference(2);
            map.setMaxZoomPreference(MAX_MANUAL_ZOOM);
            map.addOnMapClickListener(point -> {
                if (!chooseAlternative(point)) sendPoint("mapPick", point);
                return true;
            });
            map.addOnMapLongClickListener(point -> {
                sendPoint("mapPick", point);
                return true;
            });
            map.addOnMoveListener(new MapLibreMap.OnMoveListener() {
                public void onMoveBegin(MoveGestureDetector detector) { if (!scaling) explore("pan"); }
                public void onMove(MoveGestureDetector detector) {}
                public void onMoveEnd(MoveGestureDetector detector) {}
            });
            map.addOnRotateListener(new MapLibreMap.OnRotateListener() {
                public void onRotateBegin(RotateGestureDetector detector) { explore("rotate"); }
                public void onRotate(RotateGestureDetector detector) {}
                public void onRotateEnd(RotateGestureDetector detector) {}
            });
            map.addOnScaleListener(new MapLibreMap.OnScaleListener() {
                public void onScaleBegin(StandardScaleGestureDetector detector) {
                    scaling = true; userCameraChange = true;
                    if (tracking != null) tracking.put("zoomAllowed", false);
                    if (tracking != null && drawnVehicle != null) {
                        map.getUiSettings().setFocalPoint(map.getProjection().toScreenLocation(drawnVehicle));
                    }
                    event.accept("mapGestureStart", new JSObject().put("kind", "zoom"));
                }
                public void onScale(StandardScaleGestureDetector detector) {}
                public void onScaleEnd(StandardScaleGestureDetector detector) {
                    scaling = false;
                    map.getUiSettings().setFocalPoint(null);
                    sendGesturePosition();
                }
            });
            map.addOnCameraMoveListener(() -> compass.setNeedleBearing((float) -map.getCameraPosition().bearing));
            map.addOnCameraIdleListener(() -> {
                if (userCameraChange && !scaling) { userCameraChange = false; sendGesturePosition(); }
            });
            applyPendingCamera();
            loadStyle();
        });
    }

    private static boolean hits(View view, android.graphics.Rect rect, MotionEvent event) {
        if (view.getVisibility() != View.VISIBLE) return false;
        view.getHitRect(rect);
        return rect.contains((int) event.getX(), (int) event.getY());
    }

    private void updateCardTools(JSONArray controls, double scale, int left, int top, int width, int height) {
        String signature = controls == null || !compact ? "" : controls + ":" + scale + ":" + left + ":" + top;
        if (signature.equals(cardToolsSignature)) return;
        cardToolsSignature = signature;
        cardTools.removeAllViews();
        if (!compact || controls == null) return;
        for (int i = 0; i < Math.min(6, controls.length()); i++) {
            JSONObject action = controls.optJSONObject(i);
            if (action == null) continue;
            String key = action.optString("key");
            if (!("live".equals(key) || "settings".equals(key) || "search".equals(key)
                    || "expand".equals(key) || "cockpit".equals(key) || "end".equals(key))) continue;
            int x = Math.max(0, (int) Math.round(action.optDouble("left") * scale) - left);
            int y = Math.max(0, (int) Math.round(action.optDouble("top") * scale) - top);
            int right = Math.min(width, (int) Math.round(action.optDouble("right") * scale) - left);
            int bottom = Math.min(height, (int) Math.round(action.optDouble("bottom") * scale) - top);
            if (right <= x || bottom <= y) continue;
            Button control = new Button(activity) {
                final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
                @Override protected void onDraw(Canvas canvas) {
                    super.onDraw(canvas);
                    float scale = Math.min(Math.min(getWidth(), getHeight()) * .56f, dp(24)) / 24f;
                    canvas.save();
                    canvas.translate((getWidth() - 24 * scale) / 2f, (getHeight() - 24 * scale) / 2f);
                    canvas.scale(scale, scale);
                    ink.setColor(isEnabled() ? ("end".equals(key) ? 0xfffff3f3 : 0xff152739) : 0xff718696);
                    ink.setStrokeWidth(1.8f);
                    ink.setStrokeCap(Paint.Cap.ROUND);
                    ink.setStyle(Paint.Style.STROKE);
                    if ("end".equals(key)) {
                        ink.setStyle(Paint.Style.FILL);
                        canvas.drawRoundRect(6, 6, 18, 18, 2, 2, ink);
                    } else if ("live".equals(key)) {
                        Path eye = new Path();
                        eye.moveTo(2, 12); eye.quadTo(12, 1, 22, 12); eye.quadTo(12, 23, 2, 12);
                        canvas.drawPath(eye, ink); canvas.drawCircle(12, 12, 2.7f, ink);
                    } else if ("search".equals(key)) {
                        canvas.drawCircle(10, 10, 6, ink); canvas.drawLine(14.5f, 14.5f, 21, 21, ink);
                    } else if ("expand".equals(key)) {
                        Path corners = new Path();
                        corners.moveTo(4, 10); corners.lineTo(4, 4); corners.lineTo(10, 4);
                        corners.moveTo(14, 4); corners.lineTo(20, 4); corners.lineTo(20, 10);
                        corners.moveTo(20, 14); corners.lineTo(20, 20); corners.lineTo(14, 20);
                        corners.moveTo(10, 20); corners.lineTo(4, 20); corners.lineTo(4, 14);
                        canvas.drawPath(corners, ink);
                    } else {
                        canvas.drawLine(3, 8, 7, 8, ink); canvas.drawCircle(9, 8, 2, ink); canvas.drawLine(11, 8, 21, 8, ink);
                        canvas.drawLine(3, 16, 13, 16, ink); canvas.drawCircle(15, 16, 2, ink); canvas.drawLine(17, 16, 21, 16, ink);
                    }
                    canvas.restore();
                }
            };
            control.setContentDescription(action.optString("label"));
            control.setEnabled(action.optBoolean("enabled"));
            GradientDrawable background = new GradientDrawable();
            background.setColor("end".equals(key) ? 0xff521c25 : 0xeef5f8fb);
            background.setCornerRadius(dp(9));
            background.setStroke(dp(1), "end".equals(key) ? 0xffffabaf : 0x77152739);
            control.setBackground(background);
            control.setOnClickListener(v -> event.accept("mapCardAction", new JSObject().put("key", key)));
            FrameLayout.LayoutParams position = new FrameLayout.LayoutParams(right - x, bottom - y, Gravity.TOP | Gravity.LEFT);
            position.leftMargin = x;
            position.topMargin = y;
            cardTools.addView(control, position);
        }
    }

    private final class MapTool extends View {
        private final String icon;
        private final Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
        private boolean dark;
        private float needleBearing;

        MapTool(String icon, String description, Runnable click) {
            super(activity);
            this.icon = icon;
            setContentDescription(description);
            setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
            if (click != null) {
                setFocusable(true);
                setOnClickListener(v -> click.run());
            }
        }

        @Override public CharSequence getAccessibilityClassName() {
            return isClickable() ? Button.class.getName() : View.class.getName();
        }

        void setNeedleBearing(float bearing) {
            if (needleBearing != bearing) { needleBearing = bearing; invalidate(); }
        }

        void style(boolean dark) {
            this.dark = dark;
            GradientDrawable surface = new GradientDrawable();
            surface.setColor(dark ? 0xd927343f : 0xdffdfefe);
            surface.setStroke(dp(1), dark ? 0x80bec9d6 : 0x42627280);
            float radius = dp(12);
            if ("plus".equals(icon)) surface.setCornerRadii(new float[]{radius,radius,radius,radius,0,0,0,0});
            else if ("minus".equals(icon)) surface.setCornerRadii(new float[]{0,0,0,0,radius,radius,radius,radius});
            else surface.setCornerRadius(radius);
            int top = "minus".equals(icon) ? 0 : dp(2);
            int bottom = "plus".equals(icon) ? 0 : dp(2);
            InsetDrawable inset = new InsetDrawable(surface, dp(3), top, dp(3), bottom);
            setBackground(isClickable() ? new RippleDrawable(ColorStateList.valueOf(dark ? 0x50c4def4 : 0x3826517d), inset, null) : inset);
            invalidate();
        }

        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float scale = Math.min(Math.min(getWidth(), getHeight()), dp(23)) / 24f;
            canvas.save();
            canvas.translate((getWidth() - scale * 24) / 2f, (getHeight() - scale * 24) / 2f);
            canvas.scale(scale, scale);
            ink.setStrokeWidth(2.0f);
            ink.setStrokeCap(Paint.Cap.ROUND);
            ink.setStyle(Paint.Style.STROKE);
            ink.setColor(dark ? 0xffeff6fd : 0xff243a4b);
            switch (icon) {
                case "plus":
                    canvas.drawLine(12, 6, 12, 18, ink);
                    // fall through to the shared horizontal stroke.
                case "minus":
                    canvas.drawLine(6, 12, 18, 12, ink);
                    break;
                case "locate":
                    canvas.drawCircle(12, 12, 6.1f, ink);
                    canvas.drawLine(12, 2.8f, 12, 5.8f, ink);
                    canvas.drawLine(12, 18.2f, 12, 21.2f, ink);
                    canvas.drawLine(2.8f, 12, 5.8f, 12, ink);
                    canvas.drawLine(18.2f, 12, 21.2f, 12, ink);
                    ink.setStyle(Paint.Style.FILL);
                    canvas.drawCircle(12, 12, 2.5f, ink);
                    break;
                default:
                    canvas.rotate(needleBearing, 12, 12);
                    ink.setStyle(Paint.Style.FILL);
                    Path north = new Path();
                    north.moveTo(12, 2.5f); north.lineTo(17, 12); north.lineTo(7, 12); north.close();
                    ink.setColor(dark ? 0xffff8a80 : 0xffbf3537);
                    canvas.drawPath(north, ink);
                    Path south = new Path();
                    south.moveTo(12, 21.5f); south.lineTo(7, 12); south.lineTo(17, 12); south.close();
                    ink.setColor(dark ? 0xffc2ced8 : 0xff4d6171);
                    canvas.drawPath(south, ink);
                    break;
            }
            canvas.restore();
        }
    }

    private MapTool addMapTool(String icon, String description, Runnable click) {
        MapTool control = new MapTool(icon, description, click);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(44), dp(44));
        lp.bottomMargin = "plus".equals(icon) ? 0 : dp(4);
        tools.addView(control, lp);
        return control;
    }

    private void styleMapTools(boolean dark) {
        if (darkTools != null && darkTools == dark) return;
        darkTools = dark;
        for (int i = 0; i < tools.getChildCount(); i++) ((MapTool) tools.getChildAt(i)).style(dark);
    }

    private void changeZoom(int delta) {
        if (map == null || !running) return;
        final CameraPosition camera = map.getCameraPosition();
        final PointF focus = tracking != null && drawnVehicle != null
            ? map.getProjection().toScreenLocation(drawnVehicle)
            : new PointF(view.getWidth() / 2f, view.getHeight() / 2f);
        if (tracking != null) tracking.put("zoomAllowed", false);
        event.accept("mapGestureStart", new JSObject().put("kind", "zoom"));
        userCameraChange = true;
        map.setZoom(Math.max(2, Math.min(MAX_MANUAL_ZOOM, camera.zoom + delta)), focus, 0L);
        sendGesturePosition();
    }

    private void explore(String kind) {
        manualExploring = true;
        tracking = null;
        map.getUiSettings().setFocalPoint(null);
        userCameraChange = true;
        event.accept("mapGestureStart", new JSObject().put("kind", kind));
    }

    private void sendGesturePosition() {
        CameraPosition camera = map.getCameraPosition();
        if (camera.target != null) {
            event.accept("mapGesture", new JSObject().put("lat", camera.target.getLatitude())
                .put("lon", camera.target.getLongitude()).put("zoom", camera.zoom)
                .put("bearing", camera.bearing).put("tilt", camera.tilt));
        }
    }

    private boolean chooseAlternative(LatLng point) {
        if (style == null || compact || EMPTY.equals(alternatives)) return false;
        PointF pixel = map.getProjection().toScreenLocation(point);
        float radius = 8f * view.getResources().getDisplayMetrics().density;
        if (!map.queryRenderedFeatures(pixel, "tabloh-route").isEmpty()) return false;
        RectF hitArea = new RectF(pixel.x - radius, pixel.y - radius, pixel.x + radius, pixel.y + radius);
        for (Feature hit : map.queryRenderedFeatures(hitArea, "tabloh-route-alternatives")) {
            Number choice = hit.getNumberProperty("index"), revision = hit.getNumberProperty("revision");
            if (choice == null || revision == null) continue;
            event.accept("mapChooseRoute", new JSObject().put("index", choice.intValue()).put("revision", revision.intValue()));
            return true;
        }
        return false;
    }

    JSObject compactPoint(JSObject data) {
        double x = data.optDouble("x"), y = data.optDouble("y");
        if (!compact || !running || map == null || view.getWidth() <= 0 || view.getHeight() <= 0
                || !Double.isFinite(x) || !Double.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1)
            return new JSObject();
        LatLng point = map.getProjection().fromScreenLocation(new PointF(
            (float) (x * view.getWidth()), (float) (y * view.getHeight())));
        return new JSObject().put("lat", point.getLatitude()).put("lon", point.getLongitude());
    }

    private void sendPoint(String name, LatLng point) {
        event.accept(name, new JSObject().put("lat", point.getLatitude()).put("lon", point.getLongitude()));
    }

    private String offlinePackId = TripPackageStore.ID;
    private String offlinePackProfile = "";
    private java.io.File offlineMapArchive;
    private java.io.File offlineArchive() {
        if (offlineMapArchive == null) offlineMapArchive = TripPackageStore.mapFile(activity,offlinePackId,offlinePackProfile);
        return offlineMapArchive;
    }

    /** Transfer the existing surface, not its renderer or route session, to the native card. */
    void setDriveHost(FrameLayout host) {
        if (destroyed || driveHost == host) return;
        // MapView's TextureView changes windows; suspend it before reparenting and
        // resume from the retained style and route data once layout is committed.
        hide();
        if (frame.getParent() instanceof FrameLayout) ((FrameLayout) frame.getParent()).removeView(frame);
        driveHost=host;lastBounds=null;
        FrameLayout parent=host!=null?host:(FrameLayout)activity.findViewById(android.R.id.content);
        parent.addView(frame,new FrameLayout.LayoutParams(host!=null?-1:0,host!=null?-1:0));
    }
    void layout(JSObject bounds, String nextMode) {
        offlinePackId = bounds.optString("tripPackageId",TripPackageStore.ID);
        offlinePackProfile = bounds.optString("tripPackageProfile","");
        offlineMapArchive = null;
        int previousRouteColor = routeColor(), previousAlternativeColor = alternativeRouteColor();
        cockpitRoutePalette = bounds.optString("cockpitPalette");
        lightCockpit = !bounds.optBoolean("dark");
        mode = nextMode;
        offlineTheme = bounds.optBoolean("dark") ? "night" : "day";
        compact = driveHost==null && bounds.optBoolean("compact");
        arabic = bounds.optBoolean("arabic");
        geoapifyCredit = bounds.optBoolean("geoapifyCredit");
        showBuildings = !"offline".equals(nextMode) && bounds.optBoolean("showBuildings");
        updateBuildingsVisibility();
        String preferredStyle = bounds.optString("onlineStyle", "auto");
        switch (preferredStyle) {
            case "positron": case "bright": case "liberty": case "dark": case "fiord":
                onlineStyle = preferredStyle; break;
            default: onlineStyle = "dark".equals(mode) ? "dark" : "liberty";
        }
        if (previousRouteColor != routeColor() || previousAlternativeColor != alternativeRouteColor()) updateRoutePalette();
        styleMapTools("offline".equals(mode) ? "night".equals(offlineTheme) : darkOnlineStyle());
        tools.getChildAt(0).setContentDescription(arabic ? "تكبير الخريطة" : "Zoom in");
        tools.getChildAt(1).setContentDescription(arabic ? "تصغير الخريطة" : "Zoom out");
        tools.getChildAt(2).setContentDescription(arabic ? "موقعي" : "My location");
        compass.setContentDescription(arabic ? "اتجاه الخريطة" : "Map orientation");
        updateCredits();
        if(bounds.optBoolean("nativeDashboard")){
            if(driveHost==null){hide();return;}
            updateCardTools(null,1,0,0,0,0);
            ensureRunningAndStyle();
            return;
        }
        if(driveHost!=null)return; // web layout can never reposition a leased native card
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
        updateCardTools(bounds.optJSONArray("cardControls"), scale, left, top, right - left, bottom - top);
        ensureRunningAndStyle();
    }
    private void ensureRunningAndStyle(){
        if (!running) {
            frame.setVisibility(View.VISIBLE);
            view.onStart();
            view.onResume();
            running = true;
        }
        if (!mode.equals(requestedMode) || ("offline".equals(mode)
                ? !offlinePackageName().equals(requestedOfflinePackage)
                : !onlineStyle.equals(requestedOnlineStyle))) loadStyle();
    }

    void camera(JSObject data) {
        tracking = null;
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
                .target(target).zoom(Math.max(2, Math.min(MAX_MANUAL_ZOOM, data.optDouble("zoom", 15))))
                .bearing(data.optDouble("bearing", 0)).tilt(data.optDouble("tilt", 0)).padding(0, 0, 0, 0);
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
        if (data.has("tracking")) {
            JSObject requested = data.getJSObject("tracking");
            if (requested != null && requested.optBoolean("recenter")) manualExploring = false;
            if (!manualExploring) tracking = requested;
            if (tracking != null && map != null) {
                fromBearing = map.getCameraPosition().bearing;
                fromZoom = map.getCameraPosition().zoom;
                toBearing = tracking.optDouble("bearing", fromBearing);
                if (!Double.isFinite(toBearing)) toBearing = fromBearing;
            }
        }
        if (data.has("roads")) {
            JSONArray segments = data.optJSONArray("roads");
            roads = segments != null && segments.length() > 0 && segments.length() <= 32000
                ? "{\"type\":\"MultiLineString\",\"coordinates\":" + segments + "}" : EMPTY;
            source("tabloh-offline-roads", roads);
            updateCredits();
        }
        if (data.has("route")) {
            JSONArray points = data.optJSONArray("route");
            routeCoordinates = points != null && points.length() >= 2 && points.length() <= 20000 ? points : null;
            route = routeCoordinates == null ? EMPTY : "{\"type\":\"LineString\",\"coordinates\":" + routeCoordinates + "}";
            source("tabloh-route", route);
            updateCredits();
        }
        if (data.has("routeProgress")) {
            double along = data.optDouble("routeProgress", 0);
            showProgress = routeCoordinates != null && Double.isFinite(along) && along > 0;
            remainingRoute = showProgress ? remainingGeometry(routeCoordinates, along) : EMPTY;
            source("tabloh-route-remaining", remainingRoute);
            updateRoutePalette();
        }
        if (data.has("alternatives")) {
            JSONArray entries = data.optJSONArray("alternatives");
            StringBuilder features = new StringBuilder();
            if (entries != null && entries.length() <= 2) for (int i = 0; i < entries.length(); i++) {
                org.json.JSONObject entry = entries.optJSONObject(i);
                if (entry == null) continue;
                JSONArray points = entry.optJSONArray("points");
                int index = entry.optInt("index", -1), revision = entry.optInt("revision", -1);
                if (points == null || points.length() < 2 || points.length() > 2000 || index < 0 || index > 2 || revision < 0) continue;
                if (features.length() > 0) features.append(',');
                features.append("{\"type\":\"Feature\",\"properties\":{\"index\":").append(index)
                    .append(",\"revision\":").append(revision).append("},\"geometry\":{\"type\":\"LineString\",\"coordinates\":")
                    .append(points).append("}}");
            }
            alternatives = "{\"type\":\"FeatureCollection\",\"features\":[" + features + "]}";
            source("tabloh-route-alternatives", alternatives);
        }
        if (data.has("origin")) {
            origin = pointGeometry(data.getJSObject("origin"));
            source("tabloh-origin", origin);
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

    private static String remainingGeometry(JSONArray points, double along) {
        int segment = (int) Math.floor(along);
        if (segment < 0 || segment >= points.length() - 1) return EMPTY;
        JSONArray a = points.optJSONArray(segment), b = points.optJSONArray(segment + 1);
        if (a == null || b == null) return EMPTY;
        double x0 = a.optDouble(0), y0 = a.optDouble(1), x1 = b.optDouble(0), y1 = b.optDouble(1);
        if (!(Double.isFinite(x0) && Double.isFinite(y0) && Double.isFinite(x1) && Double.isFinite(y1))) return EMPTY;
        double fraction = along - segment;
        StringBuilder line = new StringBuilder("{\"type\":\"LineString\",\"coordinates\":[[")
            .append(x0 + (x1 - x0) * fraction).append(',').append(y0 + (y1 - y0) * fraction).append(']');
        for (int i = segment + 1; i < points.length(); i++) line.append(',').append(points.optJSONArray(i));
        return line.append("]}").toString();
    }

    private void updateCredits() {
        boolean offline = "offline".equals(mode);
        String attribution = offline ? "© OpenStreetMap" : "© OpenStreetMap · © OpenMapTiles";
        credits.setText(attribution + (geoapifyCredit ? " · Powered by Geoapify" : ""));
        credits.setVisibility(!geoapifyCredit && offline && EMPTY.equals(roads) && EMPTY.equals(route) && !offlineArchive().isFile() ? View.GONE : View.VISIBLE);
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
        String requestedMarker = fix == null ? "disc" : fix.optString("marker", "disc");
        vehicleMarker = ("arrow".equals(requestedMarker) || "car".equals(requestedMarker) || "bike".equals(requestedMarker))
            ? requestedMarker : "disc";
        CameraPosition current = map == null ? null : map.getCameraPosition();
        boolean cameraMoving = tracking != null && current != null && !scaling
            && (Math.abs((toBearing - current.bearing + 540) % 360 - 180) > .05
                || (tracking.optBoolean("zoomAllowed") && Math.abs(tracking.optDouble("zoom", current.zoom) - current.zoom) > .001));
        motionStart = SystemClock.uptimeMillis();
        motionMillis = running && !stale && fromVehicle != null && toVehicle != null
            && (!fromVehicle.equals(toVehicle) || cameraMoving)
            ? Math.max(0, Math.min(2600, duration)) : 0;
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
        String nextVehicle = EMPTY;
        if (drawnVehicle != null) {
            double renderedHeading = vehicleBearing;
            if (tracking != null && !stale && !scaling && map != null) {
                double arc = ((toBearing - fromBearing + 540) % 360) - 180;
                double eased = fraction * fraction * (3 - 2 * fraction);
                double angle = (fromBearing + arc * (.8 * fraction + .2 * eased) + 360) % 360;
                CameraPosition last = map.getCameraPosition();
                double startZoom = Double.isFinite(fromZoom) ? fromZoom : last.zoom;
                double zoom = tracking.optBoolean("zoomAllowed")
                    ? startZoom + (tracking.optDouble("zoom", last.zoom) - startZoom) * eased : last.zoom;
                CameraPosition follow = new CameraPosition.Builder(last).target(drawnVehicle)
                    .bearing(angle).zoom(Math.max(2, Math.min(MAX_MANUAL_ZOOM, zoom)))
                    .tilt(tracking.optDouble("tilt", last.tilt))
                    .padding(0, view.getHeight() * (view.getHeight() < dp(230) ? .18 : .30), 0, 0).build();
                if (last.target == null || !last.target.equals(drawnVehicle) || Math.abs((last.bearing - angle + 540) % 360 - 180) > .05 || last.zoom != follow.zoom || last.tilt != follow.tilt || !java.util.Arrays.equals(last.padding, follow.padding)) {
                    map.moveCamera(CameraUpdateFactory.newCameraPosition(follow));
                }
                if (Double.isFinite(vehicleBearing)) renderedHeading = angle;
            }
            String props = renderedHeading >= 0 && renderedHeading < 360
                ? "{\"bearing\":" + renderedHeading + ",\"icon\":\"tabloh-marker-" + vehicleMarker + "\"}" : "{}";
            nextVehicle = "{\"type\":\"Feature\",\"geometry\":{\"type\":\"Point\",\"coordinates\":["
                + drawnVehicle.getLongitude() + "," + drawnVehicle.getLatitude() + "]},\"properties\":" + props + "}";
        }
        if (!nextVehicle.equals(vehicle)) {
            vehicle = nextVehicle;
            source("tabloh-vehicle", vehicle);
        }
        if (fraction < 1) view.postOnAnimation(nextVehicleFrame);
    }

    private Bitmap vehicleIcon(String kind) {
        int pixels = dp(26);
        Bitmap marker = Bitmap.createBitmap(pixels, pixels, Bitmap.Config.ARGB_8888);
        marker.setDensity(activity.getResources().getDisplayMetrics().densityDpi);
        Canvas c = new Canvas(marker);
        c.scale(pixels / 26f, pixels / 26f);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        final int cyan=0xff12b7ee, white=Color.WHITE, dark=0xff15354c, red=0xffff6268;
        if ("disc".equals(kind)) {
            p.setColor(white); c.drawCircle(13,13,12,p);
            p.setColor(0xff126cd2); c.drawCircle(13,13,10,p);
        }
        if ("car".equals(kind)) {
            // Broad footprint, four dark tires, separate windows and paired lights.
            p.setColor(dark);
            c.drawRoundRect(3,7,8,19,2,2,p);
            c.drawRoundRect(18,7,23,19,2,2,p);
            Path body=new Path();
            body.moveTo(8,4);body.quadTo(13,0,18,4);body.lineTo(20,10);
            body.lineTo(19,21);body.quadTo(13,25,7,21);body.lineTo(6,10);body.close();
            p.setColor(cyan);c.drawPath(body,p);
            p.setColor(white);p.setStyle(Paint.Style.STROKE);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(1.6f);
            c.drawPath(body,p);p.setStyle(Paint.Style.FILL);
            p.setColor(dark);
            c.drawRoundRect(8,8,18,12,1,1,p);
            c.drawRoundRect(9,14,17,18,1,1,p);
            p.setColor(white);
            c.drawRoundRect(8,5,11,7,1,1,p);c.drawRoundRect(15,5,18,7,1,1,p);
            p.setColor(red);
            c.drawRoundRect(8,20,11,22,1,1,p);c.drawRoundRect(15,20,18,22,1,1,p);
        } else if ("bike".equals(kind)) {
            // Thin inline tires and transverse handlebars make it read as a bike at map size.
            p.setColor(white);c.drawRoundRect(10,1,16,25,3,3,p);
            p.setColor(dark);c.drawRoundRect(11,2,15,24,2,2,p);
            Path body=new Path();
            body.moveTo(13,6);body.lineTo(17,10);body.lineTo(15.5f,15);
            body.lineTo(14.5f,20);body.lineTo(11.5f,20);body.lineTo(10.5f,15);body.lineTo(9,10);body.close();
            p.setColor(cyan);c.drawPath(body,p);
            p.setColor(white);p.setStyle(Paint.Style.STROKE);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(1.3f);
            c.drawPath(body,p);p.setStyle(Paint.Style.FILL);
            c.drawRoundRect(7,9.5f,19,11.5f,1,1,p);c.drawRoundRect(11.5f,7,14.5f,9,1,1,p);
            p.setColor(red);c.drawRoundRect(12,18.5f,14,20.5f,1,1,p);
        } else {
            boolean disc="disc".equals(kind);float inset=disc?7:3, bottom=disc?19:23;
            Path arrow=new Path();arrow.moveTo(13,inset-2);arrow.lineTo(26-inset,bottom);
            arrow.lineTo(13,bottom-4);arrow.lineTo(inset,bottom);arrow.close();
            if(!disc){p.setColor(white);p.setStyle(Paint.Style.STROKE);p.setStrokeJoin(Paint.Join.ROUND);p.setStrokeWidth(2);c.drawPath(arrow,p);p.setStyle(Paint.Style.FILL);}
            p.setColor(disc?white:cyan);c.drawPath(arrow,p);
        }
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
        java.io.File archive = offlineArchive();
        return (archive.isFile() ? archive.getAbsolutePath() : "") + "/" + offlineTheme;
    }

    private String offlineStyle() {
        java.io.File mapFile = offlineArchive();
        if (!mapFile.isFile()) return OFFLINE;
        try {
            return TripPackageStore.asset(activity, "tabloh-trip/" + offlineTheme + ".json")
                .replace("file:///TABLOH_MAP_FILE", android.net.Uri.fromFile(mapFile).toString());
        } catch (java.io.IOException e) { return OFFLINE; }
    }

    private void applyOnlineLabels(Style loaded, String variant) {
        boolean darkMap = "dark".equals(variant) || "fiord".equals(variant);
        int roadText = darkMap ? 0xffedf6ff : 0xff24374a;
        int halo = darkMap ? 0xff142235 : Color.WHITE;
        for (org.maplibre.android.style.layers.Layer layer : loaded.getLayers()) {
            if (!(layer instanceof SymbolLayer)) continue;
            SymbolLayer street = (SymbolLayer) layer;
            String name = street.getId();
            if (!"transportation_name".equals(street.getSourceLayer())
                    || !(name.startsWith("highway-name-") || name.startsWith("highway_name_"))) continue;
            street.setProperties(textColor(roadText), textHaloColor(halo), textHaloWidth(1.5f));
            if (arabic) street.setProperties(textField(Expression.coalesce(
                Expression.get("name:ar"), Expression.get("name"), Expression.get("name_en"))));
            else street.setProperties(textField(Expression.coalesce(
                Expression.get("name:en"), Expression.get("name_en"), Expression.get("name"))));
        }
        if (loaded.getSource("openmaptiles") == null) return;
        SymbolLayer numbers = new SymbolLayer("tabloh-house-numbers", "openmaptiles")
            .withSourceLayer("housenumber").withFilter(Expression.has("housenumber"))
            .withProperties(textField(Expression.get("housenumber")), textFont(new String[]{"Noto Sans Regular"}),
                textSize(12f), textColor(roadText), textHaloColor(halo), textHaloWidth(1.1f));
        numbers.setMinZoom(18f);
        loaded.addLayer(numbers);
    }

    private void updateBuildingsVisibility() {
        if (style == null) return;
        for (String id : new String[]{"building-3d", "tabloh-building-3d"}) {
            org.maplibre.android.style.layers.Layer layer = style.getLayer(id);
            if (layer instanceof FillExtrusionLayer) layer.setProperties(visibility(showBuildings ? Property.VISIBLE : Property.NONE));
        }
    }

    private void configureOnlineBuildings(Style loaded, String variant) {
        // Liberty already has native extrusions; other OpenFreeMap styles share this same source.
        if (loaded.getLayer("building-3d") instanceof FillExtrusionLayer || loaded.getSource("openmaptiles") == null) return;
        boolean darkMap = "dark".equals(variant) || "fiord".equals(variant);
        FillExtrusionLayer buildings = new FillExtrusionLayer("tabloh-building-3d", "openmaptiles")
            .withSourceLayer("building")
            .withFilter(Expression.all(Expression.has("render_height"), Expression.has("render_min_height")))
            .withProperties(fillExtrusionColor(darkMap ? 0xff566c86 : 0xffc9bcc0),
                fillExtrusionHeight(Expression.get("render_height")), fillExtrusionBase(Expression.get("render_min_height")),
                fillExtrusionOpacity(0.83f), visibility(showBuildings ? Property.VISIBLE : Property.NONE));
        buildings.setMinZoom(15f);
        // Insert below main road labels where possible. Route and vehicle layers are added next.
        String before = loaded.getLayer("highway-name-major") != null ? "highway-name-major" : "highway_name_other";
        if (loaded.getLayer(before) != null) loaded.addLayerBelow(buildings, before);
        else loaded.addLayer(buildings);
    }

    private void loadStyle() {
        if (map == null || !running || mode == null) return;
        requestedMode = mode;
        requestedOnlineStyle = onlineStyle;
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
        else builder.fromUri(STYLE_ROOT + requestedOnlineStyle);
        map.setStyle(builder, loaded -> {
            if (destroyed || request != styleRevision) return;
            style = loaded;
            if (!offline) {
                configureOnlineBuildings(loaded, requestedOnlineStyle);
                updateBuildingsVisibility();
                applyOnlineLabels(loaded, requestedOnlineStyle);
            }
            loaded.addSource(new GeoJsonSource("tabloh-offline-roads", roads));
            loaded.addLayer(new LineLayer("tabloh-offline-roads", "tabloh-offline-roads").withProperties(
                lineColor(0xff637482), lineWidth(2f), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            loaded.addSource(new GeoJsonSource("tabloh-route-alternatives", alternatives));
            loaded.addLayer(new LineLayer("tabloh-route-alternatives", "tabloh-route-alternatives").withProperties(
                lineColor(alternativeRouteColor()), lineWidth(5f), lineDasharray(new Float[]{2f, 1.5f}), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            loaded.addSource(new GeoJsonSource("tabloh-route", route));
            loaded.addSource(new GeoJsonSource("tabloh-route-remaining", remainingRoute));
            loaded.addSource(new GeoJsonSource("tabloh-destination", destination));
            loaded.addSource(new GeoJsonSource("tabloh-origin", origin));
            loaded.addSource(new GeoJsonSource("tabloh-vehicle", vehicle));
            loaded.addLayer(new LineLayer("tabloh-route-outline", "tabloh-route").withProperties(
                lineColor(routeOutlineColor()), lineWidth(10f), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            loaded.addLayer(new LineLayer("tabloh-route", "tabloh-route").withProperties(
                lineColor(routeColor()), lineWidth(6f), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            loaded.addLayer(new LineLayer("tabloh-route-remaining-outline", "tabloh-route-remaining").withProperties(
                lineColor(routeOutlineColor()), lineWidth(10f), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            loaded.addLayer(new LineLayer("tabloh-route-remaining", "tabloh-route-remaining").withProperties(
                lineColor(routeColor()), lineWidth(6f), lineCap(Property.LINE_CAP_ROUND), lineJoin(Property.LINE_JOIN_ROUND)));
            updateRoutePalette();
            loaded.addLayer(new CircleLayer("tabloh-origin", "tabloh-origin").withProperties(
                circleColor(0xff6e4aa0), circleRadius(7f), circleStrokeWidth(2f), circleStrokeColor(Color.WHITE)));
            loaded.addLayer(new CircleLayer("tabloh-destination", "tabloh-destination").withProperties(
                circleColor(0xfff45463), circleRadius(7f), circleStrokeWidth(2f), circleStrokeColor(Color.WHITE)));
            loaded.addLayer(new CircleLayer("tabloh-vehicle", "tabloh-vehicle")
                .withFilter(Expression.not(Expression.has("bearing"))).withProperties(
                circleColor(stale ? 0xff687783 : 0xff1479dd), circleRadius(8f), circleStrokeWidth(2f), circleStrokeColor(Color.WHITE)));
            for (String kind : new String[]{"disc", "arrow", "car", "bike"})
                loaded.addImage("tabloh-marker-" + kind, vehicleIcon(kind));
            loaded.addLayer(new SymbolLayer("tabloh-vehicle-direction", "tabloh-vehicle")
                .withFilter(Expression.has("bearing"))
                .withProperties(iconImage(Expression.get("icon")), iconRotate(Expression.get("bearing")),
                    iconRotationAlignment(Property.ICON_ROTATION_ALIGNMENT_MAP), iconPitchAlignment(Property.ICON_PITCH_ALIGNMENT_VIEWPORT), iconAllowOverlap(true), iconIgnorePlacement(true)));
            map.getUiSettings().setAttributionEnabled(false); // Linked, source-specific credit is drawn above the map.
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
