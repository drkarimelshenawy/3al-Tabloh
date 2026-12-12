# Phase 06 Android and head-unit acceptance

This checklist is for a parked device, not for use on the road. Use synthetic local files, a spare head unit/phone, and a test profile. Do not replace the signed QA draft with the debug build. Compare a signed baseline and a similarly signed candidate only when that candidate has been approved. An Android emulator establishes some app behavior, not vehicle compatibility.

## Last verified baseline

- [Android 14 emulator run 49037631010](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/49037631010), candidate `dbf649e`: build and app launch passed; the Android system picker queued a synthetic WAV without autoplay. The app media session and notification remained active in the background. Android's system Media Pause reached an actual paused app session. Stop cleared the queue and removed the media notification. This run predates the follow-on USB/audio work and did not use real vehicle hardware.
- Chromium played a synthetic off-origin HTTPS WAV from the actual radio form; Load sent no request and Stop unloaded the source. No public station, real Android radio, or licence was established by that test.
- MyCar Pro reference APK was inspected as an archive only. Its declarations and bundled assets do not establish behavior on a vehicle. No reference code, media or station URLs were copied.

## Field matrix (brief §§52–54, 56)

Use Android versions actually supported by the candidate. Record model, Android version/API, build SHA and media/USB/BT device or provider. A head-unit test belongs in a separate row from a handset test.

| Check | Steps and required result | Current evidence |
| --- | --- | --- |
| Local queue | Select two synthetic clips through Android; nothing plays until Play. Seek, next/previous, pause and Stop; cancel selection and confirm an existing queue is untouched. After Stop no playing session or active media notification remains. | Emulator: picker, no autoplay, playback and Stop passed. Multi-file seek/skip and cancellation still need verification. |
| Background, notification, external commands | Start a clip, go Home, lock screen, pause from system controls, reopen Drive and AutoHome. Stop from both UI and notification; check state and position on both. A manual Stop must not be undone when an interruption ends. | Emulator: background session, notification and system Pause passed. Other controls and device behavior remain open. |
| USB/mounted provider | Use a spare drive with supported and unsupported sample files; confirm whether Android exposes it. Open only the selected folder. Unplug while playing, reconnect, and check for a truthful unavailable state without auto-resuming. | Not verified; support depends on the device/provider. |
| Wired/Bluetooth output | Play through wired and paired Bluetooth outputs, test play/pause and next where exposed, then disconnect. Record actual output and ensure sound doesn't jump unexpectedly to the speaker. Do not treat the list of available route types as the active route. | Not verified; no Bluetooth Sink or OEM FM claim. |
| Radio | With a rights-cleared direct HTTPS stream, test Load without network playback, Play, connection loss, explicit retry and Stop. Test Radio/Local transitions and no surprise playback after return. No stream recording or imported assets. | Synthetic Chromium ping/play/stop only; no cleared catalogue or Android station trial. |
| Audio priority | With parked app music, try navigation guidance, prayer cue and verified same-vehicle MIL alert separately and in overlap. Verify recovery after pause/Stop/leave; use a second test phone for a controlled call. Check system volume and unrelated third-party media separately. | Focused fixtures and app mixer only; no hardware or call result. |
| Integration and accessibility | Check Drive/AutoHome/standby controls while parked; confirm driving lock, Arabic RTL, English LTR, portrait/landscape and readable status/error text. Capture screenshots only from the running app. | Not field-verified. |
| Upgrade and regression | Export a test backup, record existing vehicles/trips/settings, then install the approved signed candidate over a signed baseline. Check data, maps, trip recording, read-only OBD, backup/restore and AppCore update path. Never remove an existing install to disguise a failed upgrade. | No signed in-place result for this candidate. |

Allowed result labels: **Pass**, **Fail** (quote observed symptom), **Unsupported** (give evidence and scope), **Not run**. Keep synthetic clips, timestamps, sample logs and non-sensitive screenshots alongside the exact commit; no real call numbers, vehicle identifiers, or file URIs.

## Measurement worksheet (brief §55)

Use identical hardware, files/network and settings for both builds. Run cold and warm separately, five repetitions per build, and report median and range, raw samples and failed attempts. Measure open Media Center, local first audible output, radio first audible output on a cleared stream, controller response and source switch. Keep successful and failed attempts separate. Compare CPU/RAM and battery during a fixed idle/playing interval using the same brightness and output, network bytes for a fixed radio segment, and cold cache/persisted cache plus APK and installed size. If the baseline has no equivalent feature, mark **not comparable**, not zero. No before/after metrics are currently claimed.
