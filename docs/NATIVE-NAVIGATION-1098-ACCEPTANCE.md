# Native Android navigation acceptance checkpoint

This development checkpoint records source integration separately from screenshots, debug compilation, emulator acceptance and field testing. It is not a release approval.

| Capability | Current implementation | Verified boundary |
| --- | --- | --- |
| Standalone Android preview | The non-exported MapLibre activity opens from the large map settings, online only. It receives a viewport, not a route or live GPS stream. | The earlier isolated benchmark rendered four online/offline and portrait/landscape cases; the actual app smoke test is still open. |
| Integrated Android renderer | A separate opt-in control, **Use Android map for navigation**, is offered on Android. The in-app MapLibre surface receives camera, route and location updates. The web renderer remains the default; native map selection must not be confused with the standalone preview. | Compiled into a debug build; no passing installed-app evidence for active guidance or returning to the same viewport yet. |
| Voice and motion | Android speech path, written maneuver fallback and bounded interpolation for nearby position fixes are in source. | Real Arabic voice playback, smoothness and performance on a phone/head unit are unverified. |
| Cairo–Suez offline trip | The Android downloader and Valhalla bridge are wired for economy, balanced and extended coverage. Their manifests specify 52,193,443, 54,920,954 and 56,589,820 bytes. They reuse one verified graph. Coverage is confined to the downloaded corridor, not all Egypt. | Source and package fixtures are not a successful installed-phone download. Real interrupted download, resume, local routing and automatic rerouting remain release gates. |
| Online providers | Current OSRM and Photon paths must be distinguished from the OpenRouteService adapter tested with fixtures. | Project-authorized production ORS endpoint and quota have not been accepted; no billing or alternate paid service was enabled. |

## Latest Android runs

- [Installed cockpit UI](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/48225165598): debug APK built. Drive Mode reached the WebView, then the page/browser connection closed before the first map action; the emulator was no longer reachable and subsequent cases were not executed. This is not a confirmed application crash or a passing test.
- [Offline trip](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/48225165676): debug APK built. The first preserved error was a WebView Runtime evaluation timeout before any package chunk request. The emulator was no longer reachable during cleanup. This does not establish a download or routing failure in the app, nor a pass.

## Next acceptance run

Use an Android phone or head unit with the candidate installed, parked and with a known test route. Do not retry the same hosted-emulator workflow without a new, testable explanation for the runner disconnect.

1. Complete or skip the actual guide, open the navigation controls in Drive Mode and then AutoHome, and prove that hardware Back preserves destination, route, zoom and center. Separately select the integrated native renderer, start a valid route, and verify visible route and next turn, sound or a correct silent state, and that hidden map rendering stops.
2. Install a Cairo–Suez coverage from the trip UI. Interrupt transfer after verified data, resume without redownloading verified chunks, then disconnect with the installed package and check local guidance plus rerouting after real movement or a clearly labeled lab location replay. Try an uncovered destination and confirm it is rejected offline.
3. Review both orientations and themes. Record real-device timings, dropped frames, memory and power separately from emulator/test-runner timings. Check trip recording, OBD, media and launch shortcuts.
4. Only after acceptance, build with the original signer, verify the certificate, package ID `com.altabloh.app`, version `1.0.9.8`, version code `1000908` and SHA-256, then upgrade in place over `1.0.9.7` without losing data. Stage the identical approved APK for AppCore discovery only. No public rollout or notification.

No signed 1.0.9.8 APK or AppCore discovery was verified at this checkpoint.
