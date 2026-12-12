# Phase 06 native media continuation (not field-accepted)

Base: 3afb125c14f9d3448cabfc64515e8c676b6d45dd. This branch does not modify or publish the existing signed 1.1.7 QA draft.

## Added on this branch
- A private Media3 service owns the local ExoPlayer queue and the Android MediaSession. Android controls its media notification; Stop pauses, clears the playlist and requests foreground notification removal. Audio focus for the local player is delegated to ExoPlayer and Android, not simulated as control of third-party players.
- The Android system picker grants read access only to files explicitly selected by the user. No global audio permission, no scanning or uploads, and no file URIs are sent to JavaScript or kept for reboot. Loading never autoplays. The library can open audio from mounted storage **when** the system document picker exposes it; this is not a full USB host browser.
- The existing cockpit controller and Media Center render the observed native queue and issue supported play/pause/seek/skip/repeat/shuffle/stop operations, while the original web player and third-party session bridge remain. The Garage/OBD changes are inherited unchanged. Release identity, signing and AppCore were not modified.

## App-owned audio priority: first real playback pass (24–29)
- The parked Media Center adhan preview and alert tone now attenuate the app's actual web/Android music to 30% of the current music level. A simultaneous alert also attenuates the adhan preview; the alert and adhan release independently. This changes only the app's own player gain, not system volume or third-party players.
- Completion, Stop, failure, page hide, and driving-lock changes release the interruption. The selected adhan file URL is revoked and a second preview of the same kind cannot overlap. Android also bounds the gain lease so an interrupted WebView cannot leave the service permanently quiet. Restore changes gain only, never restarts playback.
- This does not wire scheduled adhan, real vehicle/OBD notifications, native navigation TTS, or call/system interruption priority into a shared coordinator. No behavior for those paths is inferred from the preview or the reference APK.

## Navigation speech (27)
- Browser TTS attenuates the app's web music only while the actual utterance is speaking. End, playback error, interruption, mute, hidden page and a bounded timeout restore the gain without restarting music. A stale completion cannot release a newer utterance.
- The existing Android navigation TTS still requests and relinquishes audio focus through Android; it now also uses the app's independent guidance slider per utterance. The web mixer does not send Android gain for guidance. System calls and third-party media remain subject to Android focus and device behavior.
- All instructions / alerts only / mute and the existing offline Egyptian-voice preference remain. Test volume zero, change mode mid-prompt, rerouting, and returning after an interruption. No copied code, audio or assets from MyCar Pro.

## Tabloh Radio (17–18): user-supplied links
- The parked form accepts a direct public-style HTTPS address without authentication, query tokens, custom ports or local/IP addresses. It saves up to 24 favourites and one last selection locally. Reload restores the form only; explicit Play connects to the user-chosen stream. Stop unloads it. No background polling, recording, station discovery or imported stations/logos.
- Radio shares the WebView audio element, music gain and transport surfaces; it is not an Android native radio service. Internet access, codecs and station/server policy determine availability. Browser/Android playback, interruption behavior and stable connection are eligibility checks, not established from synthetic fixtures.
- Egyptian/Arabic station catalogue, licensed metadata and any device-specific documented FM integration are still open. FM is listed as unavailable, not simulated.

## Combined audio, files and radio batch
- An opted-in, session-only parked chime can follow a valid scan that confirms the same vehicle's check-engine light just changed from off to on. Informational notices and initial/unreadable state stay visual/log-only. The chime uses the app-owned mix, does not change device volume, and is subject to platform playback restrictions. Scheduled adhan isn't implemented here.
- Android can open one user-selected audio folder with a temporary read grant from the system picker. Only immediate audio children are considered, up to 30 from the first 250 rows, with a partial result notice where applicable. Selection prepares a paused queue and exposes no paths or URIs to JavaScript. USB depends on the device exposing it to the Android picker; reconnect and persistent browsing remain open.
- Tabloh Radio can search saved stations, attach optional local country/language/category tags, and filter the saved list. There is still no packaged directory or FM, and retry is explicit. No assets, streams or private APIs were copied from MyCar Pro.
- The smoke run after cleanup had 13G free, booted the emulator and installed and launched the debug app. The first WebView-controlled file picker interaction timed out before audio selection was proven. The test runner now acknowledges the click before the Android activity hides the WebView. This change doesn't count as playback evidence until the next run completes.

## Explicit return and foreground prayer reminder
- The Last Session panel shows a genuine source and position. With the same Android track still in the current, paused, seekable queue, an explicit parked request can return to its position. The native service checks the exact item again and never plays or opens a file as part of restore. A missing or unreadable track asks for a new selection; no stored content URIs or persistent grants.
- An optional very short generated prayer chime uses the already-calculated Egyptian times and the card's existing foreground timer. Off by default, session-only, no duplicate alert across prayer cards and no catch-up alert after reopening, loss of visibility or recent movement. This is not a full adhan or a system alarm. Hardware audio and call interruption behavior still require device QA.

## Follow-up validation
- The cockpit CSP formerly blocked all off-origin radio media, including links accepted by the UI. HTTPS is now allowed only for the audio/media directive; scripts, objects and general connections remain restricted. Chromium played a decodable synthetic HTTPS WAV through the real radio form and policy, with no request before explicit Play and source removal on Stop. This was not an external station test.
- The emulator script now navigates the actual app document with DevTools Page.navigate and reports whether the cockpit DOM, Capacitor bridge, plugin and player adapter individually became available. Run 49036200600 verified the Android picker, no autoplay, and the app bridge reporting Play. The old system-session predicate did not support the Android 14 named state format. Background and Stop were not reached by that run. See [the acceptance matrix](PHASE-06-DEVICE-QA.md).

## Android acceptance still required
1. Select local audio, verify no autoplay, then play/seek/skip. Pause via notification and stop from both UI and notification. Check that Stop clears the session and notification and that activity relaunch does not start audio.
2. With the track playing, lock the screen, switch to another app, return to Drive and AutoHome, and test wired/Bluetooth media buttons where available. Disconnect audio output and verify the player does not unexpectedly continue on the loudspeaker. Bluetooth routing is system-managed, not a separate in-app source.
3. With parking mode active and app-owned music playing, play/stop an adhan preview, overlap the alert, adjust music volume, leave the page and repeat with audio off. Check external music and system volume stay unchanged, and independently validate phone-call/audio-focus behavior.
4. Test denied/canceled picker, unsupported media, mounted storage availability, real audio focus, larger inputs, external player interactions, and retention of existing preferences. Use a parked device or simulator for input tests. Record actual Android/vehicle hardware, results and limitations.

## Remaining Phase 06 work
- The first Media3 commit compiled successfully in run 49029699069. The later output observer and preview ducking need a fresh compile and physical acceptance. JavaScript and configuration tests do not prove Android behavior.
- Scheduled adhan, vehicle alerts, route playback acceptance and real system focus transitions still need dedicated integration/device tests; neither in-app previews nor navigation speech are field-verified.
- Approved internet stream catalogue/licensing remains open; no claimed FM tuner, dedicated Bluetooth/USB library, full route chooser, artwork cache, or background restart after process death. Platform/hardware capability must be established before describing those items as supported.
- Physical audio/head-unit QA, screenshots and baseline CPU/RAM/power measurements remain open. The previous 58-section Phase 06 matrix remains the baseline rather than implicitly marking uncovered items complete.

## Trace against the user's Phase 06 brief and MyCar Pro reference
The supplied MyCar Pro.zip was opened as an archive; the enclosed APK was not installed, launched or decompiled into source. Static inspection found Android media/notification-listener declarations, Bluetooth and optional USB-host declarations, media/session/audio symbols, and bundled prayer audio. These findings indicate areas to compare, not proof of runtime availability; neither the reference's code, artwork, audio, nor endpoints were imported.

| User brief | Candidate evidence and remaining gate |
| --- | --- |
| 03–06, reference and architecture | Static reference inventory above; app-owned Media3 service and existing controller retained. Compare actual output and lifecycle on the test device. |
| 07–16, 19–23, local/external playback and queue | Media Center + native user-picked queue and existing playlist/favourites. USB through the Android picker depends on a provider; no dedicated USB directory index or library after reconnect. External sessions remain permission/capability-gated. |
| 17–18, radio | No copied station list or FM claim. Add user-supplied/authorized HTTPS streams and verify source rights, then assess documented FM APIs for identified hardware. |
| 24–33, priority, resume and integrations | Native ExoPlayer requests system focus; existing visible WebView levels are used for local music. Full real-system navigation/adhan/alerts interruption policy and re-entry/restart behavior still need implementation and acceptance. |
| 34–38, outputs and service | Android output types can be observed and shown as available, not reported as the actual chosen route. Service and session are implemented for native playback, but notification, unplug behavior, hardware keys, and quality controls are not device-proven. |
| 39–50, surfaces, artwork and privacy | Drive/AutoHome/standby follow the same controller and retain the driving guard. Native artwork cache and full audio-settings validation remain open. No broad storage scan or leaked URIs. |
| 51–59, verification, measurements and outputs | Local tests cover the adapter, bridge contracts, queue, observer staleness and configuration. Android compile and signed/physical QA are tracked separately. Screenshots, performance/battery measurements and remaining acceptance tests are not assumed. |

## Parallel acceptance follow-through
- The generated prayer and alert tones now follow active channel level changes; an active prayer tone also follows the web guidance factor. Muting releases its ducking lease. Native calls and physical audio levels remain field checks.
- A stalled manual radio stream pauses after a bounded 12-second wait and offers a manual retry, without automatic reconnection. A buffered stream is not failed just because a network stall event fired. Stop still unloads the source; Pause is not a network cutoff guarantee.
- The Android smoke parser supports the platform's named and legacy numeric state output and requires an explicit paused record after system Pause. [Android source](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-14.0.0_r1/media/java/android/media/session/PlaybackState.java#L309-L315) documents the Android 14 output. Parser fixtures alone do not establish background or notification behavior.

## Source-only acceptance follow-through
- Run 49037631010 verified the prior candidate's real Android picker, no autoplay, background session and notification, system Pause, and queue/notification removal on Stop. The source-only follow-through below is not covered by that emulator run.
- A confirmed app alert is no longer rejected just because a generated prayer chime is active. In the parked WebView mixer, the alert can sound and the prayer level ducks; ending overlapping cues restores the selected level without restarting a paused or cleared music source. An integration fixture drives the actual guidance, Web Audio control path and web MediaSession callbacks. This is not a phone-call or native TTS device test.
- The [station rights review](PHASE-06-RADIO-SOURCES.md) found no eligible preloaded preset in the four reviewed sources. The manual authorized-link option remains unchanged.
- The native player now clears the affected queue and removes its notification on an established content-source read failure. On Android 11 and up, a lost-volume signal can trigger a read-only check of just the currently selected Android External Storage document. A stale result cannot clear a replacement item. Reopen the system picker to reselect; there is no persistent URI grant or automatic playback. This source-only batch ran Java syntax and adapter/contract tests, not an Android build, and has not been tested by physically removing USB.
