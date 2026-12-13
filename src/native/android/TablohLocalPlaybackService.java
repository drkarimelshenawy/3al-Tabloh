package com.altabloh.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioRouting;
import android.media.AudioTrack;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import android.content.UriPermission;
import android.util.AtomicFile;
import org.json.JSONArray;
import org.json.JSONObject;
import androidx.media3.common.MediaMetadata;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Player;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import androidx.media3.session.CommandButton;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.SessionCommand;
import androidx.media3.session.SessionResult;
import androidx.media3.session.SessionError;
import com.google.common.collect.ImmutableList;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;

/** Owns exactly one local player. Android owns notification and Bluetooth transport routing. */
@OptIn(markerClass = UnstableApi.class)
public final class TablohLocalPlaybackService extends MediaSessionService {
    static final SessionCommand STOP = new SessionCommand("com.altabloh.app.media.STOP", Bundle.EMPTY);
    private static volatile boolean running;
    // In-memory only, so Activity recreation can explain an emptied service queue.
    private static volatile boolean reselectRequired;
    private static TablohLocalPlaybackService current;
    private static final Set<Runnable> routeObservers = new LinkedHashSet<>();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable restoreVolume = () -> applyDuck(1f, 0L);
    private final Runnable resampleRoute = TablohLocalPlaybackService::announceRouteChange;
    private MediaSession session;
    private AudioTrack observedTrack;
    private final AudioRouting.OnRoutingChangedListener routeChanged = routing -> {
        if (routing == observedTrack && current == this) announceRouteChange();
    };
    private Runnable stopWatchingStorage;
    private CancellationSignal storageProbe;
    private float musicLevel = 0.7f;
    private float musicFactor = 1f;
    private final Runnable checkpoint = new Runnable() {
        @Override public void run() {
            if (session == null) return;
            RememberedQueue.checkpoint(TablohLocalPlaybackService.this, session.getPlayer());
            main.postDelayed(this, 5000L);
        }
    };

    // Same-process bridge, called only on the main looper. No service start or playback command.
    static void setMusicLevel(float level) {
        if (current != null) { current.musicLevel = level; current.applyVolume(); }
    }

    static void setInterruptionGain(float factor, long durationMs) {
        if (current != null) current.applyDuck(factor, durationMs);
    }

    private void applyDuck(float factor, long durationMs) {
        main.removeCallbacks(restoreVolume);
        musicFactor = factor;
        applyVolume();
        if (factor < 1f && durationMs > 0) main.postDelayed(restoreVolume, durationMs);
    }

    private void applyVolume() {
        if (session != null) session.getPlayer().setVolume(musicLevel * musicFactor);
    }

    // Reads on the player's application (main) looper. Only the exact local track is observed;
    // system policies and available-device lists cannot establish this stream's actual route.
    static void addRouteObserver(Runnable observer) { routeObservers.add(observer); }
    static void removeRouteObserver(Runnable observer) { routeObservers.remove(observer); }
    private static void announceRouteChange() {
        for (Runnable observer : new ArrayList<>(routeObservers)) {
            try { observer.run(); } catch (RuntimeException unavailable) { /* UI is optional. */ }
        }
    }

    private void observeTrack(AudioTrack track) {
        if (observedTrack == track) return;
        if (observedTrack != null) {
            try { observedTrack.removeOnRoutingChangedListener(routeChanged); }
            catch (RuntimeException unavailable) { /* Track may already be released by Media3. */ }
        }
        observedTrack = track;
        if (track != null) {
            try { track.addOnRoutingChangedListener(routeChanged, main); }
            catch (RuntimeException unavailable) { /* A later snapshot may still observe the route. */ }
        }
        sampleRouteAfterTransition();
    }

    private void sampleRouteAfterTransition() {
        announceRouteChange(); // Clear promptly on pause, stop or track replacement.
        main.removeCallbacks(resampleRoute);
        // A new sink's routing can settle just after the player changes state or registers a listener.
        if (current == this && !routeObservers.isEmpty()) main.postDelayed(resampleRoute, 250L);
    }

    static List<Integer> actualLocalOutputTypes() {
        TablohLocalPlaybackService service = current;
        List<Integer> result = new ArrayList<>();
        if (service == null || service.session == null || !service.session.getPlayer().isPlaying()) return result;
        AudioTrack track = service.observedTrack;
        if (track == null) return result;
        try {
            if (track.getState() != AudioTrack.STATE_INITIALIZED || track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) return result;
            if (Build.VERSION.SDK_INT >= 36) {
                for (AudioDeviceInfo device : track.getRoutedDevices()) result.add(device.getType());
            } else {
                AudioDeviceInfo device = track.getRoutedDevice();
                if (device != null) result.add(device.getType());
            }
        } catch (RuntimeException unavailable) { result.clear(); }
        return result;
    }

    static boolean isRunning() { return running; }
    static boolean requiresReselection() { return reselectRequired; }
    static void clearReselection() { reselectRequired = false; }

    private static Uri currentSource(Player player) {
        MediaItem item = player.getCurrentMediaItem();
        Uri uri = item != null && item.localConfiguration != null ? item.localConfiguration.uri : null;
        return uri != null && "content".equals(uri.getScheme()) ? uri : null;
    }

    private void discardUnreadableQueue(Player player, MediaItem expected) {
        // Ignore a stale error/probe if the user selected a replacement before it completed.
        if (session == null || session.getPlayer() != player) return;
        MediaItem now = player.getCurrentMediaItem();
        if (now == null || !now.mediaId.equals(expected.mediaId)) return;
        reselectRequired = true;
        RememberedQueue.checkpoint(this, player);
        player.pause();
        player.stop();
        player.clearMediaItems();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private static boolean isSourceReadFailure(PlaybackException error) {
        // Decoder, unsupported MIME, audio-focus and other unrelated failures do not
        // invalidate a user-selected queue. Generic I/O is scoped to a content source below.
        return error.errorCode == PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND
                || error.errorCode == PlaybackException.ERROR_CODE_IO_NO_PERMISSION
                || error.errorCode == PlaybackException.ERROR_CODE_IO_UNSPECIFIED;
    }

    private void watchMountedStorage(Player player) {
        // Storage-volume changes are not Bluetooth/USB audio-output changes.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        StorageManager storage = (StorageManager) getSystemService(Context.STORAGE_SERVICE);
        if (storage == null) return;
        StorageManager.StorageVolumeCallback callback = new StorageManager.StorageVolumeCallback() {
            @Override public void onStateChanged(StorageVolume volume) {
                String state = volume.getState();
                if (Environment.MEDIA_UNMOUNTED.equals(state) || Environment.MEDIA_REMOVED.equals(state)
                        || Environment.MEDIA_BAD_REMOVAL.equals(state)) {
                    verifySelectedExternalStorageItem(player);
                }
            }
        };
        try {
            storage.registerStorageVolumeCallback(getMainExecutor(), callback);
            stopWatchingStorage = () -> storage.unregisterStorageVolumeCallback(callback);
        } catch (RuntimeException unavailable) {
            // Mounted-storage observation is optional. Actual Media3 read failures still protect the queue.
        }
    }

    private void verifySelectedExternalStorageItem(Player player) {
        if (session == null || session.getPlayer() != player || storageProbe != null) return;
        Uri uri = currentSource(player);
        MediaItem item = player.getCurrentMediaItem();
        // No remote/cloud provider lookup on unrelated USB events. Never scan other files or use path guesses.
        if (item == null || uri == null || !"com.android.externalstorage.documents".equals(uri.getAuthority()))
            return;
        CancellationSignal probe = new CancellationSignal();
        storageProbe = probe;
        new Thread(() -> {
            boolean unreadable = false;
            try (ParcelFileDescriptor fd = getContentResolver().openFileDescriptor(uri, "r", probe)) {
                // Null may mean a recently crashed provider, not that this file was removed.
                // Reaching this block, including a null result, proves no terminal file loss.
            } catch (FileNotFoundException | SecurityException lost) {
                unreadable = true;
            } catch (IOException | RuntimeException transientFailure) {
                // A failed close, provider crash, cancellation or other transient error is not proof of removal.
            }
            final boolean verified = unreadable;
            main.post(() -> {
                if (storageProbe != probe) return;
                storageProbe = null;
                if (verified && !probe.isCanceled()) discardUnreadableQueue(player, item);
            });
        }, "TablohVerifySelectedStorage").start();
    }

    @Override public void onCreate() {
        super.onCreate();
        DefaultRenderersFactory renderers = new DefaultRenderersFactory(this) {
            @Override protected AudioSink buildAudioSink(Context context, boolean floatOutput, boolean playbackParams) {
                return new DefaultAudioSink.Builder(context)
                    .setEnableFloatOutput(floatOutput)
                    .setEnableAudioTrackPlaybackParams(playbackParams)
                    .setAudioTrackProvider((config, attributes, audioSessionId, trackContext) -> {
                        AudioTrack track = DefaultAudioSink.AudioTrackProvider.DEFAULT
                            .getAudioTrack(config, attributes, audioSessionId, trackContext);
                        main.post(() -> { if (current == TablohLocalPlaybackService.this) observeTrack(track); });
                        return track;
                    }).build();
            }
        };
        ExoPlayer player = new ExoPlayer.Builder(this, renderers).setHandleAudioBecomingNoisy(true).build();
        player.setAudioAttributes(new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true);
        Intent launch = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(this, 0, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean ar = getResources().getConfiguration().getLocales().get(0).getLanguage().equals("ar");
        CommandButton stop = new CommandButton.Builder(CommandButton.ICON_STOP)
            .setDisplayName(ar ? "إيقاف" : "Stop").setSessionCommand(STOP).build();
        session = new MediaSession.Builder(this, player)
            .setSessionActivity(open)
            .setMediaButtonPreferences(ImmutableList.of(stop))
            .setCallback(new MediaSession.Callback() {
                @Override public MediaSession.ConnectionResult onConnect(
                        MediaSession mediaSession, MediaSession.ControllerInfo controller) {
                    return new MediaSession.ConnectionResult.AcceptedResultBuilder(mediaSession)
                        .setAvailableSessionCommands(MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS
                            .buildUpon().add(STOP).build()).build();
                }

                @Override public ListenableFuture<SessionResult> onCustomCommand(MediaSession mediaSession,
                        MediaSession.ControllerInfo caller, SessionCommand command, Bundle args) {
                    if (!STOP.customAction.equals(command.customAction)) {
                        return Futures.immediateFuture(new SessionResult(SessionError.ERROR_NOT_SUPPORTED));
                    }
                    Player local = mediaSession.getPlayer();
                    RememberedQueue.forget(TablohLocalPlaybackService.this);
                    local.pause();
                    local.stop();
                    local.clearMediaItems();
                    clearReselection();
                    stopForeground(STOP_FOREGROUND_REMOVE);
                    stopSelf();
                    return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_SUCCESS));
                }
            }).build();
        current = this;
        applyVolume();
        running = true;
        player.addListener(new Player.Listener() {
            @Override public void onEvents(Player p, Player.Events events) {
                if (events.contains(Player.EVENT_IS_PLAYING_CHANGED)) sampleRouteAfterTransition();
                if (events.contains(Player.EVENT_PLAY_WHEN_READY_CHANGED) || events.contains(Player.EVENT_POSITION_DISCONTINUITY)
                        || events.contains(Player.EVENT_REPEAT_MODE_CHANGED) || events.contains(Player.EVENT_SHUFFLE_MODE_ENABLED_CHANGED))
                    RememberedQueue.checkpoint(TablohLocalPlaybackService.this, p);
            }
            @Override public void onPlayerError(PlaybackException error) {
                MediaItem failed = player.getCurrentMediaItem();
                if (failed != null && currentSource(player) != null && isSourceReadFailure(error)) {
                    main.post(() -> discardUnreadableQueue(player, failed));
                }
            }
        });
        watchMountedStorage(player);
        main.postDelayed(checkpoint, 5000L);
    }


    /** One opt-in SAF queue in app-private no-backup storage. Never exported to the WebView. */
    static final class RememberedQueue {
        private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
        private static AtomicFile file(Context c) {
            return new AtomicFile(new File(c.getNoBackupFilesDir(), "tabloh-local-queue-v1.json"));
        }
        static synchronized JSONObject read(Context c) {
            JSONObject data = readLedger(c);
            return data != null && !data.optBoolean("cleanupPending") ? data : null;
        }
        static synchronized boolean cleanupPending(Context c) {
            JSONObject data = readLedger(c);
            return data != null && data.optBoolean("cleanupPending");
        }
        private static JSONObject readLedger(Context c) {
            try {
                byte[] bytes = file(c).readFully();
                if (bytes.length > 262144) return null;
                JSONObject data = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
                return data.optInt("version") == 1 ? data : null;
            } catch (Exception invalid) { return null; }
        }
        private static boolean write(Context c, JSONObject data) {
            AtomicFile target = file(c);
            FileOutputStream stream = null;
            try {
                byte[] bytes = data.toString().getBytes(StandardCharsets.UTF_8);
                if (bytes.length > 262144) return false;
                stream = target.startWrite();
                stream.write(bytes);
                target.finishWrite(stream);
                return true;
            } catch (Exception failure) {
                if (stream != null) target.failWrite(stream);
                return false;
            }
        }
        private static Set<Uri> uris(JSONObject data, String key) {
            Set<Uri> set = new LinkedHashSet<>();
            JSONArray values = data == null ? null : data.optJSONArray(key);
            if (values != null) for (int i=0; i<Math.min(30, values.length()); i++) {
                Uri uri = Uri.parse(values.optString(i));
                if ("content".equals(uri.getScheme())) set.add(uri);
            }
            return set;
        }
        private static JSONArray array(Set<Uri> values) {
            JSONArray out = new JSONArray();
            for (Uri uri : values) out.put(uri.toString());
            return out;
        }
        private static Set<Uri> granted(Context c) {
            Set<Uri> out = new LinkedHashSet<>();
            for (UriPermission grant : c.getContentResolver().getPersistedUriPermissions())
                if (grant.isReadPermission()) out.add(grant.getUri());
            return out;
        }
        private static void release(Context c, Set<Uri> owned, Set<Uri> keep) {
            for (Uri uri : owned) if (!keep.contains(uri)) {
                try { c.getContentResolver().releasePersistableUriPermission(uri, READ); }
                catch (RuntimeException ignored) { }
            }
        }
        static synchronized boolean remember(Context c, List<MediaItem> items, Uri tree, int flags) {
            if ((flags & READ) == 0 || (flags & Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION) == 0
                    || items.isEmpty() || items.size() > 30) return false;
            if (cleanupPending(c) && !forget(c)) return false;
            JSONObject old = read(c);
            Set<Uri> oldOwned = uris(old, "owned"), acquired = new LinkedHashSet<>(), wanted = new LinkedHashSet<>();
            try {
                JSONArray tracks = new JSONArray();
                for (MediaItem item : items) {
                    if (item.localConfiguration == null) throw new IllegalArgumentException();
                    Uri uri = item.localConfiguration.uri;
                    if (!"content".equals(uri.getScheme())) throw new IllegalArgumentException();
                    wanted.add(tree == null ? uri : tree);
                    tracks.put(new JSONObject().put("uri", uri.toString()).put("id", item.mediaId)
                        .put("title", item.mediaMetadata.title == null ? "" : item.mediaMetadata.title.toString())
                        .put("type", item.localConfiguration.mimeType));
                }
                Set<Uri> existing = granted(c);
                for (Uri uri : wanted) if (!existing.contains(uri)) {
                    c.getContentResolver().takePersistableUriPermission(uri, READ);
                    acquired.add(uri);
                }
                if (!granted(c).containsAll(wanted)) throw new SecurityException();
                Set<Uri> owned = new LinkedHashSet<>(oldOwned);
                owned.retainAll(wanted); owned.addAll(acquired);
                JSONObject record = new JSONObject().put("version", 1).put("tracks", tracks)
                    .put("grants", array(wanted)).put("owned", array(owned))
                    .put("index", 0).put("positionMs", 0).put("repeat", false).put("shuffle", false);
                if (!write(c, record)) throw new IOException();
                release(c, oldOwned, wanted);
                return true;
            } catch (Exception denied) {
                release(c, acquired, oldOwned);
                return false;
            }
        }
        static synchronized boolean forget(Context c) {
            AtomicFile target = file(c);
            JSONObject old;
            try {
                byte[] bytes = target.readFully();
                if (bytes.length > 262144) return false;
                old = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
                if (old.optInt("version") != 1 || old.optJSONArray("owned") == null) return false;
            } catch (FileNotFoundException absent) {
                return !target.getBaseFile().exists();
            } catch (Exception unreadable) {
                return false;
            }
            Set<Uri> owned = uris(old, "owned");
            if (owned.size() != old.optJSONArray("owned").length()) return false;
            try {
                if (!old.optBoolean("cleanupPending") && !write(c, old.put("cleanupPending", true))) return false;
                release(c, owned, new LinkedHashSet<>());
                // Keep the durable ownership ledger until Android confirms all its read grants are gone.
                Set<Uri> remaining = granted(c);
                for (Uri uri : owned) if (remaining.contains(uri)) return false;
                target.delete();
                return !target.getBaseFile().exists();
            } catch (Exception unverified) {
                return false;
            }
        }
        static synchronized void checkpoint(Context c, Player player) {
            JSONObject record = read(c);
            if (record == null || player.getMediaItemCount() == 0) return;
            JSONArray tracks = record.optJSONArray("tracks");
            if (tracks == null || tracks.length() != player.getMediaItemCount()) return;
            try {
                for (int i=0; i<tracks.length(); i++)
                    if (!tracks.getJSONObject(i).getString("id").equals(player.getMediaItemAt(i).mediaId)) return;
                int index = player.getCurrentMediaItemIndex();
                long position = Math.max(0L, Math.min(86400000L, player.getCurrentPosition()));
                boolean repeat = player.getRepeatMode() != Player.REPEAT_MODE_OFF, shuffle = player.getShuffleModeEnabled();
                if (record.optInt("index") == index && record.optLong("positionMs") == position
                        && record.optBoolean("repeat") == repeat && record.optBoolean("shuffle") == shuffle) return;
                record.put("index", index).put("positionMs", position).put("repeat", repeat).put("shuffle", shuffle);
                write(c, record);
            } catch (Exception invalid) { }
        }
        static List<MediaItem> validate(Context c, JSONObject record) throws Exception {
            Set<Uri> grants = uris(record, "grants");
            if (grants.isEmpty() || !granted(c).containsAll(grants)) throw new SecurityException();
            JSONArray tracks = record.getJSONArray("tracks");
            if (tracks.length() < 1 || tracks.length() > 30) throw new IOException();
            List<MediaItem> items = new ArrayList<>();
            for (int i=0; i<tracks.length(); i++) {
                JSONObject entry = tracks.getJSONObject(i);
                Uri uri = Uri.parse(entry.getString("uri"));
                String id = entry.getString("id"), type = entry.optString("type");
                if (!"content".equals(uri.getScheme()) || !id.matches("[a-zA-Z0-9-]{1,48}") || !type.startsWith("audio/"))
                    throw new IOException();
                // Only documents previously selected; no directory rescans or remote URL imports.
                try (ParcelFileDescriptor fd = c.getContentResolver().openFileDescriptor(uri, "r")) {
                    if (fd == null) throw new IOException();
                }
                items.add(new MediaItem.Builder().setUri(uri).setMimeType(type).setMediaId(id)
                    .setMediaMetadata(new MediaMetadata.Builder().setTitle(entry.optString("title")).build()).build());
            }
            return items;
        }
    }

    @Override public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return session;
    }

    @Override public void onDestroy() {
        running = false;
        if (current == this) current = null;
        observeTrack(null);
        main.removeCallbacks(resampleRoute);
        main.removeCallbacks(restoreVolume);
        main.removeCallbacks(checkpoint);
        if (session != null) RememberedQueue.checkpoint(this, session.getPlayer());
        if (stopWatchingStorage != null) {
            try { stopWatchingStorage.run(); } catch (RuntimeException ignored) { }
            stopWatchingStorage = null;
        }
        if (storageProbe != null) {
            storageProbe.cancel();
            storageProbe = null;
        }
        if (session != null) {
            session.getPlayer().release();
            session.release();
            session = null;
        }
        super.onDestroy();
    }
}
