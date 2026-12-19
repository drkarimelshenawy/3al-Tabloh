package com.altabloh.app;

import android.content.Context;
import android.app.usage.StorageStats;
import android.app.usage.StorageStatsManager;
import android.os.Build;
import android.os.Process;
import android.os.storage.StorageManager;
import android.content.pm.ApplicationInfo;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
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
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name="TablohOfflineTrip")
public class TablohOfflineTripPlugin extends Plugin {
    private final ExecutorService downloads = Executors.newSingleThreadExecutor();
    private final ExecutorService routes = Executors.newSingleThreadExecutor();
    private final ExecutorService metadata = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean active = new AtomicBoolean();
    private static final AtomicBoolean removing = new AtomicBoolean();
    private final Map<String,TripPackageStore> stores = new LinkedHashMap<>();
    private final Map<String,TripSearchStore> searchStores = new LinkedHashMap<>();
    private final ExecutorService searchTransfers = Executors.newSingleThreadExecutor();
    private final ExecutorService searchQueries = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean searchBusy = new AtomicBoolean();
    private final Map<String,TripGraphStore> graphStores = new LinkedHashMap<>();
    private final ExecutorService completion = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean graphBusy = new AtomicBoolean(), graphRemoving = new AtomicBoolean();
    private Valhalla actor;
    private String actorPack;
    private boolean legacyDemoQa;

    @Override public void load() {
        try {
            JSONArray catalog=new JSONArray(TripPackageStore.asset(getContext(),"tabloh-trip/search-catalog.json"));
            java.util.Map<String,Integer> regions=new java.util.HashMap<>();
            if(catalog.length()>54)throw new IOException("invalid-search-catalog");
            for(int i=0;i<catalog.length();i++){
                TripSearchStore s=new TripSearchStore(getContext(),catalog.getJSONObject(i));
                int editions=regions.getOrDefault(s.governorate,0)+1;
                if(editions>2||searchStores.containsKey(s.id))throw new IOException("invalid-search-catalog");
                regions.put(s.governorate,editions);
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
        TablohOfflineUpdateWorker.schedule(context.getApplicationContext());
    }

    @PluginMethod public void offlineUpdates(PluginCall call) {
        Context context=getContext().getApplicationContext();
        metadata.execute(()->{
            try{
                call.resolve(new JSObject().put("enabled",TablohOfflineUpdateWorker.enabled(context))
                    .put("checkedAt",TablohOfflineUpdateWorker.prefs(context).getLong("checkedAt",0))
                    .put("status",TablohOfflineUpdateWorker.prefs(context).getBoolean("unavailable",false)?"unpublished":"ready")
                    .put("packages",TablohOfflineUpdateWorker.cached(context)));
            }catch(Exception e){call.reject("offline-update-index-unavailable");}
        });
    }
    @PluginMethod public void checkOfflineUpdates(PluginCall call) {
        Context context=getContext().getApplicationContext();
        metadata.execute(()->{
            try{
                JSONObject result=TablohOfflineUpdateWorker.scan(context,false,()->Thread.currentThread().isInterrupted());
                call.resolve(new JSObject().put("enabled",TablohOfflineUpdateWorker.enabled(context))
                    .put("checkedAt",TablohOfflineUpdateWorker.prefs(context).getLong("checkedAt",0))
                    .put("status",result.optString("status")).put("packages",result.optJSONArray("packages")));
            }catch(Exception e){call.reject("offline-update-index-unavailable");}
        });
    }
    @PluginMethod public void setOfflineUpdateChecks(PluginCall call) {
        if(call.getBoolean("enabled")==null){call.reject("invalid-offline-update-setting");return;}
        TablohOfflineUpdateWorker.setEnabled(getContext().getApplicationContext(),Boolean.TRUE.equals(call.getBoolean("enabled")));
        call.resolve();
    }
    @PluginMethod public void downloadOfflineUpdate(PluginCall call) {
        Context context=getContext().getApplicationContext();
        downloads.execute(()->{
            try{
                JSONArray rows=TablohOfflineUpdateWorker.selection(context,call.getString("key"));
                synchronized(TablohOfflineDownloadWorker.QUEUE_GATE){
                    if(active.get()||searchBusy.get()||graphBusy.get()||removing.get()||graphRemoving.get()
                       ||TablohOfflineDownloadWorker.active(context)!=null){call.reject("offline-download-running");return;}
                    TablohOfflineDownloadWorker.schedule(context,rows,Boolean.TRUE.equals(call.getBoolean("wifiOnly",false)));
                }
                call.resolve();
            }catch(Exception unavailable){call.reject("offline-update-catalog-required");}
        });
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

    private JSObject state(TripPackageStore store, WorkInfo job) {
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
        String profile = TablohOfflineDownloadWorker.profile(job, store.id);
        return new JSObject().put("id",store.id).put("name",store.name).put("mapOnly",store.mapOnly).put("installed",store.ready()).put("profiles", profiles)
            .put("received", store.received("balanced")).put("total", store.total("balanced"))
            .put("coverageRows",store.metadata("balanced").optJSONObject("coverageRows"))
            .put("installedBytes",store.installedBytes()).put("updated",store.updated())
            .put("roadsInstalled",store.graphInstalled()).put("storedPartialBytes",store.storedPartialBytes())
            .put("usableBytes",store.usableBytes())
            .put("downloading",!profile.isEmpty() && !(store.mapOnly ? store.mapInstalled(profile) : store.ready(profile)))
            .put("downloadingProfile",profile);
    }

    private JSObject allState() {
        WorkInfo job = currentWork();
        JSObject packages=new JSObject(), first=null;
        for (TripPackageStore store : stores.values()) {
            if (!availableStore(store)) continue;
            JSObject row=state(store,job);
            if (first==null) first=row;
            packages.put(store.id,row);
        }
        return catalogResponse(first, packages, transferState(job));
    }

    // Keep the legacy top-level fields without ever making a package row its own ancestor.
    // JSObject.put retains object identity, so attaching packages directly to first creates
    // first -> packages -> first and crashes Android's JSONStringer on serialization.
    static JSObject catalogResponse(JSObject first, JSObject packages, String transferState) {
        JSObject result = new JSObject();
        if (first != null) {
            java.util.Iterator<String> keys = first.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                result.put(key, first.opt(key));
            }
        }
        return result.put("packages",packages)
            .put("backgroundDownloads",true).put("transferState",transferState);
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
        boolean busyBefore = active.get() || currentWork()!=null;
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
            .put("packageBusy", busyBefore || active.get() || currentWork()!=null));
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

    private WorkInfo currentWork() {
        try { return TablohOfflineDownloadWorker.active(getContext()); }
        catch (Exception unavailable) { return null; }
    }

    private static String transferState(WorkInfo job) {
        return job == null ? "" : job.getState() == WorkInfo.State.RUNNING ? "running" : "waiting";
    }

    private boolean reserveMutation(AtomicBoolean flag) {
        synchronized (TablohOfflineDownloadWorker.QUEUE_GATE) {
            try {
                return TablohOfflineDownloadWorker.active(getContext()) == null
                    && !TablohOfflineDownloadWorker.FILE_GATE.isLocked() && flag.compareAndSet(false, true);
            } catch (Exception unavailable) { return false; }
        }
    }

    private void installSelection(PluginCall call, JSONArray requestedRows, String pausedCode) {
        try {
            JSONArray rows = new JSONArray();
            for (TablohOfflineDownloadWorker.Pack pack : TablohOfflineDownloadWorker.parse(requestedRows)) {
                if ("map".equals(pack.kind)) {
                    TripPackageStore store=stores.get(pack.id);
                    if (store==null || !availableStore(store) || store.metadata(pack.profile)==null)
                        throw new IOException("trip-package-unavailable");
                } else if ("graph".equals(pack.kind) ? !graphStores.containsKey(pack.id) : !searchStores.containsKey(pack.id))
                    throw new IOException("offline-package-unavailable");
                // Only catalog identifiers and profile go into the persistent request.
                rows.put(new JSONObject().put("kind",pack.kind).put("id",pack.id).put("profile",pack.profile));
            }
            Context context=getContext().getApplicationContext();
            final OneTimeWorkRequest work;
            synchronized (TablohOfflineDownloadWorker.QUEUE_GATE) {
                if (active.get() || searchBusy.get() || graphBusy.get() || TablohOfflineDownloadWorker.active(context)!=null) {
                    call.reject("trip-download-in-progress");return;
                }
                work=TablohOfflineDownloadWorker.schedule(context,rows,Boolean.TRUE.equals(call.getBoolean("wifiOnly",false)));
            }
            // Observing a result is optional; destroying this plugin never stops the work.
            completion.execute(() -> {
                WorkManager manager=WorkManager.getInstance(context);
                try {
                    for (;;) {
                        WorkInfo info=manager.getWorkInfoById(work.getId()).get(6,TimeUnit.SECONDS);
                        if (info==null) { call.reject("offline-download-status-unavailable");return; }
                        switch (info.getState()) {
                            case SUCCEEDED: call.resolve(new JSObject().put("installed",true));return;
                            case CANCELLED: call.reject(pausedCode);return;
                            case FAILED: call.reject(info.getOutputData().getString("reason")==null
                                ? "offline-download-incomplete" : info.getOutputData().getString("reason"));return;
                            default: Thread.sleep(1200);
                        }
                    }
                } catch (InterruptedException detached) { Thread.currentThread().interrupt(); }
                catch (Exception unavailable) { call.reject("offline-download-status-unavailable"); }
            });
        } catch (Exception unavailable) { call.reject("offline-transfer-not-scheduled"); }
    }

    private void installOne(PluginCall call, String kind, String profile, String pausedCode) {
        installSelection(call,new JSONArray().put(new JSObject().put("kind",kind)
            .put("id",call.getString("packageId","")).put("profile",profile)),pausedCode);
    }

    private void pauseWork(PluginCall call, String kind) {
        synchronized (TablohOfflineDownloadWorker.QUEUE_GATE) {
            try {
                WorkInfo job=TablohOfflineDownloadWorker.active(getContext());
                if (job!=null && (kind==null || TablohOfflineDownloadWorker.includes(job,kind,null)))
                    WorkManager.getInstance(getContext()).cancelWorkById(job.getId()).getResult().get(6,TimeUnit.SECONDS);
                call.resolve();
            } catch (Exception unavailable) { call.reject("offline-pause-unavailable"); }
        }
    }

    @PluginMethod public void download(PluginCall call) {
        installOne(call,"map",call.getString("profile","balanced"),"trip-download-paused");
    }
    @PluginMethod public void pause(PluginCall call) { pauseWork(call,"map"); }
    @PluginMethod public void downloadSelection(PluginCall call) {
        installSelection(call,call.getData().optJSONArray("packs"),"data-download-paused");
    }
    @PluginMethod public void pauseSelection(PluginCall call) { pauseWork(call,null); }

    @PluginMethod public void discardPartial(PluginCall call) {
        TripPackageStore store = stores.get(call.getString("packageId"));
        Object input = call.getData().opt("expectedBytes");
        if (store == null || !(input instanceof Number)) { call.reject("trip-partial-invalid"); return; }
        double number = ((Number)input).doubleValue();
        long expected = ((Number)input).longValue();
        if (!Double.isFinite(number) || expected <= 0 || number != (double)expected
                || expected > 9007199254740991L) { call.reject("trip-partial-invalid"); return; }
        if (!reserveMutation(active)) { call.reject("trip-package-busy"); return; }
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
        if (store == null || !reserveMutation(active)) { call.reject("trip-package-busy"); return; }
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
            WorkInfo job=currentWork();
            for(TripSearchStore s:searchStores.values())
                rows.put(s.info().put("downloading",!s.installed() && TablohOfflineDownloadWorker.includes(job,"search",s.id)));
            call.resolve(new JSObject().put("packages",rows).put("busy",searchBusy.get() || TablohOfflineDownloadWorker.includes(job,"search",null))
                .put("transferState",TablohOfflineDownloadWorker.includes(job,"search",null)?transferState(job):""));
        } catch(Exception failure){call.reject("search-catalog-unavailable");}
    }

    @PluginMethod public void searchDownload(PluginCall call) { installOne(call,"search","","data-download-paused"); }
    @PluginMethod public void searchPause(PluginCall call) { pauseWork(call,"search"); }

    @PluginMethod public void searchRemove(PluginCall call) {
        TripSearchStore s=searchStores.get(call.getString("packageId"));
        if(s==null||!reserveMutation(searchBusy)){call.reject("search-package-unavailable-or-busy");return;}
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

    private java.util.Collection<TripSearchStore> latestInstalledSearches(){
        Map<String,TripSearchStore> latest=new LinkedHashMap<>();
        for(TripSearchStore s:searchStores.values())if(s.installed()){
            TripSearchStore previous=latest.get(s.governorate);
            if(previous==null||s.id.compareTo(previous.id)>0)latest.put(s.governorate,s);
        }
        return latest.values();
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
                for(TripSearchStore s:latestInstalledSearches()){
                    installed++;
                    hits.addAll(s.search(query,match,x,y));
                }
                // A missing address tag must not prevent a geographically verified nearby match.
                TripLandmarkSearch.Plan nearbyPlan=TripLandmarkSearch.split(TripSearchQuery.normalize(query));
                if(nearbyPlan!=null&&!match.isEmpty()&&hits.stream().noneMatch(hit->hit.rank>=30)){
                    java.util.ArrayList<TripSearchStore.Hit> landmarks=new java.util.ArrayList<>(),candidates=new java.util.ArrayList<>();
                    for(TripSearchStore s:latestInstalledSearches()){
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
            WorkInfo job=currentWork();
            for(TripGraphStore s:graphStores.values())
                rows.put(s.info().put("downloading",!s.installed() && TablohOfflineDownloadWorker.includes(job,"graph",s.id)));
            call.resolve(new JSObject().put("packages",rows).put("busy",graphBusy.get() || TablohOfflineDownloadWorker.includes(job,"graph",null))
                .put("transferState",TablohOfflineDownloadWorker.includes(job,"graph",null)?transferState(job):""));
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

    @PluginMethod public void graphDownload(PluginCall call) { installOne(call,"graph","","data-download-paused"); }
    @PluginMethod public void graphPause(PluginCall call) { pauseWork(call,"graph"); }
    @PluginMethod public void graphRemove(PluginCall call){
        TripGraphStore s=graphStores.get(call.getString("packageId"));
        if(s==null||!reserveMutation(graphBusy)){call.reject("graph-package-unavailable-or-busy");return;}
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
        closeActor();actor=TripGraphStore.openEngine(getContext(),directory,archive);actorPack=id;return actor;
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
        completion.shutdownNow();
        downloads.shutdown();searchTransfers.shutdown();searchQueries.shutdownNow();
        metadata.shutdownNow();
        routes.execute(this::closeActor);
        routes.shutdown();
        super.handleOnDestroy();
    }
}
