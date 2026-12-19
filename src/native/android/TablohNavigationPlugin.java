package com.altabloh.app;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.speech.tts.UtteranceProgressListener;
import java.util.Set;
import java.util.Locale;
@CapacitorPlugin(name="TablohNavigation")
public class TablohNavigationPlugin extends Plugin {
    private TablohNavigationMap navigationMap;
    private TextToSpeech voice;
    private final Handler voiceThread = new Handler(Looper.getMainLooper());
    private final AudioAttributes voiceAttributes = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build();
    private boolean ready, voicePaused, voiceDestroyed;
    private String currentUtterance, currentSpeech;
    private long utteranceSequence;
    private Runnable voiceWatchdog;
    private AudioManager voiceAudio;
    private AudioFocusRequest voiceFocusRequest;
    private AudioManager.OnAudioFocusChangeListener voiceFocusListener;

    @Override public void load() {
        voiceThread.post(() -> {
            if (voiceDestroyed) return;
            voice = new TextToSpeech(getContext(), status -> voiceThread.post(() -> {
                if (!voiceDestroyed && voice != null) {
                    ready = status == TextToSpeech.SUCCESS;
                    if (ready) voice.setAudioAttributes(voiceAttributes);
                }
            }));
            voiceAudio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { reportVoiceProgress(id, "started"); }
                @Override public void onDone(String id) { reportVoiceProgress(id, "completed"); }
                @Override public void onError(String id) { reportVoiceProgress(id, "error"); }
                @Override public void onError(String id, int code) { reportVoiceProgress(id, "error"); }
                @Override public void onStop(String id, boolean interrupted) { reportVoiceProgress(id, "stopped"); }
            });
        });
    }

    private void reportVoiceProgress(String id, String state) {
        voiceThread.post(() -> {
            // Callbacks may arrive out of order after QUEUE_FLUSH or stop().
            if (currentUtterance == null || !currentUtterance.equals(id)) return;
            if (!"started".equals(state)) finishVoice(false);
            if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
                android.util.Log.i("TablohNavigationVoice", state);
            }
            if ("error".equals(state)) notifyListeners("navigationVoiceError", new JSObject());
        });
    }

    @SuppressWarnings("deprecation")
    private boolean acquireNavigationFocus() {
        if (voiceFocusListener != null) return true;
        if (voiceAudio == null) return false;
        AudioManager.OnAudioFocusChangeListener listener = new AudioManager.OnAudioFocusChangeListener() {
            @Override public void onAudioFocusChange(int change) {
                // Also post pre-26 callbacks, and ignore an event from abandoned focus.
                voiceThread.post(() -> {
                    if (voiceFocusListener == this && change < 0) finishVoice(true);
                });
            }
        };
        try {
            int result;
            if (Build.VERSION.SDK_INT >= 26) {
                AudioFocusRequest request = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(voiceAttributes)
                    .setAcceptsDelayedFocusGain(false)
                    .setOnAudioFocusChangeListener(listener, voiceThread)
                    .build();
                result = voiceAudio.requestAudioFocus(request);
                if (result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) voiceFocusRequest = request;
            } else {
                result = voiceAudio.requestAudioFocus(listener, AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
            if (result != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) return false;
            voiceFocusListener = listener;
            return true;
        } catch (RuntimeException unavailable) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private void finishVoice(boolean stopPlayback) {
        boolean wasActive = currentUtterance != null;
        currentUtterance = null;
        currentSpeech = null;
        if (wasActive) notifyListeners("navigationVoiceState", new JSObject().put("active", false).put("sequence", utteranceSequence));
        if (voiceWatchdog != null) voiceThread.removeCallbacks(voiceWatchdog);
        voiceWatchdog = null;
        AudioManager.OnAudioFocusChangeListener listener = voiceFocusListener;
        AudioFocusRequest request = voiceFocusRequest;
        voiceFocusListener = null;
        voiceFocusRequest = null;
        try {
            if (stopPlayback && voice != null) voice.stop();
        } catch (RuntimeException disconnected) {
            // Binder can disconnect while stopping the system voice service.
        } finally {
            if (listener != null && voiceAudio != null) {
                try {
                    if (Build.VERSION.SDK_INT >= 26 && request != null) voiceAudio.abandonAudioFocusRequest(request);
                    else voiceAudio.abandonAudioFocus(listener);
                } catch (RuntimeException disconnected) { /* Focus service already disconnected. */ }
            }
        }
    }

    @PluginMethod public void speak(PluginCall call) {
        String text = call.getString("text", "").trim(), lang = call.getString("lang", "ar");
        boolean offline = Boolean.TRUE.equals(call.getBoolean("offline", false));
        Double requestedVolume = call.getDouble("volume");
        double volume = requestedVolume == null ? 1d : requestedVolume;
        if (!Double.isFinite(volume) || volume < 0d || volume > 1d) {
            call.reject("invalid-voice-volume");
            return;
        }
        if (text.isEmpty() || text.length() > 500 || !java.util.Arrays.asList("ar", "ar-EG", "en").contains(lang)) {
            call.reject("invalid-voice-instruction");
            return;
        }
        voiceThread.post(() -> {
            if (volume == 0d) { finishVoice(true); call.resolve(); return; }
            if (voicePaused || voiceDestroyed || !ready || voice == null) { call.reject("voice-not-ready"); return; }
            String speechKey = lang + ":" + offline + ":" + volume + ":" + text;
            if (speechKey.equals(currentSpeech)) { call.resolve(); return; }
            Locale preferred = Locale.forLanguageTag(lang);
            boolean arabic = "ar".equals(preferred.getLanguage());
            Locale requested = arabic ? Locale.forLanguageTag("ar-EG") : preferred;
            try {
                Voice embedded = embeddedVoice(requested);
                // Prefer the installed accent, but don't replace an online Egyptian voice with a
                // different dialect unless offline playback actually requires it.
                boolean useEmbedded = embedded != null
                    && (offline || !arabic || requested.getCountry().equals(embedded.getLocale().getCountry()))
                    && voice.setVoice(embedded) == TextToSpeech.SUCCESS;
                if (!useEmbedded) {
                    if (offline) { call.reject("offline-voice-unavailable"); return; }
                    if (voice.setLanguage(requested) < 0
                        && (!arabic || voice.setLanguage(Locale.forLanguageTag("ar")) < 0)) {
                        call.reject("voice-language-unavailable");
                        return;
                    }
                }
                voice.setSpeechRate(arabic ? 0.93f : 1.0f);
                if (!acquireNavigationFocus()) { call.reject("voice-focus-unavailable"); return; }
                if (voiceWatchdog != null) voiceThread.removeCallbacks(voiceWatchdog);
                String id = "tabloh-turn-" + (++utteranceSequence);
                currentUtterance = id;
                currentSpeech = speechKey;
                voiceWatchdog = () -> {
                    if (!id.equals(currentUtterance)) return;
                    finishVoice(true);
                    notifyListeners("navigationVoiceError", new JSObject());
                };
                // A broken TTS engine cannot leave music ducked indefinitely. Typical
                // short directions finish via callbacks well before this limit.
                long maxVoiceMs = Math.min(20_000L, 5_000L + 110L * text.length());
                voiceThread.postDelayed(voiceWatchdog, maxVoiceMs);
                Bundle voiceOptions = new Bundle();
                voiceOptions.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, (float) volume);
                if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, voiceOptions, id) != TextToSpeech.SUCCESS) {
                    finishVoice(true);
                    call.reject("voice-unavailable");
                    return;
                }
                notifyListeners("navigationVoiceState", new JSObject().put("active", true).put("sequence", utteranceSequence).put("maxMs", maxVoiceMs));
                call.resolve();
            } catch (RuntimeException unavailable) {
                finishVoice(true);
                call.reject("voice-unavailable");
            }
        });
    }

    private Voice embeddedVoice(Locale requested) {
        Set<Voice> voices = voice.getVoices();
        if (voices == null) return null;
        Voice best = null;
        for (Voice candidate : voices) {
            if (candidate.isNetworkConnectionRequired() || !requested.getLanguage().equals(candidate.getLocale().getLanguage())) continue;
            Set<String> features = candidate.getFeatures();
            if (features != null && features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            boolean exact = requested.equals(candidate.getLocale())
                || (!requested.getCountry().isEmpty() && requested.getCountry().equals(candidate.getLocale().getCountry()));
            boolean bestExact = best != null && (requested.equals(best.getLocale())
                || (!requested.getCountry().isEmpty() && requested.getCountry().equals(best.getLocale().getCountry())));
            if (best == null || (exact && !bestExact) || (exact == bestExact && candidate.getQuality() > best.getQuality())) best = candidate;
        }
        return best;
    }
    @PluginMethod public void openNativeMapPreview(PluginCall call) {
        Double lat=call.getDouble("lat"),lon=call.getDouble("lon"),zoom=call.getDouble("zoom");
        if(lat==null||lon==null||zoom==null||!TablohNativeMapActivity.validRequest(lat,lon,zoom)){
            call.reject("invalid-map-preview");return;
        }
        final boolean dark=Boolean.TRUE.equals(call.getBoolean("dark",false));
        getActivity().runOnUiThread(()->{
            if(getActivity().isFinishing()||getActivity().isDestroyed()){call.reject("map-preview-unavailable");return;}
            try{
                android.content.Intent intent=new android.content.Intent(getActivity(),TablohNativeMapActivity.class);
                intent.putExtra("lat",lat.doubleValue()).putExtra("lon",lon.doubleValue())
                    .putExtra("zoom",zoom.doubleValue()).putExtra("dark",dark);
                getActivity().startActivity(intent);
                call.resolve();
            }catch(RuntimeException error){call.reject("map-preview-unavailable");}
        });
    }
    // A native overlay is a sibling of the WebView, so DOM/pagehide cleanup
    // alone cannot guarantee that it leaves with the page.
    private final java.util.concurrent.atomic.AtomicInteger mapPageGeneration =
        new java.util.concurrent.atomic.AtomicInteger();
    private boolean mapPageLoading;
    private boolean mapInForeground;
    private boolean mapPageListenerRegistered;
    private final com.getcapacitor.WebViewListener mapPageListener = new com.getcapacitor.WebViewListener() {
        @Override public void onPageStarted(android.webkit.WebView web) {
            mapPageGeneration.incrementAndGet();
            mapPageLoading = true;
            disposeMap();
        }
        @Override public void onPageLoaded(android.webkit.WebView web) {
            mapPageLoading = false;
            if (canRenderMap(web)) notifyListeners("mapResume", new JSObject());
        }
        @Override public boolean onRenderProcessGone(android.webkit.WebView web,
                android.webkit.RenderProcessGoneDetail detail) {
            onPageStarted(web);
            return false;
        }
    };

    private boolean canRenderMap(android.webkit.WebView web) {
        if (!mapInForeground || mapPageLoading || web == null || web.getUrl() == null) return false;
        android.net.Uri url = android.net.Uri.parse(web.getUrl());
        if (!"https".equals(url.getScheme()) || !"localhost".equals(url.getAuthority())
                || !"/cockpit/index.html".equals(url.getPath())) return false;
        String mode = url.getQueryParameter("mode");
        return "drive".equals(mode) || "autohome".equals(mode);
    }

    @PluginMethod public void updateMap(PluginCall call) {
        String operation = call.getString("operation", "");
        JSObject data = call.getData();
        final int generation = mapPageGeneration.get();
        getActivity().runOnUiThread(() -> {
            if (getActivity().isFinishing() || getActivity().isDestroyed()) {
                call.reject("map-unavailable");
                return;
            }
            try {
                if (generation != mapPageGeneration.get()
                        || (!"hide".equals(operation) && !"dispose".equals(operation)
                            && !canRenderMap(getBridge().getWebView()))) {
                    call.reject("Cockpit map is not active", "map-inactive");
                    return;
                }
                switch (operation) {
                    case "layout":
                        String mode = call.getString("mode", "light");
                        if (!java.util.Arrays.asList("light", "dark", "offline").contains(mode)) {
                            call.reject("invalid-map-style");
                            return;
                        }
                        if (navigationMap == null) {
                            navigationMap = new TablohNavigationMap(getActivity(), getBridge().getWebView(),
                                (name, value) -> notifyListeners(name, value));
                        }
                        navigationMap.layout(data, mode);
                        break;
                    case "compactPoint":
                        call.resolve(navigationMap == null ? new JSObject() : navigationMap.compactPoint(data));
                        return;
                    case "camera":
                        if (navigationMap != null) navigationMap.camera(data);
                        break;
                    case "fit":
                        if (navigationMap != null) navigationMap.fit(data);
                        break;
                    case "draw":
                        if (navigationMap != null) navigationMap.draw(data);
                        break;
                    case "hide":
                        if (navigationMap != null) navigationMap.hide();
                        break;
                    case "dispose":
                        disposeMap();
                        break;
                    default:
                        call.reject("invalid-map-operation");
                        return;
                }
                call.resolve();
            } catch (RuntimeException error) {
                disposeMap();
                call.reject("map-unavailable", error);
            }
        });
    }

    @PluginMethod public void routingProviders(PluginCall call) {
        boolean debug = (getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        String valhallaEndpoint = getConfig().getString("valhallaEndpoint", "");
        String legacyDebugDefault = debug && valhallaEndpoint.isEmpty() ? "https://router.project-osrm.org" : "";
        call.resolve(new JSObject()
            .put("valhallaEndpoint", valhallaEndpoint)
            .put("geoapifyEndpoint", getConfig().getString("geoapifyEndpoint", ""))
            .put("orsEndpoint", getConfig().getString("orsEndpoint", ""))
            .put("osrmBase", getConfig().getString("osrmBase", legacyDebugDefault)));
    }

    private void disposeMap() {
        if (navigationMap != null) {
            navigationMap.destroy();
            navigationMap = null;
        }
    }

    @Override protected void handleOnPause() {
        mapInForeground = false;
        mapPageGeneration.incrementAndGet();
        voicePaused = true;
        finishVoice(true);
        if (navigationMap != null) navigationMap.hide();
        super.handleOnPause();
    }

    @Override protected void handleOnResume() {
        super.handleOnResume();
        voicePaused = false;
        // As with the drive screen guard, register after bridge WebView setup.
        if (!mapPageListenerRegistered) {
            getBridge().addWebViewListener(mapPageListener);
            mapPageListenerRegistered = true;
        }
        mapInForeground = true;
        if (canRenderMap(getBridge().getWebView())) notifyListeners("mapResume", new JSObject());
    }

    @Override protected void handleOnDestroy() {
        mapInForeground = false;
        mapPageGeneration.incrementAndGet();
        if (mapPageListenerRegistered && getBridge() != null) {
            getBridge().removeWebViewListener(mapPageListener);
            mapPageListenerRegistered = false;
        }
        disposeMap();
        voiceDestroyed = true;
        ready = false;
        finishVoice(true);
        if (voice != null) {
            voice.shutdown();
            voice = null;
        }
        voiceAudio = null;
        super.handleOnDestroy();
    }
    @PluginMethod public void stop(PluginCall call) {
        voiceThread.post(() -> {
            finishVoice(true);
            call.resolve();
        });
    }
}
