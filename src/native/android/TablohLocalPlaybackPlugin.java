package com.altabloh.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.os.Bundle;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import androidx.annotation.OptIn;
import androidx.core.content.ContextCompat;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionResult;
import androidx.media3.session.SessionToken;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;

/** Receives only audio URIs explicitly picked by the user. No scanning or URI export to JS. */
@CapacitorPlugin(name = "TablohLocalPlayback")
@OptIn(markerClass = UnstableApi.class)
public final class TablohLocalPlaybackPlugin extends Plugin {
    private static final int MAX_TRACKS = 30;
    private ListenableFuture<MediaController> future;
    private MediaController controller;
    private PluginCall picker;
    private volatile boolean destroyed;
    private String playbackError;
    private boolean observeAudioOutputs;
    private boolean paused;
    private AudioManager observedAudioManager;
    private final AudioDeviceCallback audioOutputs = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] added) { emitOutputs(); }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) { emitOutputs(); }
    };

    private final Player.Listener observer = new Player.Listener() {
        @Override public void onEvents(Player p, Player.Events events) { emit(); }
        @Override public void onPlayerError(PlaybackException error) {
            playbackError = "PLAYBACK_UNAVAILABLE";
            emit();
        }
    };

    @PluginMethod public void chooseAudio(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (destroyed || picker != null) { call.reject("PICKER_BUSY"); return; }
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("audio/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            picker = call;
            try { startActivityForResult(call, intent, "onAudioChosen"); }
            catch (RuntimeException error) { picker = null; call.reject("PICKER_UNAVAILABLE"); }
        });
    }

    @ActivityCallback private void onAudioChosen(PluginCall call, ActivityResult result) {
        if (call == null || destroyed) { picker = null; return; }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            picker = null;
            JSObject value = state(controller);
            value.put("cancelled", true);
            call.resolve(value);
            return;
        }
        Intent data = result.getData();
        LinkedHashSet<Uri> picked = new LinkedHashSet<>();
        ClipData clip = data.getClipData();
        if (clip != null) {
            for (int i = 0; i < Math.min(MAX_TRACKS, clip.getItemCount()); i++) {
                picked.add(clip.getItemAt(i).getUri());
            }
        } else if (data.getData() != null) picked.add(data.getData());
        // Provider metadata may involve disk I/O. Never open or enumerate an unselected file.
        new Thread(() -> {
            List<MediaItem> items = new ArrayList<>();
            String queueId = UUID.randomUUID().toString();
            for (Uri uri : picked) {
                if (uri == null || !"content".equals(uri.getScheme())) continue;
                try {
                    String type = getContext().getContentResolver().getType(uri);
                    if (type == null || !type.startsWith("audio/")) continue;
                    items.add(new MediaItem.Builder().setUri(uri).setMimeType(type)
                        .setMediaId(queueId + "-" + items.size())
                        .setMediaMetadata(new MediaMetadata.Builder().setTitle(title(uri, items.size() + 1)).build())
                        .build());
                } catch (RuntimeException unavailable) { /* One bad provider cannot authorize another URI. */ }
            }
            if (destroyed || getActivity() == null) { call.reject("PLAYER_CLOSED"); return; }
            getActivity().runOnUiThread(() -> {
                picker = null;
                if (items.isEmpty()) { call.reject("NO_SUPPORTED_AUDIO"); return; }
                useController(call, true, media -> {
                    playbackError = null;
                    media.pause();
                    media.setMediaItems(items, true);
                    media.prepare();
                    call.resolve(state(media)); // Initial load is paused; a separate explicit Play starts audio.
                    emit();
                });
            });
        }, "TablohAudioPickerMetadata").start();
    }

    @PluginMethod public void snapshot(PluginCall call) {
        getActivity().runOnUiThread(() -> useController(call, false, media -> call.resolve(state(media))));
    }

    @PluginMethod public void control(PluginCall call) {
        getActivity().runOnUiThread(() -> useController(call, false, media -> {
            if (media == null || media.getMediaItemCount() == 0) { call.reject("NO_LOCAL_AUDIO"); return; }
            String action = call.getString("action", "");
            switch (action) {
                case "play":
                    playbackError = null;
                    Double initialVolume = call.getDouble("volume");
                    if (initialVolume != null && Double.isFinite(initialVolume) && initialVolume >= 0 && initialVolume <= 1)
                        TablohLocalPlaybackService.setMusicLevel(initialVolume.floatValue());
                    if (media.getPlaybackState() == Player.STATE_ENDED) media.seekToDefaultPosition();
                    if (media.getPlaybackState() == Player.STATE_IDLE) media.prepare();
                    media.play(); break;
                case "pause": media.pause(); break;
                case "next":
                    if (!media.hasNextMediaItem()) { call.reject("NO_NEXT_TRACK"); return; }
                    media.seekToNextMediaItem(); break;
                case "previous":
                    if (!media.hasPreviousMediaItem()) { call.reject("NO_PREVIOUS_TRACK"); return; }
                    media.seekToPreviousMediaItem(); break;
                case "seek": {
                    Long target = call.getLong("positionMs");
                    if (target == null || target < 0 || media.getDuration() <= 0
                            || !media.isCurrentMediaItemSeekable()) { call.reject("SEEK_UNAVAILABLE"); return; }
                    media.seekTo(Math.min(target, media.getDuration())); break;
                }
                case "volume": {
                    Double value = call.getDouble("value");
                    if (value == null || !Double.isFinite(value) || value < 0 || value > 1) {
                        call.reject("BAD_VOLUME"); return;
                    }
                    TablohLocalPlaybackService.setMusicLevel(value.floatValue()); break;
                }
                case "repeat":
                    media.setRepeatMode(media.getRepeatMode() == Player.REPEAT_MODE_OFF
                        ? Player.REPEAT_MODE_ALL : Player.REPEAT_MODE_OFF); break;
                case "shuffle": media.setShuffleModeEnabled(!media.getShuffleModeEnabled()); break;
                case "stop":
                    ListenableFuture<SessionResult> stopped = media.sendCustomCommand(TablohLocalPlaybackService.STOP, Bundle.EMPTY);
                    stopped.addListener(() -> {
                        try {
                            if (stopped.get().resultCode != SessionResult.RESULT_SUCCESS) { call.reject("STOP_UNAVAILABLE"); return; }
                            playbackError = null;
                            call.resolve(state(media));
                            emit();
                        } catch (Exception error) { call.reject("STOP_UNAVAILABLE"); }
                    }, ContextCompat.getMainExecutor(getContext()));
                    return;
                default: call.reject("UNSUPPORTED_ACTION"); return;
            }
            call.resolve(state(media));
            emit();
        }));
    }

    @PluginMethod public void interruptionGain(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Double factor = call.getDouble("factor");
            Long maxMs = call.getLong("maxMs");
            if (destroyed || paused || factor == null || !Double.isFinite(factor) || factor < 0 || factor > 1
                    || maxMs == null || maxMs < 0 || maxMs > 360000 || (factor < 1 && maxMs == 0)) {
                call.reject("BAD_INTERRUPTION_GAIN"); return;
            }
            TablohLocalPlaybackService.setInterruptionGain(factor.floatValue(), maxMs);
            call.resolve();
        });
    }

    @PluginMethod public void outputs(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (destroyed) { call.reject("PLAYER_CLOSED"); return; }
            observeAudioOutputs = true;
            startObservingOutputs();
            call.resolve(availableOutputs());
        });
    }

    private AudioManager audioManager() {
        return (AudioManager) getContext().getSystemService(android.content.Context.AUDIO_SERVICE);
    }

    private JSObject availableOutputs() {
        JSObject out = new JSObject();
        JSArray devices = new JSArray();
        AudioManager manager = audioManager();
        if (manager != null) {
            LinkedHashSet<String> types = new LinkedHashSet<>();
            try {
                for (AudioDeviceInfo device : manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    types.add(outputType(device.getType()));
                }
                for (String type : types) devices.put(type);
                out.put("available", true);
            } catch (RuntimeException unavailable) { out.put("available", false); }
        } else out.put("available", false);
        out.put("devices", devices); // Not the active route, and no names or addresses are exposed.
        return out;
    }

    static String outputType(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "speaker";
            case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: return "earpiece";
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
            case AudioDeviceInfo.TYPE_LINE_ANALOG: return "wired";
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_BLE_HEADSET:
            case AudioDeviceInfo.TYPE_BLE_SPEAKER:
            case AudioDeviceInfo.TYPE_HEARING_AID: return "bluetooth";
            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_ACCESSORY: return "usb";
            case AudioDeviceInfo.TYPE_HDMI:
            case AudioDeviceInfo.TYPE_HDMI_ARC: return "hdmi";
            default: return "other";
        }
    }

    private void emitOutputs() {
        if (!destroyed && observedAudioManager != null) notifyListeners("outputsChanged", availableOutputs());
    }

    private void startObservingOutputs() {
        if (destroyed || !observeAudioOutputs || observedAudioManager != null) return;
        AudioManager manager = audioManager();
        if (manager == null) return;
        try {
            manager.registerAudioDeviceCallback(audioOutputs, new Handler(Looper.getMainLooper()));
            observedAudioManager = manager;
        } catch (RuntimeException unavailable) { /* Snapshot still reports what Android exposes. */ }
    }

    private void stopObservingOutputs() {
        AudioManager manager = observedAudioManager;
        observedAudioManager = null;
        if (manager != null) {
            try { manager.unregisterAudioDeviceCallback(audioOutputs); } catch (RuntimeException ignored) { }
        }
    }

    @Override protected void handleOnResume() {
        super.handleOnResume();
        paused = false;
        startObservingOutputs();
        emitOutputs();
    }

    @Override protected void handleOnPause() {
        paused = true;
        TablohLocalPlaybackService.setInterruptionGain(1f, 0L);
        stopObservingOutputs();
        super.handleOnPause();
    }

    private interface Consumer { void accept(MediaController media); }
    private void useController(PluginCall call, boolean start, Consumer consumer) {
        if (destroyed) { call.reject("PLAYER_CLOSED"); return; }
        if (controller != null && controller.isConnected()) {
            if (start || TablohLocalPlaybackService.isRunning()) consumer.accept(controller);
            else consumer.accept(null);
            return;
        }
        if (controller != null) {
            controller.removeListener(observer);
            controller = null;
            if (future != null) MediaController.releaseFuture(future);
            future = null;
        }
        if (!start && !TablohLocalPlaybackService.isRunning()) { consumer.accept(null); return; }
        if (future == null) {
            future = new MediaController.Builder(getContext(),
                new SessionToken(getContext(), new ComponentName(getContext(), TablohLocalPlaybackService.class))).buildAsync();
        }
        final ListenableFuture<MediaController> connection = future;
        connection.addListener(() -> {
            if (destroyed || future != connection) { call.reject("PLAYER_CLOSED"); return; }
            try {
                MediaController media = connection.get();
                if (controller == null) { controller = media; controller.addListener(observer); }
                consumer.accept(media);
            } catch (Exception error) {
                future = null;
                controller = null;
                call.reject("LOCAL_PLAYER_UNAVAILABLE");
            }
        }, ContextCompat.getMainExecutor(getContext()));
    }

    private JSObject state(MediaController media) {
        JSObject value = new JSObject();
        JSArray queue = new JSArray();
        boolean loaded = media != null && media.getMediaItemCount() > 0;
        value.put("loaded", loaded);
        value.put("playing", loaded && media.isPlaying());
        value.put("playWhenReady", loaded && media.getPlayWhenReady() && media.getPlaybackState() != Player.STATE_ENDED);
        value.put("positionMs", loaded ? Math.max(0, media.getCurrentPosition()) : 0);
        value.put("durationMs", loaded && media.getDuration() != C.TIME_UNSET ? Math.max(0, media.getDuration()) : 0);
        value.put("canNext", loaded && media.hasNextMediaItem());
        value.put("canPrevious", loaded && media.hasPreviousMediaItem());
        value.put("canSeek", loaded && media.isCurrentMediaItemSeekable());
        value.put("repeat", loaded && media.getRepeatMode() != Player.REPEAT_MODE_OFF);
        value.put("shuffle", loaded && media.getShuffleModeEnabled());
        value.put("error", playbackError == null ? "" : playbackError);
        if (loaded) {
            for (int i = 0; i < media.getMediaItemCount(); i++) {
                MediaItem item = media.getMediaItemAt(i);
                JSObject track = new JSObject();
                track.put("id", item.mediaId);
                track.put("title", item.mediaMetadata.title == null ? "" : item.mediaMetadata.title.toString());
                track.put("current", i == media.getCurrentMediaItemIndex());
                queue.put(track);
            }
            MediaItem current = media.getCurrentMediaItem();
            value.put("id", current == null ? "" : current.mediaId);
            value.put("title", current == null || current.mediaMetadata.title == null ? "" : current.mediaMetadata.title.toString());
        }
        value.put("queue", queue);
        return value;
    }

    private String title(Uri uri, int index) {
        try (Cursor c = getContext().getContentResolver().query(uri,
                new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && !c.isNull(0)) {
                String label = c.getString(0).replaceAll("[\\p{Cntrl}\\p{Cf}]", "").trim();
                if (!label.isEmpty()) return label.substring(0, Math.min(label.length(), 120));
            }
        } catch (RuntimeException ignored) { /* The name is optional. */ }
        return getContext().getResources().getConfiguration().getLocales().get(0).getLanguage().equals("ar")
            ? "ملف صوتي " + index : "Audio file " + index;
    }

    private void emit() { if (!destroyed) notifyListeners("stateChanged", state(controller)); }

    @Override protected void handleOnDestroy() {
        destroyed = true;
        stopObservingOutputs();
        picker = null;
        if (controller != null) controller.removeListener(observer);
        if (future != null) MediaController.releaseFuture(future);
        super.handleOnDestroy();
    }
}
