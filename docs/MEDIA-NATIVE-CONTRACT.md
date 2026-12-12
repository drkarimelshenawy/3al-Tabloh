# Media Center native contract

Status: **not implemented**. This document records what the Android side has to
provide so the web layer already on this branch can drive it. No Java is written
here, because it cannot be compiled or run in the environment this branch was
built in, and unverified native code risks the Android build.

## What exists on the web side

| module | responsibility |
| --- | --- |
| `cockpit/smart-media.js` | the one controller: session selection, play/pause, local player, preference storage under `3al-tabloh:smart-media:v1` |
| `cockpit/media-center.js` | the Media Center screen: sources, now playing, transport, queue, honest empty states |
| `cockpit/media-settings.js` | the settings that exist, plus media diagnostics and a copyable summary |
| `cockpit/media-library.js` | playlists, favourites and history under `3al-tabloh:media-library:v1` |
| `assets/media-focus-manager.js` | the focus policy: music < guidance < adhan < alerts, ducking of our own player, resume |

## What the native side must provide

1. **A Media3 `ExoPlayer` engine** for audio the app itself plays, so the local
   player stops depending on the web `<audio>` element. One player instance,
   owned by a service, not by an Activity.
2. **A `MediaSessionService`** exposing that player through a
   `MediaSession`, so other apps and the system see one session with metadata,
   transport actions and a queue when there is one.
3. **A foreground service** that keeps the session alive while audio plays, with
   `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, started only when playback starts and
   stopped when it ends. It must not run with nothing playing.
4. **A media notification** on its own channel: title, artist, artwork, play or
   pause, previous and next, and a stop action. The notification must reflect the
   real session state and must disappear when playback stops.
5. **Audio focus** through `AudioManager`: request focus with
   `AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK` for guidance and adhan and
   `AUDIOFOCUS_GAIN_TRANSIENT` for alerts, and report the platform's answer back
   to the web layer so `media-focus-manager.js` stays the single policy.
   Transient loss must duck our own player to the configured depth and resume it
   afterwards. Loss from another app must never be modelled as a percentage: the
   platform decides, and the web layer reports it as a focus request.
6. **A bridge** the web layer calls, mirroring what `TablohDriveNative` already
   does for media sessions: `mediaSessions()`, `controlMedia()`, plus
   `playLocal(uri)`, `pauseLocal()`, `queue()` and `focusState()`.

## What it must not do

- No playback without a user action, and no foreground service with an idle
  player.
- No claiming to control another app's volume: only focus requests.
- No fabricated queue: if Media3 has no queue, the bridge returns an empty one
  and the screen says so.
- No second controller: the web layer keeps the preferences and the policy, the
  service keeps the player.
- No Bluetooth or FM source invented on the native side; the system owns
  Bluetooth routing and there is no FM receiver in this build.

## Why it is not written yet

The Java cannot be compiled or run here (no JDK, no Android SDK), so writing it
would ship unverified native code into an app the owner builds himself. The web
half, its tests and this contract are the reviewed part; the service is the
remaining work once there is a build environment.
