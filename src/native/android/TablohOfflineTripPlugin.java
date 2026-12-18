package com.altabloh.app;

import android.content.Context;
import android.app.usage.StorageStats;
import android.app.usage.StorageStatsManager;
import android.os.Build;
import android.os.Process;
import android.os.storage.StorageManager;
import android.content.pm.ApplicationInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.valhalla.valhalla.Valhalla;
import java.io.*;
import java.net.URL;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name="TablohOfflineTrip")
public class TablohOfflineTripPlugin extends Plugin {
    private final ExecutorService downloads = Executors.newSingleThreadExecutor();
    private final ExecutorService routes = Executors.newSingleThreadExecutor();
    private final ExecutorService metadata = Executors.newSingleThreadExecutor();
    private final AtomicBoolean active = new AtomicBoolean();
    private final AtomicBoolean paused = new AtomicBoolean();
    private final AtomicBoolean removing = new AtomicBoolean();
    private final Map<String,TripPackageStore> stores = new LinkedHashMap<>();
    private final Map<String,TripSearchStore> searchStores = new LinkedHashMap<>();
    private final ExecutorService searchTransfers = Executors.newSingleThreadExecutor();
    private final ExecutorService searchQueries = Executors.newSingleThreadExecutor();
    private final AtomicBoolean searchBusy = new AtomicBoolean();
    private final AtomicBoolean searchPaused = new AtomicBoolean();
    private volatile String searchingDownload;
    private final Map<String,TripGraphStore> graphStores = new LinkedHashMap<>();
    private final ExecutorService graphTransfers = Executors.newSingleThreadExecutor();
    private final AtomicBoolean graphBusy = new AtomicBoolean(),graphPaused = new AtomicBoolean(),graphRemoving = new AtomicBoolean();
    private volatile String graphDownloadId;
    private Valhalla actor;
    private String actorPack;
    private volatile String downloadingId, downloadingProfile;
    private boolean legacyDemoQa;

    @Override public void load() {
        try {
            JSONArray catalog=new JSONArray(TripPackageStore.asset(getContext(),"tabloh-trip/search-catalog.json"));
            java.util.HashSet<String> regions=new java.util.HashSet<>();
            if(catalog.length()>27)throw new IOException("invalid-search-catalog");
            for(int i=0;i<catalog.length();i++){
                TripSearchStore s=new TripSearchStore(getContext(),catalog.getJSONObject(i));
                if(!regions.add(s.governorate)||searchStores.containsKey(s.id))throw new IOException("invalid-search-catalog");
                searchStores.put(s.id,s);
            }
        } catch(Exception invalid){searchStores.clear();}
        try{
            JSONArray catalog=new JSONArray(TripPackageStore.asset(getContext(),"tabloh-trip/graph-catalog.json"));
            if(catalog.length()>32)throw new IOException("invalid-graph-catalog");
            for(int i=0;i<catalog.length();i++){
                TripGraphStore s=new TripGraphStore(getContext(),catalog.getJSONObject(i));
                if(searchStores.containsKey(s.id)||graphStores.containsKey(s.id))throw new IOException("duplicate-graph-id");
                graphStores.put(s.id,s);
            }
        }catch(Exception invalid){graphStores.clear();}
        try {
            JSONArray ids = new JSONArray(TripPackageStore.asset(getContext(),"tabloh-trip/catalog.json"));
            for (int i=0; i<Math.min(ids.length(),64); i++) {
                String id=ids.getString(i);
                if (!TripPackageStore.ID.equals(id)) addStore(id);
            }
        } catch (Exception ignored) {}
        // Older users can keep using or managing maps they previously fetched.
        // A fresh production install never registers the engineering demo.
        Context context=getContext();
        try {
            legacyDemoQa=(context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0
                && "debug-loopback-only".equals(TripPackageStore.asset(context,"tabloh-trip/legacy-demo.txt").trim());
        } catch (Exception ignored) {}
        try {
            TripPackageStore legacy=new TripPackageStore(context,TripPackageStore.ID);
            if (legacyVisible(legacy)) stores.put(legacy.id,legacy);
        } catch (Exception ignored) {}
    }

    private boolean legacyVisible(TripPackageStore store) {
        return legacyDemoQa || store.storedMapBytes()>0 || store.storedGraphBytes()>0 || store.storedPartialBytes()>0;
    }

    private boolean availableStore(TripPackageStore store) {
        return !TripPackageStore.ID.equals(store.id) || legacyVisible(store);
    }

    private void addStore(String id) {
        try {
            if (!stores.containsKey(id)) stores.put(id, new TripPackageStore(getContext(),id));
        } catch (Exception ignored) {}
    }

    private TripPackageStore requested(PluginCall call) {
        // Every transfer, availability check, removal and local route identifies a package.
        TripPackageStore store=stores.get(call.getString("packageId"));
        return store!=null && availableStore(store) ? store : null;
    }

    private JSObject state(TripPackageStore store) {
        JSObject profiles = new JSObject();
        for (String profile : TripPackageStore.PROFILES) {
            if (store.metadata(profile)==null) continue;
            profiles.put(profile, new JSObject().put("installed", store.ready(profile))
                .put("received", store.received(profile)).put("total", store.total(profile))
                .put("mapInstalled", store.mapInstalled(profile)).put("partialBytes", store.partialBytes(profile))
                .put("requiredBytes", store.requiredBytes(profile))
                .put("coverageRows", store.metadata(profile).optJSONObject("coverageRows"))
                .put("bounds", store.metadata(profile).optJSONArray("bounds")));
        }
        return new JSObject().put("id",store.id).put("name",store.name).put("mapOnly",store.mapOnly).put("installed",store.ready()).put("profiles", profiles)
            .put("received", store.received("balanced")).put("total", store.total("balanced"))
            .put("coverageRows",store.metadata("balanced").optJSONObject("coverageRows"))
            .put("installedBytes",store.installedBytes()).put("updated",store.updated())
            .put("roadsInstalled",store.graphInstalled()).put("storedPartialBytes",store.storedPartialBytes())
            .put("usableBytes",store.usableBytes())
            .put("downloading",active.get() && store.id.equals(downloadingId))
            .put("downloadingProfile",store.id.equals(downloadingId) ? downloadingProfile : "");
    }

    private JSObject allState() {
        JSObject packages=new JSObject(), first=null;
        for (TripPackageStore store : stores.values()) {
            if (!availableStore(store)) continue;
            JSObject row=state(store);
            if (first==null) first=row;
            packages.put(store.id,row);
        }
        return (first==null ? new JSObject() : first).put("packages",packages);
    }

    @PluginMethod public void info(PluginCall call) {
        if (stores.isEmpty()) { call.reject("trip-package-unavailable"); return; }
        call.resolve(allState());
    }

    private static Object apkArchiveBytes(Context context) {
        try {
            ApplicationInfo app = context.getApplicationInfo();
            if (app.sourceDir == null) return JSONObject.NULL;
            LinkedHashSet<String> filenames = new LinkedHashSet<>();
            filenames.add(app.sourceDir);
            if (app.splitSourceDirs != null) {
                for (String split : app.splitSourceDirs) if (split != null) filenames.add(split);
            }
            long bytes = 0;
            for (String filename : filenames) {
                // ApplicationInfo is supplied by Android, never a bridge argument.
                File archive = new File(filename);
                if (!archive.isFile()) return JSONObject.NULL;
                long size = archive.length();
                if (size <= 0 || Long.MAX_VALUE - bytes < size) return JSONObject.NULL;
                bytes += size;
            }
            return bytes;
        } catch (SecurityException unavailable) {
            return JSONObject.NULL;
        }
    }

    /** App-only counters, on demand. Android includes cache in dataBytes. */
    @PluginMethod public void appStorageStats(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) { call.resolve(new JSObject()); return; }
        Context context = getContext().getApplicationContext();
        metadata.execute(() -> {
            JSObject result = new JSObject();
            try {
                StorageStatsManager manager = context.getSystemService(StorageStatsManager.class);
                if (manager != null) {
                    // Query only this package and user on the application's own volume.
                    java.util.UUID volume = context.getApplicationInfo().storageUuid;
                    StorageStats stats = manager.queryStatsForPackage(
                        volume == null ? StorageManager.UUID_DEFAULT : volume,
                        context.getPackageName(), Process.myUserHandle());
                    result.put("appBytes", stats.getAppBytes())
                        .put("dataBytes", stats.getDataBytes()).put("cacheBytes", stats.getCacheBytes());
                }
            } catch (Exception unavailable) {
                // No new permission or guesses for devices that do not expose the counters.
            }
            call.resolve(result);
        });
    }

    @PluginMethod public void storageSummary(PluginCall call) {
        // Read-only metadata about the known package stores. No path parameters
        // or directory enumeration; do not expose device filenames to the UI.
        Context context = getContext();
        long mapBytes = 0, routingBytes = 0, partialBytes = 0;
        int readyPackages = 0;
        JSONArray packages = new JSONArray();
        boolean busyBefore = active.get();
        for (TripPackageStore store : stores.values()) {
            if (!availableStore(store)) continue;
            long maps = store.storedMapBytes(), roads = store.storedGraphBytes(), partial = store.storedPartialBytes();
            boolean readyMap = false;
            for (String profile : TripPackageStore.PROFILES) readyMap |= store.mapInstalled(profile);
            boolean readyRouting = store.graphInstalled(), readyPair = readyMap && readyRouting;
            if (readyPair) readyPackages++;
            mapBytes += maps; routingBytes += roads; partialBytes += partial;
            packages.put(new JSObject().put("id", store.id).put("name", store.name)
                .put("mapBytes", maps).put("routingBytes", roads).put("partialBytes", partial)
                .put("readyMap", readyMap).put("readyRouting", readyRouting).put("readyPair", readyPair));
        }
        call.resolve(new JSObject().put("schema", 1).put("apkArchiveBytes", apkArchiveBytes(context))
            .put("availableBytes", context.getNoBackupFilesDir().getUsableSpace())
            .put("mapBytes", mapBytes).put("routingBytes", routingBytes).put("partialBytes", partialBytes)
            .put("readyPackages", readyPackages).put("knownPackages", packages.length()).put("packages", packages)
            .put("packageBusy", busyBefore || active.get()));
    }

    @PluginMethod public void checkAvailability(PluginCall call) {
        TripPackageStore store=requested(call);
        if (store == null) { call.resolve(new JSObject().put("published",false)); return; }
        String profile=call.getString("profile","balanced");
        metadata.execute(() -> {
            boolean available=false;
            try { available=store.published(profile); }
            catch (Exception ignored) {}
            call.resolve(new JSObject().put("published",available));
        });
    }

    @PluginMethod public void download(PluginCall call) {
        TripPackageStore store=requested(call);
        if (store == null) { call.reject("trip-package-unavailable"); return; }
        String profile = call.getString("profile", "balanced");
        if (profile == null || store.metadata(profile) == null) { call.reject("invalid-trip-profile"); return; }
        if (!active.compareAndSet(false, true)) { call.reject("trip-download-in-progress"); return; }
        paused.set(false);
        downloadingProfile=profile; downloadingId=store.id;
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
            } finally { downloadingId=null; downloadingProfile=null; active.set(false); }
        });
    }

    @PluginMethod public void pause(PluginCall call) {
        paused.set(true);
        call.resolve();
    }

    @PluginMethod public void discardPartial(PluginCall call) {
        TripPackageStore store = stores.get(call.getString("packageId"));
        Object input = call.getData().opt("expectedBytes");
        if (store == null || !(input instanceof Number)) { call.reject("trip-partial-invalid"); return; }
        double number = ((Number)input).doubleValue();
        long expected = ((Number)input).longValue();
        if (!Double.isFinite(number) || expected <= 0 || number != (double)expected
                || expected > 9007199254740991L) { call.reject("trip-partial-invalid"); return; }
        if (!active.compareAndSet(false, true)) { call.reject("trip-package-busy"); return; }
        try {
            downloads.execute(() -> {
                long freed = 0;
                String error = null;
                try { freed = store.discardPartial(expected); }
                catch (Exception failure) {
                    error = "trip-partial-changed".equals(failure.getMessage())
                            ? "trip-partial-changed" : "trip-partial-delete-failed";
                } finally { active.set(false); }
                if (error != null) call.reject(error);
                else call.resolve(new JSObject().put("schema", 1).put("freedBytes", freed));
            });
        } catch (java.util.concurrent.RejectedExecutionException unavailable) {
            active.set(false);
            call.reject("trip-partial-delete-failed");
        }
    }

    @PluginMethod public void remove(PluginCall call) {
        TripPackageStore store=requested(call);
        if (store == null || !active.compareAndSet(false, true)) { call.reject("trip-package-busy"); return; }
        removing.set(true);
        routes.execute(() -> {
            try {
                closeActor();
                store.remove();
                call.resolve(allState());
            } catch (Exception | LinkageError error) {
                call.reject("trip-remove-failed");
            } finally {
                removing.set(false);
                active.set(false);
            }
        });
    }

    @PluginMethod public void searchCatalog(PluginCall call) {
        try {
            JSONArray rows=new JSONArray();
            for(TripSearchStore s:searchStores.values())rows.put(s.info().put("downloading",s.id.equals(searchingDownload)));
            call.resolve(new JSObject().put("packages",rows).put("busy",searchBusy.get()));
        } catch(Exception failure){call.reject("search-catalog-unavailable");}
    }

    @PluginMethod public void searchDownload(PluginCall call) {
        TripSearchStore s=searchStores.get(call.getString("packageId"));
        if(s==null||!searchBusy.compareAndSet(false,true)){call.reject("search-package-unavailable-or-busy");return;}
        searchPaused.set(false);searchingDownload=s.id;
        boolean wifi=Boolean.TRUE.equals(call.getBoolean("wifiOnly",false));
        searchTransfers.execute(()->{
            try{s.install(searchPaused,wifi);call.resolve(new JSObject().put("installed",true));}
            catch(Exception failure){call.reject(searchPaused.get()?"data-download-paused":"search-download-failed");}
            finally{searchingDownload=null;searchBusy.set(false);}
        });
    }

    @PluginMethod public void searchPause(PluginCall call){searchPaused.set(true);call.resolve();}

    @PluginMethod public void searchRemove(PluginCall call) {
        TripSearchStore s=searchStores.get(call.getString("packageId"));
        if(s==null||!searchBusy.compareAndSet(false,true)){call.reject("search-package-unavailable-or-busy");return;}
        searchTransfers.execute(()->{
            try{s.remove();call.resolve();}
            catch(Exception failure){call.reject("search-remove-failed");}
            finally{searchBusy.set(false);}
        });
    }

    @PluginMethod public void governorateBoundaries(PluginCall call) {
        metadata.execute(()->{
            try {
                JSONObject catalog=new JSONObject(TripPackageStore.asset(getContext(),"tabloh-trip/governorate-boundaries.json"));
                if(!"tabloh-governorate-boundaries/1".equals(catalog.optString("schema")))throw new IOException("boundary-schema");
                call.resolve(new JSObject().put("catalog",catalog));
            }catch(Exception absent){call.resolve(new JSObject().put("available",false));}
        });
    }

    @PluginMethod public void searchPlaces(PluginCall call) {
        String query=call.getString("query","");
        String match=TripSearchQuery.match(query);
        double lon=Double.NaN,lat=Double.NaN;
        JSONArray origin=call.getData().optJSONArray("origin");
        if(origin!=null&&origin.length()==2){
            lon=origin.optDouble(0,Double.NaN);lat=origin.optDouble(1,Double.NaN);
            if(Math.abs(lon)>180||Math.abs(lat)>85){lon=Double.NaN;lat=Double.NaN;}
        }
        final double x=lon,y=lat;
        searchQueries.execute(()->{
            try{
                java.util.ArrayList<TripSearchStore.Hit> hits=new java.util.ArrayList<>();
                int installed=0;
                for(TripSearchStore s:searchStores.values())if(s.installed()){
                    installed++;
                    hits.addAll(s.search(query,match,x,y));
                }
                // A missing address tag must not prevent a geographically verified nearby match.
                TripLandmarkSearch.Plan nearbyPlan=TripLandmarkSearch.split(TripSearchQuery.normalize(query));
                if(nearbyPlan!=null&&!match.isEmpty()&&hits.stream().noneMatch(hit->hit.rank>=30)){
                    java.util.ArrayList<TripSearchStore.Hit> landmarks=new java.util.ArrayList<>(),candidates=new java.util.ArrayList<>();
                    for(TripSearchStore s:searchStores.values())if(s.installed()){
                        landmarks.addAll(s.search(nearbyPlan.landmark,TripSearchQuery.match(nearbyPlan.landmark),x,y));
                        candidates.addAll(s.search(nearbyPlan.name,TripSearchQuery.match(nearbyPlan.name),x,y));
                    }
                    java.util.Comparator<TripSearchStore.Hit> order=java.util.Comparator.comparingInt((TripSearchStore.Hit hit)->hit.rank).reversed().thenComparingDouble(hit->hit.distance).thenComparing(hit->hit.key);
                    landmarks.sort(order);candidates.sort(order);
                    hits.addAll(TripSearchStore.nearLandmarks(nearbyPlan,landmarks,candidates));
                }
                hits.sort(java.util.Comparator.comparingInt((TripSearchStore.Hit hit)->hit.rank).reversed().thenComparingDouble(hit->hit.distance).thenComparing(hit->hit.key));
                JSONArray rows=new JSONArray();java.util.HashSet<String> seen=new java.util.HashSet<>();
                for(TripSearchStore.Hit hit:hits)if(seen.add(hit.key)){
                    rows.put(hit.item);if(rows.length()>=20)break;
                }
                call.resolve(new JSObject().put("results",rows).put("installedRegions",installed));
            }catch(Exception failure){call.reject("offline-search-failed");}
        });
    }

    @PluginMethod public void graphCatalog(PluginCall call){
        try{
            JSONArray rows=new JSONArray();
            for(TripGraphStore s:graphStores.values())rows.put(s.info().put("downloading",s.id.equals(graphDownloadId)));
            call.resolve(new JSObject().put("packages",rows).put("busy",graphBusy.get()));
        }catch(Exception e){call.reject("graph-catalog-unavailable");}
    }

    private final AtomicBoolean availabilityCheck = new AtomicBoolean();
    @PluginMethod public void checkDataAvailability(PluginCall call) {
        String kind = call.getString("kind", ""), id = call.getString("id", "");
        TripGraphStore graph = "graph".equals(kind) ? graphStores.get(id) : null;
        TripSearchStore search = "search".equals(kind) ? searchStores.get(id) : null;
        if (graph == null && search == null) { call.resolve(new JSObject().put("state", "unavailable")); return; }
        if ((graph != null && graph.installed()) || (search != null && search.installed())) {
            call.resolve(new JSObject().put("state", "available")); return;
        }
        if (!availabilityCheck.compareAndSet(false, true)) {
            call.resolve(new JSObject().put("state", "unknown")); return;
        }
        metadata.execute(() -> {
            String state = "unknown";
            try {
                URL base = new URL(TripPackageStore.asset(getContext(),"tabloh-trip/maps-endpoint.txt").trim());
                state = TripDataInstaller.availability(graph != null ? graph.spec : search.spec, base,
                    url -> TripPackageStore.connect(getContext(), url, false));
            } catch (Exception ignored) {
            } finally { availabilityCheck.set(false); }
            call.resolve(new JSObject().put("state", state));
        });
    }

    @PluginMethod public void graphDownload(PluginCall call){
        TripGraphStore s=graphStores.get(call.getString("packageId"));
        if(s==null||!graphBusy.compareAndSet(false,true)){call.reject("graph-package-unavailable-or-busy");return;}
        graphPaused.set(false);graphDownloadId=s.id;
        boolean wifi=Boolean.TRUE.equals(call.getBoolean("wifiOnly",false));
        graphTransfers.execute(()->{
            try{
                s.install(graphPaused,wifi,file->{
                    Valhalla local=openEngine(s.directory,file);
                    try{for(JSONObject probe:s.probes){
                        TripDataInstaller.pause(graphPaused);
                        TripGraphStore.validateProbe(new JSONObject(local.routeRaw(TripGraphStore.request(probe))),probe);
                    }}finally{local.close();}
                });
                call.resolve(new JSObject().put("installed",true));
            }catch(Exception|LinkageError failure){call.reject(graphPaused.get()?"data-download-paused":"graph-download-or-engine-validation-failed");}
            finally{graphDownloadId=null;graphBusy.set(false);}
        });
    }
    @PluginMethod public void graphPause(PluginCall call){graphPaused.set(true);call.resolve();}
    @PluginMethod public void graphRemove(PluginCall call){
        TripGraphStore s=graphStores.get(call.getString("packageId"));
        if(s==null||!graphBusy.compareAndSet(false,true)){call.reject("graph-package-unavailable-or-busy");return;}
        graphRemoving.set(true);
        routes.execute(()->{
            try{if(s.id.equals(actorPack))closeActor();s.remove();call.resolve();}
            catch(Exception|LinkageError failure){call.reject("graph-remove-failed");}
            finally{graphRemoving.set(false);graphBusy.set(false);}
        });
    }
    private void closeActor() {
        if (actor == null) return;
        try { actor.close(); }
        finally { actor = null; actorPack = null; }
    }

    private static JSONObject waypoint(JSONArray point) throws Exception {
        if (point == null || point.length() != 2) throw new IllegalArgumentException();
        double lon = point.getDouble(0), lat = point.getDouble(1);
        if (!Double.isFinite(lat) || !Double.isFinite(lon) || Math.abs(lat)>85 || Math.abs(lon)>180) {
            throw new IllegalArgumentException();
        }
        return new JSONObject().put("lon", lon).put("lat", lat);
    }

    private Valhalla engine(String id,File directory,File archive) throws Exception {
        if(actor!=null&&id.equals(actorPack))return actor;
        closeActor();actor=openEngine(directory,archive);actorPack=id;return actor;
    }

    private Valhalla openEngine(File directory,File archive) throws Exception {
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
        graph.put("tile_dir",directory.getAbsolutePath());
        graph.put("tile_extract",archive.getAbsolutePath());
        graph.put("max_cache_size", 64000000).put("use_lru_mem_cache", true).put("lru_mem_cache_hard_control", true);
        graph.remove("tile_url");
        graph.remove("traffic_extract");
        File file = File.createTempFile("valhalla-", ".json", context.getCacheDir());
        try {
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(config.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            }
            return new Valhalla(file.getAbsolutePath());
        } finally { file.delete(); }
    }

    @PluginMethod public void route(PluginCall call) {
        TripPackageStore store=requested(call);
        TripGraphStore graph=store==null?graphStores.get(call.getString("packageId")):null;
        if(store==null?(graph==null||!graph.installed()):!store.ready()){call.reject("offline-trip-not-installed");return;}
        final String request, costing;
        final int waypointCount;
        try {
            Object rawCosting = call.getData().opt("costing");
            if (rawCosting != null && !"auto".equals(rawCosting) && !"motorcycle".equals(rawCosting))
                throw new IllegalArgumentException("invalid-costing");
            costing = rawCosting == null ? "auto" : (String)rawCosting;
            Object rawVia = call.getData().opt("via");
            if (rawVia != null && !(rawVia instanceof JSONArray))
                throw new IllegalArgumentException("invalid-waypoints");
            JSONArray via = rawVia == null ? new JSONArray() : (JSONArray)rawVia;
            if (via.length() > 10) throw new IllegalArgumentException("too-many-waypoints");
            JSONArray locations = new JSONArray().put(waypoint(call.getArray("from")));
            for (int i = 0; i < via.length(); i++) locations.put(waypoint(via.getJSONArray(i)));
            locations.put(waypoint(call.getArray("to")));
            waypointCount = locations.length();
            request = new JSONObject().put("locations", locations).put("costing", costing)
                .put("alternates", waypointCount == 2 && Boolean.TRUE.equals(call.getBoolean("alternatives", false)) ? 1 : 0)
                .put("format","osrm").put("shape_format","geojson").put("directions_type","maneuvers").toString();
        } catch (Exception error) { call.reject("invalid-route-endpoints"); return; }
        routes.execute(() -> {
            try {
                if(store==null?(graphRemoving.get()||!graph.installed()):(removing.get()||!store.ready())){call.reject("offline-trip-not-installed");return;}
                Valhalla local=store==null?engine(graph.id,graph.directory,graph.archive()):engine(store.id,store.installed,new File(store.installed,"routing.tar"));
                JSObject response=new JSObject(local.routeRaw(request));
                if (!"Ok".equals(response.optString("code"))) { call.reject("no-local-trip-route"); return; }
                response.put("tablohCosting",costing).put("tablohWaypointCount",waypointCount);
                call.resolve(response);
            } catch (Exception | LinkageError e) { call.reject("no-local-trip-route"); }
        });
    }

    @Override protected void handleOnDestroy() {
        paused.set(true);searchPaused.set(true);graphPaused.set(true);
        downloads.shutdown();searchTransfers.shutdown();searchQueries.shutdownNow();graphTransfers.shutdown();
        metadata.shutdownNow();
        routes.execute(this::closeActor);
        routes.shutdown();
        super.handleOnDestroy();
    }
}
