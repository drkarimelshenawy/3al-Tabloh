# Phase 06 native media continuation (not field-accepted)

Base: 3afb125c14f9d3448cabfc64515e8c676b6d45dd. This branch does not modify or publish the existing signed 1.1.7 QA draft.

## Added on this branch
- A private Media3 service owns the local ExoPlayer queue and the Android MediaSession. Android controls its media notification; Stop pauses, clears the playlist and requests foreground notification removal. Audio focus for the local player is delegated to ExoPlayer and Android, not simulated as control of third-party players.
- The Android system picker grants read access only to files explicitly selected by the user. No global audio permission, no scanning or uploads, and no file URIs are sent to JavaScript or kept for reboot. Loading never autoplays. The library can open audio from mounted storage **when** the system document picker exposes it; this is not a full USB host browser.
- The existing cockpit controller and Media Center render the observed native queue and issue supported play/pause/seek/skip/repeat/shuffle/stop operations, while the original web player and third-party session bridge remain. The Garage/OBD changes are inherited unchanged. Release identity, signing and AppCore were not modified.

## Android acceptance still required
1. Select local audio, verify no autoplay, then play/seek/skip. Pause via notification and stop from both UI and notification. Check that Stop clears the session and notification and that activity relaunch does not start audio.
2. With the track playing, lock the screen, switch to another app, return to Drive and AutoHome, and test wired/Bluetooth media buttons where available. Disconnect audio output and verify the player does not unexpectedly continue on the loudspeaker. Bluetooth routing is system-managed, not a separate in-app source.
3. Test denied/canceled picker, unsupported media, mounted storage availability, real audio focus, larger inputs, external player interactions, and retention of existing preferences. Use a parked device or simulator for input tests. Record actual Android/vehicle hardware, results and limitations.

## Remaining Phase 06 work
- Native compile and end-to-end device tests are a separate acceptance gate; focused JavaScript and configuration tests do not prove Android behavior.
- Real navigation/adhan/alert ducking and focus transitions need joint native/WebView integration and device tests; priority fixtures are not device evidence.
- Approved internet stream catalogue/licensing; no claimed FM tuner, dedicated Bluetooth/USB library, full route chooser, artwork cache, or background restart after process death. Platform/hardware capability must be established before describing those items as supported.
- Physical audio/head-unit QA, screenshots and baseline CPU/RAM/power measurements remain open. The previous 58-section Phase 06 matrix remains the baseline rather than implicitly marking uncovered items complete.
