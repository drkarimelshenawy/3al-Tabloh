package com.altabloh.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Player;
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
    private static TablohLocalPlaybackService current;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable restoreVolume = () -> applyDuck(1f, 0L);
    private MediaSession session;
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
                    stopForeground(STOP_FOREGROUND_REMOVE);
                    stopSelf();
                    return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_SUCCESS));
                }
            }).build();
        current = this;
        applyVolume();
        running = true;
    }

    @Override public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return session;
    }

    @Override public void onDestroy() {
        running = false;
        if (current == this) current = null;
        main.removeCallbacks(restoreVolume);
        if (session != null) {
            session.getPlayer().release();
            session.release();
            session = null;
        }
        super.onDestroy();
    }
}
