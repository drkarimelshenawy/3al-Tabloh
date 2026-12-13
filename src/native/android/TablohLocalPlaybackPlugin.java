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
import android.os.Build;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import org.json.JSONObject;
import android.os.Looper;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.provider.DocumentsContract;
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

/** Opens user-selected audio documents and indexes only the directly selected SAF directory. */
@CapacitorPlugin(name = "TablohLocalPlayback")
@OptIn(markerClass = UnstableApi.class)
public final class TablohLocalPlaybackPlugin extends Plugin {
    private static final int MAX_TRACKS = 30;
    private static final int MAX_FOLDER_ROWS = 250;
    private CancellationSignal folderScan;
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
            if (Boolean.TRUE.equals(call.getBoolean("remember", false)))
                intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            picker = call;
            try { startActivityForResult(call, intent, "onAudioChosen"); }
            catch (RuntimeException error) { picker = null; call.reject("PICKER_UNAVAILABLE"); }
        });
    }

    @PluginMethod public void chooseAudioFolder(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (destroyed || picker != null) { call.reject("PICKER_BUSY"); return; }
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (Boolean.TRUE.equals(call.getBoolean("remember", false)))
                intent.addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            picker = call;
            try { startActivityForResult(call, intent, "onAudioFolderChosen"); }
            catch (RuntimeException error) { picker = null; call.reject("PICKER_UNAVAILABLE"); }
        });
    }

    @ActivityCallback private void onAudioFolderChosen(PluginCall call, ActivityResult result) {
        if (call == null || destroyed) { picker = null; return; }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            picker = null;
            JSObject value = state(controller);
            value.put("cancelled", true);
            call.resolve(value);
            return;
        }
        Uri tree = result.getData().getData();
        if (tree == null || !"content".equals(tree.getScheme()) || !DocumentsContract.isTreeUri(tree)) {
            picker = null; call.reject("FOLDER_UNAVAILABLE"); return;
        }
        final int grantFlags = result.getData().getFlags();
        CancellationSignal signal = new CancellationSignal();
        folderScan = signal;
        new Thread(() -> {
            List<MediaItem> items = new ArrayList<>();
            boolean limited = false;
            boolean failed = false;
            String queueId = UUID.randomUUID().toString();
            try {
                // Only direct children of the selected directory; no recursive scanning.
                String rootId = DocumentsContract.getTreeDocumentId(tree);
                Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, rootId);
                String[] projection = { DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_FLAGS };
                try (Cursor cursor = getContext().getContentResolver().query(children, projection,
                        null, null, null, signal)) {
                    if (cursor == null) {
                        failed = true;
                    } else {
                        int idColumn = cursor.getColumnIndexOrThrow(projection[0]);
                        int typeColumn = cursor.getColumnIndexOrThrow(projection[1]);
                        int titleColumn = cursor.getColumnIndexOrThrow(projection[2]);
                        int flagsColumn = cursor.getColumnIndexOrThrow(projection[3]);
                        int rows = 0;
                        while (!signal.isCanceled() && cursor.moveToNext()) {
                            if (rows++ >= MAX_FOLDER_ROWS || items.size() >= MAX_TRACKS) { limited = true; break; }
                            String id = cursor.getString(idColumn), type = cursor.getString(typeColumn);
                            if (id == null || type == null || !type.startsWith("audio/")
                                    || (cursor.getInt(flagsColumn) & DocumentsContract.Document.FLAG_VIRTUAL_DOCUMENT) != 0)
                                continue;
                            Uri item = DocumentsContract.buildDocumentUriUsingTree(tree, id);
                            String title = cleanTitle(cursor.getString(titleColumn), items.size() + 1);
                            items.add(new MediaItem.Builder().setUri(item).setMimeType(type)
                                .setMediaId(queueId + "-" + items.size())
                                .setMediaMetadata(new MediaMetadata.Builder().setTitle(title).build()).build());
                        }
                    }
                }
            } catch (RuntimeException unavailable) { failed = true; }
            if (destroyed || getActivity() == null) { call.reject("PLAYER_CLOSED"); return; }
            boolean unavailable = failed, scanLimited = limited;
            getActivity().runOnUiThread(() -> {
                folderScan = null;
                if (unavailable) {
                    picker = null; call.reject("FOLDER_UNAVAILABLE"); return;
                }
                applyPicked(call, items, scanLimited, tree, grantFlags);
            });
        }, "TablohAudioFolderMetadata").start();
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
            getActivity().runOnUiThread(() -> applyPicked(call, items, false, null, data.getFlags()));
        }, "TablohAudioPickerMetadata").start();
    }

    private void applyPicked(PluginCall call, List<MediaItem> items, boolean limited, Uri tree, int grantFlags) {
        picker = null;
        if (items.isEmpty()) { call.reject("NO_SUPPORTED_AUDIO"); return; }
        useController(call, true, media -> {
            playbackError = null;
            TablohLocalPlaybackService.clearReselection();
            media.pause();
            boolean requested = Boolean.TRUE.equals(call.getBoolean("remember", false));
            boolean remembered = requested && TablohLocalPlaybackService.RememberedQueue.remember(getContext(), items, tree, grantFlags);
            if (!remembered) TablohLocalPlaybackService.RememberedQueue.forget(getContext());
            media.setMediaItems(items, true);
            media.prepare();
            JSObject value = state(media);
            if (limited) value.put("folderLimited", true);
            value.put("rememberDenied", requested && !remembered);
            call.resolve(value); // Initial load is paused; separate explicit Play is required.
            emit();
        });
    }

    @PluginMethod public void restoreRemembered(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (destroyed || paused || picker != null) { call.reject("RESTORE_UNAVAILABLE"); return; }
            if (controller != null && controller.getMediaItemCount() > 0) { call.reject("QUEUE_ALREADY_LOADED"); return; }
            JSONObject record = TablohLocalPlaybackService.RememberedQueue.read(getContext());
            if (record == null) { call.reject("NO_REMEMBERED_QUEUE"); return; }
            picker = call;
            new Thread(() -> {
                List<MediaItem> items;
                try { items = TablohLocalPlaybackService.RememberedQueue.validate(getContext(), record); }
                catch (Exception unavailable) {
                    if (getActivity() != null) getActivity().runOnUiThread(() -> {
                        picker = null; call.reject("SOURCE_RESELECT_REQUIRED");
                    });
                    return;
                }
                if (getActivity() == null || destroyed) { call.reject("PLAYER_CLOSED"); return; }
                getActivity().runOnUiThread(() -> {
                    JSONObject latest = TablohLocalPlaybackService.RememberedQueue.read(getContext());
                    if (destroyed || paused || picker != call || latest == null || !latest.toString().equals(record.toString())) {
                        picker = null; call.reject("RESTORE_UNAVAILABLE"); return;
                    }
                    picker = null;
                    useController(call, true, media -> {
                        if (destroyed || paused || media.getMediaItemCount() > 0) { call.reject("QUEUE_ALREADY_LOADED"); return; }
                        playbackError = null;
                        TablohLocalPlaybackService.clearReselection();
                        media.pause();
                        int index = Math.max(0, Math.min(items.size()-1, record.optInt("index")));
                        long position = Math.max(0L, Math.min(86400000L, record.optLong("positionMs")));
                        media.setMediaItems(items, index, position);
                        media.setRepeatMode(record.optBoolean("repeat") ? Player.REPEAT_MODE_ALL : Player.REPEAT_MODE_OFF);
                        media.setShuffleModeEnabled(record.optBoolean("shuffle"));
                        media.prepare();
                        call.resolve(state(media));
                        emit();
                    });
                });
            }, "TablohRestoreSelectedAudio").start();
        });
    }

    @PluginMethod public void forgetRemembered(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            TablohLocalPlaybackService.RememberedQueue.forget(getContext());
            call.resolve(state(controller));
            emit();
        });
    }

    /** Only embedded artwork already reported by Media3 for the current local item. */
    @PluginMethod public void artwork(PluginCall call) {
        getActivity().runOnUiThread(() -> useController(call, false, media -> {
            String id = call.getString("id", "");
            JSObject empty = new JSObject();
            empty.put("id", id);
            MediaItem active = media == null ? null : media.getCurrentMediaItem();
            if (paused || active == null || !active.mediaId.equals(id)) { call.resolve(empty); return; }
            byte[] data = media.getMediaMetadata().artworkData;
            if (data == null || data.length == 0 || data.length > 4 * 1024 * 1024) {
                call.resolve(empty); return;
            }
            new Thread(() -> {
                String encoded = null;
                android.graphics.Bitmap bitmap = null, scaled = null;
                try {
                    android.graphics.BitmapFactory.Options opts = new android.graphics.BitmapFactory.Options();
                    opts.inJustDecodeBounds = true;
                    android.graphics.BitmapFactory.decodeByteArray(data, 0, data.length, opts);
                    if (opts.outWidth > 0 && opts.outHeight > 0 && opts.outWidth <= 16384 && opts.outHeight <= 16384) {
                        int max = Math.max(opts.outWidth, opts.outHeight);
                        opts.inSampleSize = 1;
                        while (max / opts.inSampleSize > 512) opts.inSampleSize *= 2;
                        opts.inJustDecodeBounds = false;
                        bitmap = android.graphics.BitmapFactory.decodeByteArray(data, 0, data.length, opts);
                        if (bitmap != null) {
                            float ratio = Math.min(1f, 192f / Math.max(bitmap.getWidth(), bitmap.getHeight()));
                            scaled = android.graphics.Bitmap.createScaledBitmap(bitmap,
                                Math.max(1, Math.round(bitmap.getWidth() * ratio)),
                                Math.max(1, Math.round(bitmap.getHeight() * ratio)), true);
                            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
                            if (scaled.compress(android.graphics.Bitmap.CompressFormat.JPEG, 72, bytes)
                                    && bytes.size() <= 65000)
                                encoded = "data:image/jpeg;base64," + android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
                        }
                    }
                } catch (RuntimeException invalid) { /* Optional artwork falls back to the existing icon. */ }
                finally {
                    if (scaled != null && scaled != bitmap) scaled.recycle();
                    if (bitmap != null) bitmap.recycle();
                }
                final String result = encoded;
                new Handler(Looper.getMainLooper()).post(() -> {
                    MediaItem now = destroyed || paused || media != controller || !media.isConnected()
                        ? null : media.getCurrentMediaItem();
                    if (now != null && now.mediaId.equals(id) && result != null) empty.put("dataUrl", result);
                    call.resolve(empty);
                });
            }, "TablohLocalArtwork").start();
        }));
    }

    @PluginMethod public void artwork(PluginCall call) {
        getActivity().runOnUiThread(() -> useController(call, false, media -> {
            String expectedId = call.getString("id", "");
            MediaItem item = media == null ? null : media.getCurrentMediaItem();
            if (destroyed || paused || item == null || !item.mediaId.equals(expectedId)) {
                call.reject("ARTWORK_UNAVAILABLE"); return;
            }
            // Embedded metadata only. Do not open artwork URLs or fetch network images.
            byte[] data = media.getMediaMetadata().artworkData;
            if (data == null || data.length == 0 || data.length > 2 * 1024 * 1024) {
                call.resolve(new JSObject()); return;
            }
            new Thread(() -> {
                Bitmap bitmap = null, scaled = null;
                JSObject result = new JSObject();
                try {
                    BitmapFactory.Options bounds = new BitmapFactory.Options();
                    bounds.inJustDecodeBounds = true;
                    BitmapFactory.decodeByteArray(data, 0, data.length, bounds);
                    if (bounds.outWidth < 1 || bounds.outHeight < 1 || bounds.outWidth > 8192 || bounds.outHeight > 8192)
                        throw new IllegalArgumentException();
                    BitmapFactory.Options options = new BitmapFactory.Options();
                    options.inSampleSize = 1;
                    while (Math.max(bounds.outWidth, bounds.outHeight) / options.inSampleSize > 384)
                        options.inSampleSize *= 2;
                    bitmap = BitmapFactory.decodeByteArray(data, 0, data.length, options);
                    if (bitmap == null) throw new IllegalArgumentException();
                    float scale = Math.min(1f, 192f / Math.max(bitmap.getWidth(), bitmap.getHeight()));
                    scaled = Bitmap.createScaledBitmap(bitmap, Math.max(1, Math.round(bitmap.getWidth()*scale)),
                        Math.max(1, Math.round(bitmap.getHeight()*scale)), true);
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    if (scaled.compress(Bitmap.CompressFormat.JPEG, 75, bytes) && bytes.size() <= 60000)
                        result.put("dataUrl", "data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP));
                } catch (RuntimeException | OutOfMemoryError unavailable) { /* Fall back to the app's icon. */ }
                finally {
                    if (scaled != null && scaled != bitmap) scaled.recycle();
                    if (bitmap != null) bitmap.recycle();
                }
                if (getActivity() == null) { call.reject("ARTWORK_UNAVAILABLE"); return; }
                getActivity().runOnUiThread(() -> {
                    MediaItem active = media.isConnected() ? media.getCurrentMediaItem() : null;
                    if (destroyed || paused || active == null || !expectedId.equals(active.mediaId)) call.reject("ARTWORK_UNAVAILABLE");
                    else call.resolve(result);
                });
            }, "TablohArtworkThumbnail").start();
        }));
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
                    if (TablohLocalPlaybackService.requiresReselection()) { call.reject("SOURCE_RESELECT_REQUIRED"); return; }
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
                case "restorePosition": {
                    String expectedId = call.getString("expectedId", "");
                    Long target = call.getLong("positionMs");
                    MediaItem active = media.getCurrentMediaItem();
                    long duration = media.getDuration();
                    if (paused || target == null || target < 0 || duration <= 0 || playbackError != null
                            || active == null || expectedId.isEmpty() || !expectedId.equals(active.mediaId)
                            || media.getPlayWhenReady() || media.isPlaying() || !media.isCurrentMediaItemSeekable()) {
                        call.reject("RESTORE_POSITION_UNAVAILABLE"); return;
                    }
                    // Restore an explicit bookmark only; never open a document or enable playback here.
                    media.seekTo(Math.min(target, duration - 1)); break;
                }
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
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    try {
                        LinkedHashSet<String> expected = new LinkedHashSet<>();
                        android.media.AudioAttributes attrs = new android.media.AudioAttributes.Builder()
                            .setUsage(android.media.AudioAttributes.USAGE_MEDIA)
                            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_MUSIC).build();
                        for (AudioDeviceInfo device : manager.getAudioDevicesForAttributes(attrs))
                            expected.add(outputType(device.getType()));
                        JSArray routes = new JSArray();
                        for (String type : expected) routes.put(type);
                        out.put("expected", routes);
                    } catch (RuntimeException denied) { /* Expected routing is optional. */ }
                }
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
        byte[] artwork = loaded ? media.getMediaMetadata().artworkData : null;
        value.put("artworkAvailable", artwork != null && artwork.length > 0 && artwork.length <= 2 * 1024 * 1024);
        value.put("remembered", TablohLocalPlaybackService.RememberedQueue.read(getContext()) != null);
        value.put("playing", loaded && media.isPlaying());
        value.put("playWhenReady", loaded && media.getPlayWhenReady() && media.getPlaybackState() != Player.STATE_ENDED);
        value.put("positionMs", loaded ? Math.max(0, media.getCurrentPosition()) : 0);
        value.put("durationMs", loaded && media.getDuration() != C.TIME_UNSET ? Math.max(0, media.getDuration()) : 0);
        value.put("canNext", loaded && media.hasNextMediaItem());
        value.put("canPrevious", loaded && media.hasPreviousMediaItem());
        value.put("canSeek", loaded && media.isCurrentMediaItemSeekable());
        value.put("repeat", loaded && media.getRepeatMode() != Player.REPEAT_MODE_OFF);
        value.put("shuffle", loaded && media.getShuffleModeEnabled());
        value.put("error", TablohLocalPlaybackService.requiresReselection() ? "SOURCE_RESELECT_REQUIRED"
            : (loaded && playbackError != null ? playbackError : ""));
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
                return cleanTitle(c.getString(0), index);
            }
        } catch (RuntimeException ignored) { /* The name is optional. */ }
        return cleanTitle(null, index);
    }

    private String cleanTitle(String displayName, int index) {
        String label = displayName == null ? "" : displayName.replaceAll("[\\p{Cntrl}\\p{Cf}]", "").trim();
        if (!label.isEmpty()) return label.substring(0, Math.min(label.length(), 120));
        return getContext().getResources().getConfiguration().getLocales().get(0).getLanguage().equals("ar")
            ? "ملف صوتي " + index : "Audio file " + index;
    }

    private void emit() { if (!destroyed) notifyListeners("stateChanged", state(controller)); }

    @Override protected void handleOnDestroy() {
        destroyed = true;
        if (folderScan != null) folderScan.cancel();
        stopObservingOutputs();
        picker = null;
        if (controller != null) controller.removeListener(observer);
        if (future != null) MediaController.releaseFuture(future);
        super.handleOnDestroy();
    }
}
