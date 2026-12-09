package com.altabloh.app;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.valhalla.valhalla.Valhalla;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name="TablohOfflineTrip")
public class TablohOfflineTripPlugin extends Plugin {
    private final ExecutorService downloads = Executors.newSingleThreadExecutor();
    private final ExecutorService routes = Executors.newSingleThreadExecutor();
    private final AtomicBoolean active = new AtomicBoolean();
    private final AtomicBoolean paused = new AtomicBoolean();
    private final AtomicBoolean removing = new AtomicBoolean();
    private TripPackageStore store;
    private Valhalla actor;

    @Override public void load() {
        try { store = new TripPackageStore(getContext()); }
        catch (Exception ignored) { store = null; }
    }

    private JSObject state() {
        JSObject profiles = new JSObject();
        for (String profile : TripPackageStore.PROFILES) {
            profiles.put(profile, new JSObject().put("installed", store.ready(profile))
                .put("received", store.received(profile)).put("total", store.total(profile))
                .put("coverageRows", store.metadata(profile).optJSONObject("coverageRows")));
        }
        return new JSObject().put("installed", store.ready()).put("profiles", profiles)
            .put("received", store.received("balanced")).put("total", store.total("balanced"))
            .put("coverageRows",store.metadata("balanced").optJSONObject("coverageRows"))
            .put("installedBytes",store.installedBytes()).put("updated","2026-12-09")
            .put("downloading",active.get() && !removing.get());
    }

    @PluginMethod public void info(PluginCall call) {
        if (store == null) { call.reject("trip-package-unavailable"); return; }
        call.resolve(state());
    }

    @PluginMethod public void download(PluginCall call) {
        if (store == null) { call.reject("trip-package-unavailable"); return; }
        String profile = call.getString("profile", "balanced");
        if (profile == null || store.metadata(profile) == null) { call.reject("invalid-trip-profile"); return; }
        if (!active.compareAndSet(false, true)) { call.reject("trip-download-in-progress"); return; }
        paused.set(false);
        boolean wifiOnly = Boolean.TRUE.equals(call.getBoolean("wifiOnly", false));
        downloads.execute(() -> {
            try {
                store.install(profile, paused, wifiOnly);
                call.resolve(new JSObject().put("installed",true));
            } catch (Exception e) {
                String reason = e.getMessage();
                call.reject(paused.get() ? "trip-download-paused" :
                    ("insufficient-trip-storage".equals(reason) || "trip-wifi-unavailable".equals(reason))
                        ? reason : "trip-download-failed");
            } finally { active.set(false); }
        });
    }

    @PluginMethod public void pause(PluginCall call) {
        paused.set(true);
        call.resolve();
    }

    @PluginMethod public void remove(PluginCall call) {
        if (store == null || !active.compareAndSet(false, true)) { call.reject("trip-package-busy"); return; }
        removing.set(true);
        routes.execute(() -> {
            try {
                closeActor();
                store.remove();
                call.resolve(state());
            } catch (Exception | LinkageError error) {
                call.reject("trip-remove-failed");
            } finally {
                removing.set(false);
                active.set(false);
            }
        });
    }

    private void closeActor() {
        if (actor == null) return;
        try { actor.close(); }
        finally { actor = null; }
    }

    private static JSONObject waypoint(JSONArray point) throws Exception {
        if (point == null || point.length() != 2) throw new IllegalArgumentException();
        double lon = point.getDouble(0), lat = point.getDouble(1);
        if (!Double.isFinite(lat) || !Double.isFinite(lon) || Math.abs(lat)>85 || Math.abs(lon)>180) {
            throw new IllegalArgumentException();
        }
        return new JSONObject().put("lon", lon).put("lat", lat);
    }

    private Valhalla engine() throws Exception {
        if (actor != null) return actor;
        Context context = getContext();
        JSONObject config;
        try (InputStream in = Valhalla.class.getResourceAsStream("/com/valhalla/valhalla/default.json");
             ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            if (in == null) throw new IOException("missing-engine-defaults");
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) != -1;) bytes.write(buffer, 0, n);
            config = new JSONObject(bytes.toString("UTF-8"));
        }
        JSONObject graph = config.getJSONObject("mjolnir");
        graph.put("tile_dir", store.installed.getAbsolutePath());
        graph.put("tile_extract", new File(store.installed, "routing.tar").getAbsolutePath());
        graph.put("max_cache_size", 64000000).put("use_lru_mem_cache", true).put("lru_mem_cache_hard_control", true);
        graph.remove("tile_url");
        graph.remove("traffic_extract");
        File file = File.createTempFile("valhalla-", ".json", context.getCacheDir());
        try {
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(config.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            actor = new Valhalla(file.getAbsolutePath());
            return actor;
        } finally { file.delete(); }
    }

    @PluginMethod public void route(PluginCall call) {
        if (store == null || !store.ready()) { call.reject("offline-trip-not-installed"); return; }
        final String request;
        try {
            JSONArray locations = new JSONArray().put(waypoint(call.getArray("from"))).put(waypoint(call.getArray("to")));
            request = new JSONObject().put("locations", locations).put("costing", "auto")
                .put("alternates", Boolean.TRUE.equals(call.getBoolean("alternatives", false)) ? 1 : 0)
                .put("format","osrm").put("shape_format","geojson").put("directions_type","maneuvers").toString();
        } catch (Exception error) { call.reject("invalid-route-endpoints"); return; }
        routes.execute(() -> {
            try {
                if (removing.get() || !store.ready()) { call.reject("offline-trip-not-installed"); return; }
                JSObject response = new JSObject(engine().routeRaw(request));
                if (!"Ok".equals(response.optString("code"))) { call.reject("no-local-trip-route"); return; }
                call.resolve(response);
            } catch (Exception | LinkageError e) { call.reject("no-local-trip-route"); }
        });
    }

    @Override protected void handleOnDestroy() {
        paused.set(true);
        downloads.shutdown();
        routes.execute(this::closeActor);
        routes.shutdown();
        super.handleOnDestroy();
    }
}
