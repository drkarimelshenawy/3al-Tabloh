# Device QA follow-up
Base: 3334d3b; intermediate commits 01f58bc and 470f645.
- Media: all shortcuts and empty Play reach source chooser; show actual media status and already-playing result.
- Settings: direct launcher/safety settings, design/trip links, no forced HOME selection.
- OBD: clear previous profile before fetching current vehicle; cancel stale reconnect on manual edit, scan or vehicle change; diagnostic control gating; native Wi-Fi detection.
- GPS: opt-in foreground watch restores after returning; stop cancels restoration; navigation handles permission transition and stale data/search/route results.
- Hidden apps: fail closed on missing protection status, discard stale results, close on leaving settings or background, reset native auth timestamp before new request.
- App drawer: queue refresh during pending fetch. Manual driving safety remains distinct from automatic activation.
Verification: modified JS parsed with V8 Function constructor; four source-contract cases executed with an in-memory file/assert adapter. This is not the full Node suite or Android build. Local git clone failed DNS. Native Java compilation, real Android layout, Bluetooth/ELM, HOME, fingerprint, HONOR, real navigation and background trip acceptance remain unverified. Offline coverage remains limited. No APK, release, merge, AppCore policy, signing or user-data migration changes.
