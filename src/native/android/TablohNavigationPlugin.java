package com.altabloh.app;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.speech.tts.UtteranceProgressListener;
import java.util.Set;
import java.util.Locale;
@CapacitorPlugin(name="TablohNavigation")
public class TablohNavigationPlugin extends Plugin {
    private TablohNavigationMap navigationMap;
    private TextToSpeech voice;
    private boolean ready;

    @Override public void load() {
        getActivity().runOnUiThread(() -> {
            voice = new TextToSpeech(getContext(), status -> ready = status == TextToSpeech.SUCCESS);
            voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String id) { voiceProgress("started"); }
                @Override public void onDone(String id) { voiceProgress("completed"); }
                @Override public void onError(String id) { voiceProgress("error"); }
                @Override public void onError(String id, int code) { voiceProgress("error"); }
            });
        });
    }

    private void voiceProgress(String state) {
        if ((getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            android.util.Log.i("TablohNavigationVoice", state);
        }
        if ("error".equals(state)) notifyListeners("navigationVoiceError", new JSObject());
    }

    @PluginMethod public void speak(PluginCall call) {
        String text = call.getString("text", ""), lang = call.getString("lang", "ar");
        boolean offline = Boolean.TRUE.equals(call.getBoolean("offline", false));
        if (text.isEmpty() || text.length() > 500 || !java.util.Arrays.asList("ar", "ar-EG", "en").contains(lang)) {
            call.reject("invalid-voice-instruction");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (!ready || voice == null) { call.reject("voice-not-ready"); return; }
            Locale requested = Locale.forLanguageTag(lang);
            boolean arabic = "ar".equals(requested.getLanguage());
            if (arabic) requested = Locale.forLanguageTag("ar-EG");
            if (offline) {
                Voice embedded = embeddedVoice(requested);
                if (embedded == null || voice.setVoice(embedded) != TextToSpeech.SUCCESS) {
                    call.reject("offline-voice-unavailable");
                    return;
                }
            } else if (voice.setLanguage(requested) < 0
                    && (!arabic || voice.setLanguage(Locale.forLanguageTag("ar")) < 0)) {
                call.reject("voice-language-unavailable");
                return;
            }
            voice.setSpeechRate(arabic ? 0.93f : 1.0f);
            if (voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "tabloh-turn") != TextToSpeech.SUCCESS) {
                call.reject("voice-unavailable");
                return;
            }
            call.resolve();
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
    @PluginMethod public void updateMap(PluginCall call) {
        String operation = call.getString("operation", "");
        JSObject data = call.getData();
        getActivity().runOnUiThread(() -> {
            if (getActivity().isFinishing() || getActivity().isDestroyed()) {
                call.reject("map-unavailable");
                return;
            }
            try {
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
        call.resolve(new JSObject()
            .put("orsEndpoint", getConfig().getString("orsEndpoint", ""))
            .put("osrmBase", getConfig().getString("osrmBase", debug ? "https://router.project-osrm.org" : "")));
    }

    private void disposeMap() {
        if (navigationMap != null) {
            navigationMap.destroy();
            navigationMap = null;
        }
    }

    @Override protected void handleOnPause() {
        if (navigationMap != null) navigationMap.hide();
        super.handleOnPause();
    }

    @Override protected void handleOnResume() {
        super.handleOnResume();
        if (navigationMap != null) notifyListeners("mapResume", new JSObject());
    }

    @Override protected void handleOnDestroy() {
        disposeMap();
        if (voice != null) {
            voice.stop();
            voice.shutdown();
            voice = null;
        }
        super.handleOnDestroy();
    }
    @PluginMethod public void stop(PluginCall call) {
        if (voice != null) voice.stop();
        call.resolve();
    }
}
