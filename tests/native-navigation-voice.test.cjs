'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const java=readFileSync(path.join(__dirname,'../src/native/android/TablohNavigationPlugin.java'),'utf8');
const cut=(from,to)=>java.slice(java.indexOf(from),java.indexOf(to,java.indexOf(from)+from.length));

test('navigation TTS uses brief duckable focus, never changes device volume',()=>{
 const focus=cut('private boolean acquireNavigationFocus','private void finishVoice');
 assert.match(java,/USAGE_ASSISTANCE_NAVIGATION_GUIDANCE/);
 assert.match(java,/CONTENT_TYPE_SPEECH/);
 assert.match(java,/voice\.setAudioAttributes\(voiceAttributes\)/);
 assert.match(focus,/AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK/);
 assert.match(focus,/setAcceptsDelayedFocusGain\(false\)/);
 assert.match(focus,/result != AudioManager\.AUDIOFOCUS_REQUEST_GRANTED\) return false/);
 assert.doesNotMatch(java,/setStreamVolume|adjustStreamVolume|setStreamMute/);
});

test('navigation speech only enters the TTS queue after focus and ignores duplicate active prompts',()=>{
 const speak=cut('@PluginMethod public void speak','private Voice embeddedVoice');
 assert.ok(speak.indexOf('if (!acquireNavigationFocus())') < speak.indexOf('voice.speak('));
 assert.match(speak,/speechKey\.equals\(currentSpeech\)/);
 assert.match(speak,/String id = "tabloh-turn-" \+ \(\+\+utteranceSequence\)/);
 assert.match(speak,/TextToSpeech\.QUEUE_FLUSH, voiceOptions, id/);
 assert.match(speak,/voice\.speak\([^]*?finishVoice\(true\)/);
 assert.match(speak,/long maxVoiceMs = Math\.min\(20_000L, 5_000L \+ 110L \* text\.length\(\)\)/);
 assert.match(speak,/postDelayed\(voiceWatchdog, maxVoiceMs\)/);
 assert.match(speak,/notifyListeners\("navigationVoiceState", new JSObject\(\)\.put\("active", true\)\.put\("sequence", utteranceSequence\)\.put\("maxMs", maxVoiceMs\)\)/);
});

test('stale callback cannot abandon the next utterance and every current terminal callback releases focus',()=>{
 const listener=cut('voice.setOnUtteranceProgressListener','private void reportVoiceProgress');
 for(const ending of ['completed','error','stopped'])assert.ok(listener.includes('reportVoiceProgress(id, "'+ending+'")'));
 const result=cut('private void reportVoiceProgress','private boolean acquireNavigationFocus');
 assert.ok(result.indexOf('!currentUtterance.equals(id)') < result.indexOf('finishVoice(false)'));
 assert.match(result,/!"started"\.equals\(state\)\) finishVoice\(false\)/);
 const release=cut('private void finishVoice','@PluginMethod public void speak');
 assert.match(release,/removeCallbacks\(voiceWatchdog\)/);
 assert.match(release,/currentSpeech = null/);
 assert.match(release,/finally \{[^]*?abandonAudioFocusRequest\(request\)[^]*?abandonAudioFocus\(listener\)/);
});

test('focus loss, manual stop, timeout, pause and destroy stop speech before release',()=>{
 const focus=cut('private boolean acquireNavigationFocus','private void finishVoice');
 assert.match(focus,/voiceFocusListener == this && change < 0\) finishVoice\(true\)/);
 assert.match(cut('voiceWatchdog = () ->','voiceThread.postDelayed'),/id\.equals\(currentUtterance\)[^]*?finishVoice\(true\)/);
 assert.match(cut('protected void handleOnPause','protected void handleOnResume'),/voicePaused = true;\s+finishVoice\(true\)/);
 assert.match(cut('protected void handleOnDestroy','@PluginMethod public void stop'),/voiceDestroyed = true;[^]*?finishVoice\(true\)[^]*?voice\.shutdown/);
 assert.match(java.slice(java.indexOf('@PluginMethod public void stop')),/voiceThread\.post\(\(\) -> \{\s+finishVoice\(true\)/);
});

test('offline speech never chooses network or uninstalled voices; installed Egyptian voice is preferred',()=>{
 const voice=cut('private Voice embeddedVoice','@PluginMethod public void openNativeMapPreview');
 assert.match(voice,/isNetworkConnectionRequired\(\)/);
 assert.match(voice,/KEY_FEATURE_NOT_INSTALLED/);
 const speak=cut('@PluginMethod public void speak','private Voice embeddedVoice');
 assert.match(speak,/Locale\.forLanguageTag\("ar-EG"\)/);
 assert.match(speak,/if \(offline\) \{ call\.reject\("offline-voice-unavailable"\); return; \}/);
});

test('independent navigation level is per utterance; mute stops without acquiring focus',()=>{
 const speak=cut('@PluginMethod public void speak','private Voice embeddedVoice');
 assert.match(speak,/!Double\.isFinite\(volume\) \|\| volume < 0d \|\| volume > 1d/);
 assert.match(speak,/voiceOptions\.putFloat\(TextToSpeech\.Engine\.KEY_PARAM_VOLUME, \(float\) volume\)/);
 assert.ok(speak.indexOf('if (volume == 0d)')<speak.indexOf('if (!acquireNavigationFocus())'));
});
