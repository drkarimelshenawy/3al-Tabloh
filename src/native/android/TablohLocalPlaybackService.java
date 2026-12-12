package com.altabloh.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import java.io.FileNotFoundException;
import java.io.IOException;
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
import androidx.media3.session.CommandButton;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.SessionCommand;
import androidx.media3.session.SessionResult;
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
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable restoreVolume = () -> applyDuck(1f, 0L);
    private MediaSession session;
    private Runnable stopWatchingStorage;
    private CancellationSignal storageProbe;
    private float musicLevel = 0.7f;
    private float musicFactor = 1f;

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
        ExoPlayer player = new ExoPlayer.Builder(this).setHandleAudioBecomingNoisy(true).build();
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
                        return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED));
                    }
                    Player local = mediaSession.getPlayer();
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
            @Override public void onPlayerError(PlaybackException error) {
                MediaItem failed = player.getCurrentMediaItem();
                if (failed != null && currentSource(player) != null && isSourceReadFailure(error)) {
                    main.post(() -> discardUnreadableQueue(player, failed));
                }
            }
        });
        watchMountedStorage(player);
    }

    @Override public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return session;
    }

    @Override public void onDestroy() {
        running = false;
        if (current == this) current = null;
        main.removeCallbacks(restoreVolume);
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
