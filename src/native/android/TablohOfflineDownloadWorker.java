package com.altabloh.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.SystemClock;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.ForegroundInfo;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.valhalla.valhalla.Valhalla;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.LongSupplier;
import org.json.JSONArray;
import org.json.JSONObject;

/** Durable, user-approved downloads. No Activity, WebView, route or position is stored. */
public final class TablohOfflineDownloadWorker extends Worker {
    private static final String WORK = "tabloh-offline-transfer-v1";
    private static final String CHANNEL = "tabloh-offline-downloads-v1";
    private static final int MAX_PACKAGES = 28;
    private static final long BACKGROUND_SLICE_MS = TimeUnit.MINUTES.toMillis(7);
    static final Object QUEUE_GATE = new Object();
    // Cancellation is visible in WorkManager before all file handles actually close.
    // Deletion and a replacement job must wait until the previous installer exits.
    static final ReentrantLock FILE_GATE = new ReentrantLock();

    static final class Pack {
        final String kind, id, profile;
        Pack(String kind, String id, String profile) throws IOException {
            if (!TripPackageStore.validId(id) || !("map".equals(kind) || "graph".equals(kind) || "search".equals(kind))
                || ("map".equals(kind) ? !java.util.Arrays.asList(TripPackageStore.PROFILES).contains(profile) : !"".equals(profile)))
                throw new IOException("invalid-offline-selection");
            this.kind = kind; this.id = id; this.profile = profile;
        }
        String tag() { return "tabloh-offline:" + kind + ":" + id + ":" + profile; }
    }

    static List<Pack> parse(JSONArray array) throws Exception {
        if (array == null || array.length() < 1 || array.length() > MAX_PACKAGES) throw new IOException("invalid-offline-selection");
        List<Pack> packs = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < array.length(); i++) {
            JSONObject row = array.getJSONObject(i);
            Pack pack = new Pack(row.getString("kind"), row.getString("id"), row.optString("profile", ""));
            if (!seen.add(pack.kind + ":" + pack.id)) throw new IOException("invalid-offline-selection");
            packs.add(pack);
        }
        return packs;
    }

    static WorkInfo active(Context context) throws Exception {
        for (WorkInfo info : WorkManager.getInstance(context).getWorkInfosForUniqueWork(WORK).get(6, TimeUnit.SECONDS))
            if (!info.getState().isFinished()) return info;
        return null;
    }

    static boolean includes(WorkInfo info, String kind, String id) {
        if (info == null) return false;
        String prefix = "tabloh-offline:" + kind + ":" + (id == null ? "" : id + ":");
        for (String tag : info.getTags()) if (tag.startsWith(prefix)) return true;
        return false;
    }

    static String profile(WorkInfo info, String id) {
        if (info != null) {
            String prefix = "tabloh-offline:map:" + id + ":";
            for (String tag : info.getTags()) if (tag.startsWith(prefix)) return tag.substring(prefix.length());
        }
        return "";
    }

    static OneTimeWorkRequest schedule(Context context, JSONArray rows, boolean wifi) throws Exception {
        List<Pack> packs = parse(rows);
        Constraints.Builder conditions = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED);
        if (wifi && Build.VERSION.SDK_INT >= 28) conditions.setRequiredNetworkRequest(new NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), NetworkType.CONNECTED);
        OneTimeWorkRequest.Builder builder = new OneTimeWorkRequest.Builder(TablohOfflineDownloadWorker.class)
            .setInputData(new Data.Builder().putString("packs", rows.toString()).putBoolean("wifi", wifi).build())
            .setConstraints(conditions.build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS);
        for (Pack pack : packs) builder.addTag(pack.tag());
        OneTimeWorkRequest request = builder.build();
        WorkManager.getInstance(context).enqueueUniqueWork(WORK, ExistingWorkPolicy.KEEP, request)
            .getResult().get(6, TimeUnit.SECONDS);
        return request;
    }

    static boolean retryable(Throwable failure) {
        return failure instanceof java.net.SocketException
            || failure instanceof java.net.SocketTimeoutException
            || failure instanceof java.net.UnknownHostException
            || failure instanceof java.io.EOFException
            || "trip-wifi-unavailable".equals(failure.getMessage())
            || "offline-http-retry".equals(failure.getMessage());
    }

    private final AtomicBoolean stopped = new AtomicBoolean();
    private ScheduledExecutorService fallbackTimer;
    private long startedAt;

    public TablohOfflineDownloadWorker(@NonNull Context context, @NonNull WorkerParameters parameters) {
        super(context, parameters);
    }

    @Override public void onStopped() { stopped.set(true); }

    private static JSONObject manifest(Context context, Pack pack) throws Exception {
        JSONArray catalog = new JSONArray(TripPackageStore.asset(context, "tabloh-trip/" + pack.kind + "-catalog.json"));
        for (int i = 0; i < catalog.length(); i++) {
            JSONObject entry = catalog.getJSONObject(i);
            if (pack.id.equals(entry.optString("id"))) return entry;
        }
        throw new IOException("offline-package-no-longer-listed");
    }

    @NonNull @Override public Result doWork() {
        Context context = getApplicationContext();
        final List<Pack> packs;
        try { packs = parse(new JSONArray(getInputData().getString("packs"))); }
        catch (Exception invalid) { return failure("invalid-offline-selection"); }
        final boolean wifi = getInputData().getBoolean("wifi", false);
        if (!FILE_GATE.tryLock()) return Result.retry();
        startedAt = SystemClock.elapsedRealtime();
        try {
            for (int index = 0; index < packs.size(); index++) {
                TripDataInstaller.pause(stopped);
                Pack pack = packs.get(index);
                if ("map".equals(pack.kind)) {
                    TripPackageStore store = new TripPackageStore(context, pack.id);
                    if (!(store.mapOnly ? store.mapInstalled(pack.profile) : store.ready(pack.profile))) install(store.name, store.total(pack.profile),
                        () -> store.received(pack.profile), index, packs.size(), wifi, () -> store.install(pack.profile, stopped, wifi));
                } else if ("search".equals(pack.kind)) {
                    TripSearchStore store = new TripSearchStore(context, manifest(context, pack));
                    if (!store.installed()) install(store.name, store.spec.bytes, store::partial, index, packs.size(), wifi,
                        () -> store.install(stopped, wifi));
                } else {
                    TripGraphStore store = new TripGraphStore(context, manifest(context, pack));
                    if (!store.installed()) install(store.name, store.spec.bytes,
                        () -> new File(store.directory, store.spec.compressed + ".partial").length(), index, packs.size(), wifi,
                        () -> store.install(stopped, wifi, file -> validateGraph(context, store, file)));
                }
            }
            return Result.success();
        } catch (Exception fail) {
            if (isStopped() || stopped.get()) return Result.retry();
            if (retryable(fail) && ("trip-wifi-unavailable".equals(fail.getMessage()) || getRunAttemptCount() < 8))
                return Result.retry();
            String code = fail.getMessage();
            return failure("insufficient-trip-storage".equals(code) || "insufficient-data-storage".equals(code)
                ? "insufficient-trip-storage" : "offline-download-incomplete");
        } catch (LinkageError unavailable) {
            return failure("offline-routing-engine-unavailable");
        } finally {
            if (fallbackTimer != null) fallbackTimer.shutdownNow();
            FILE_GATE.unlock();
        }
    }

    private static Result failure(String reason) {
        return Result.failure(new Data.Builder().putString("reason", reason).build());
    }

    private void validateGraph(Context context, TripGraphStore store, File file) throws Exception {
        Valhalla engine = TripGraphStore.openEngine(context, store.directory, file);
        try {
            for (JSONObject probe : store.probes) {
                TripDataInstaller.pause(stopped);
                TripGraphStore.validateProbe(new JSONObject(engine.routeRaw(TripGraphStore.request(probe))), probe);
            }
        } finally { engine.close(); }
    }

    private interface Install { void run() throws Exception; }

    private void install(String name, long bytes, LongSupplier received, int index, int count, boolean wifi,
                         Install operation) throws Exception {
        Context context = getApplicationContext();
        if (wifi && !TripPackageStore.hasWifi(context)) throw new IOException("trip-wifi-unavailable");
        // After a reboot or system stop, Android may not allow foreground-service
        // promotion. A checkpointed slice can still run as normal scheduled work.
        if (fallbackTimer == null) {
            try { setForegroundAsync(notification(name, bytes, received.getAsLong(), index, count)).get(10, TimeUnit.SECONDS); }
            catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException | IllegalStateException denied) {
                fallbackTimer = Executors.newSingleThreadScheduledExecutor();
                long left = BACKGROUND_SLICE_MS - (SystemClock.elapsedRealtime() - startedAt);
                if (left <= 0) stopped.set(true);
                else fallbackTimer.schedule(() -> stopped.set(true), left, TimeUnit.MILLISECONDS);
            }
        }
        TripDataInstaller.pause(stopped);
        if (fallbackTimer != null) { operation.run(); return; }
        ScheduledExecutorService progress = Executors.newSingleThreadScheduledExecutor();
        progress.scheduleWithFixedDelay(() -> {
            if (stopped.get() || isStopped()) return;
            try { setForegroundAsync(notification(name, bytes, received.getAsLong(), index, count)).get(4, TimeUnit.SECONDS); }
            catch (Exception ignored) { /* Can stop concurrently with progress updates. */ }
        }, 2, 2, TimeUnit.SECONDS);
        try { operation.run(); }
        finally {
            progress.shutdownNow();
            try { progress.awaitTermination(5, TimeUnit.SECONDS); }
            catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); }
        }
    }

    private ForegroundInfo notification(String name, long bytes, long received, int index, int count) {
        Context context = getApplicationContext();
        boolean ar = "ar".equals(context.getResources().getConfiguration().getLocales().get(0).getLanguage());
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && manager != null) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, ar ? "تنزيل الحزم دون إنترنت" : "Offline package downloads",
                NotificationManager.IMPORTANCE_LOW);
            manager.createNotificationChannel(channel);
        }
        int notificationId = 0x31000000 | (getId().hashCode() & 0x00ffffff);
        PendingIntent pause = WorkManager.getInstance(context).createCancelPendingIntent(getId());
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, CHANNEL) : new Notification.Builder(context);
        builder.setSmallIcon(R.drawable.tabloh_notification_small).setOnlyAlertOnce(true).setOngoing(true)
            .setContentTitle(ar ? "تنزيل حزم الملاحة" : "Downloading offline packs")
            .setContentText(name + (count > 1 ? " · " + (index + 1) + "/" + count : ""))
            .setProgress(100, bytes <= 0 ? 0 : (int) Math.min(99, received * 100L / bytes), bytes <= 0 || received >= bytes)
            .addAction(new Notification.Action.Builder(null, ar ? "إيقاف مؤقت" : "Pause", pause).build());
        if (launch != null) builder.setContentIntent(PendingIntent.getActivity(context, notificationId, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return Build.VERSION.SDK_INT >= 29
            ? new ForegroundInfo(notificationId, builder.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            : new ForegroundInfo(notificationId, builder.build());
    }
}
