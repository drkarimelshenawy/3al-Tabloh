# Functional execution status — 30 November 2026

Branch: `feat/3al-tabloh-drive-launcher-20261129`. PR #52 stays **Draft**, unmerged. This file describes the commit containing it; use branch HEAD for the exact SHA. Original audit `7474de8a`; successful prior vehicle, speed, launcher and Smart Media V2 work retained. Functional checkpoints: `13ebff7`, `0535453`, `e315efe` (verified code), then the documentation-only commit containing this record. No production deployment.

**Code delivery is separate from physical operational acceptance.** Browser tests simulate hardware explicitly. Native unit tests run Android APIs under Robolectric. Neither is a physical road/handset/ELM acceptance test.

Status key: **V** = IMPLEMENTED & VERIFIED by the named automated/runtime evidence; **D** = IMPLEMENTED — DEVICE QA PENDING; A grouped row covers every item explicitly named in that row.

| Requirement | Status | Implementation / verification and remaining acceptance |
|---|---|---|
| Shared settings, events and restoration | V | Existing localStorage/IndexedDB settings, shared events and vehicle BroadcastChannel; native trip status; source and browser contracts. No parallel vehicle database. |
| Shared vehicle, connection, speed and trip state | V | Real native connectionStatus, shared active vehicle, source arbitration and trip session API wired into actual pages. |
| Permissions, errors, lifecycle, Android bridges and Web fallback | D | Native bridges compile; web shows unavailable native capabilities, explicit location/speech/auth/connect errors. OEM permission/background lifecycle requires handset. |
| Migration and preservation | V | Existing Garage/schema/manual trip stores retained. Backup retains tracked trips/adapter records and excludes replaceable offline datasets. Legacy embedded route points migrated without destructive reset. |
| A: real map, map destination selection | V | Vendored Leaflet, interactive OSM tiles with attribution; real geometry rendered in browser. No mock provider in production source. |
| A: actual current position, weak/lost GPS | D | Native/browser Geolocation, freshness/accuracy checks, clear lost/waiting state and lifecycle cleanup; physical GPS reception untested. |
| A: destination search | D | Explicit Photon query online, local road-name search offline; service availability/actual POI relevance needs network/operator acceptance. |
| A: online routes and alternatives | V | OSRM adapter, validated geometry/steps and selection. Real OSRM Cairo request returned Ok/1576.6m. Browser tests use isolated synthetic responses. |
| A: actual turns, remaining distance/time, ETA | D | Route engine maneuvers, projected position on geometry and remaining metrics; browser ETA/rendering tests pass; road guidance acceptance pending. |
| A: Arabic/English speech | D | Android TextToSpeech bridge and browser speech, language availability/errors; installed Arabic/English voice and handset audio pending. |
| A: deviation reroute | D | Distance to segments, repeated fresh offroute fixes, bounded reroute cadence; geometry tests pass, actual deviation drive pending. |
| A: permanent Google Maps and Waze handoff | D | Destination coordinates/query passed to existing Google flow and Waze; Android app resolution/handoff needs device. |
| A: Drive, AutoHome and Trips integration | V | Both cockpit modes use same real panel, route destination metadata and trip control; no planned distance written as measured distance. |
| A: legal/cost review | V | Leaflet license bundled; ODbL attribution/catalogue; explicit public-service consent; no paid provider/secret. Limits in provenance document. |
| A: offline route engine and real roads | V | Directed turn-aware graph + Dijkstra; actual bundled Cairo graph route ~1591.14m. No network needed for graph routing. |
| A: region selection, download sizes, storage/quota | V | Optional catalogue selection, compressed/expanded sizes, quota check, checksum and graph validation before atomic install. |
| A: pause/resume/update/delete regions | V | HTTP Range/ETag partial recovery where supported, safe restart otherwise; browser real-package interruption/resume passes. Delete removes selected region only. |
| A: offline map and regional scope | V | Local vector road map and guidance work for the supplied bounded central Cairo region. No full governorate/country or offline raster/POI coverage is claimed. More regions can be imported through the validated graph format or published through the catalogue; compiler and provenance are included. Public OSM tiles are never bulk prefetched. |
| B: manual start/finish/pause/resume | V | Actual trip page/cockpit controls bound to native service; native lifecycle and browser vehicle binding tests pass. |
| B: automatic start opt-in | D | OFF default, trusted speed while visible, existing permissions checked, bounded retry/re-arm; background launch/boot is not assumed authorized by Android. |
| B: foreground service, screen lock/app leave | D | Location FGS and required manifest permissions, explicit background opt-in; app pause stops tracking when opt-in is OFF. Physical Android/OEM battery restrictions pending. |
| B: mandatory control notification | D | Channel + Pause/Resume/Finish PendingIntents, opens app; permission denial handled, battery settings shortcut; device notification actions pending. |
| B: restore after reopening/process loss | V | Atomic active metadata, durable point journal; interrupted session pauses instead of inventing downtime; five Robolectric trip cases pass. |
| B: stop/traffic duration, manual pauses | V | Monotonic elapsed duration includes stationary time; pause excludes elapsed time; native time/jitter test. |
| B: distance filtering, time and average speed | V | Accuracy/age/jump checks, drift threshold, reset after long GPS gap; measured distance independent of navigation plan. |
| B: optional route recording / incremental saving | V | Separate append-only point journal, explicit 20,000-point limit/truncation, lazy read; corrupt partial line quarantined preserving bytes and valid points recovered in native test. |
| B: independent statistics/route/background/extra notices | D | Distinct saved switches, live native option changes; mandatory FGS notification remains. Handset settings acceptance pending. |
| B: vehicle association and historical data | V | Vehicle ID captured at start, protected until finish; no automatic deletion on disabling preferences; native archives and backup mirrors. |
| C: Garage is canonical, one active vehicle | V | Existing vehicles/settings, atomic selected key/status changes and event broadcast. Main app, standalone trip and both cockpit modes share it. |
| C: fast selection and persistence | V | Main Garage selection plus cockpit picker and trip selection; reload/cross-page contracts and data guards. |
| C: original photo/logo/color/registered data | D | Existing Garage rendering/data reused, actual brand catalog/sprite fallback and cockpit-relative asset paths; real handset appearance pending without cosmetic redesign. |
| C: Maintenance/Fuel/Expenses association | V | Existing main app activeVehicle selection retained, all use canonical Garage vehicle. No new financial store or automatic odometer edits. |
| C: safe change during trip/OBD | V | Main selection, delete/restore and standalone selection reject active association; explicit finish/disconnect before switch. Browser tests confirm both guards. |
| D: Auto / OBD manual / GPS manual | V | Default Auto prioritizes valid OBD, GPS fallback, manual modes never silently change source; reliable zero accepted. |
| D: stale/invalid speed rejection and status | V | Per-acquisition OBD TTL5s/GPS15s, each PID expires independently; independent GPS producers. Unit tests cover stale, future, invalid and stopped producers. |
| D: Classic/BLE/Wi-Fi connectivity | D | Existing native transports retained, compile succeeds; physical adapter/vehicle compatibility, pairing and permissions pending. |
| D: discovery and device choice | D | Classic bonded devices/system selection; BLE supported UART path; Wi-Fi bounded opt-in ELM327 mDNS discovery with private IPv4 validation and manual endpoint fallback. No silent network scan. Physical discovery pending. |
| D: adapter saved per vehicle and reconnect | V | Adapter/profile stored under canonical vehicle settings, optional max3 retries, cancellation on manual/background/vehicle mismatch. Browser bounded-retry test. |
| D: short cockpit telemetry | D | Real speed/source, RPM, coolant and connection only when fresh/supported; unavailable shown explicitly. Real sensors pending. |
| D: supported PIDs, live readings and charts | D | Multi-ECU PID discovery through E0, guarded raw inspector for discovered Mode01 PIDs (no guessed units), seven decoded metrics, incremental acquired timestamps, selectable recent-value plots in actual OBD panel; fixture decoder/UI tests pass, actual ECU pending. |
| D: DTC, MIL, readiness, freeze frame | D | All transports use same guarded diagnostic command set; decoder aggregates responses/unsupported states; real ECU command support pending. |
| D: explicit DTC clearing | V | UI warning + confirmation, native confirmed=true required; arbitrary commands rejected; browser cancel/accept and native all-transport consent tests pass. Actual ECU clear deliberately untested. |
| E: optional HOME/default chooser/original launcher/main app | D | Existing Android HOME integration retained, explicit system choice and normal-app exit; actual HOME/back/reboot pending. |
| E: lazy icons/cache/search/package updates | D | 36-item batches, 64px native icon LRU, bounded JS cache, package install/remove/change invalidation; browser220 apps pass. Physical200+ app performance has no guaranteed target. |
| E: manual folders/rename/order | V | Real drawer controls and persisted assignments; browser folder assignment test; no app uninstall on folder deletion. |
| E: smart organization default ON and customization | V | Native categories + conservative heuristics, rename/order and disable retain manual customizations. |
| E: hidden apps across lists/search/favorites/folders | V | Shared filter, inventory only in AutoHome settings; browser verifies denial does not load inventory and hidden app excluded. Hiding cannot restrict other launchers. |
| E: protected hidden settings | D | Native BiometricPrompt/device credential, older Keyguard fallback, native protection state and bounded token; fail-closed UI. Physical biometric enrollment/cancel/credential pending. |
| E: Driving Safety OFF/manual/optional auto | D | Reliable speed only, 3min stationary hold, no immediate release on signal loss, customization guards; source tests pass. Road/handset acceptance pending. |
| F: Local/Fixed/Smart and session selection | D | Existing Smart Media V2 retained, no rewrite; source regression tests pass, actual installed player sessions pending. |
| F: play/pause/resume/next/previous and permissions | D | Capability-based native controls; unresumable app opened only by user action with honest status; no opened=playing claim. Device audio/session QA pending. |
| F: HONOR Music Player and return/session switching | D | Existing compatible resume/session/browser fallback preserved and compiled; no HONOR device available. Cannot certify OEM playback from code. |
| Integration: all requested Garage/Drive/AutoHome/OBD/Trips links | V | Actual panels/pages use shared state; active binding and source fallback exercised in browser/unit tests. |
| Integration: GPS/OBD/Safety/Nav/Media/background lifecycle | D | Real bridges wired, browser/native contracts pass; rotation/background/permissions/real sensors and media need Android handset. |
| GitHub Actions execution | BLOCKED — DOCUMENTED | Jobs on e315efe did not start: GitHub reports recent account payments failed or spending limit needs increasing. Android run 46357863995/job141646066462 and Web safety checks failed before steps; logs API returns BlobNotFound. Confirmed in signed-in run summary. No billing change or bypass attempted. Equivalent local Web/native/build/lint gates passed. |
| Protection: identity/signing/data/design/production | V | Application ID remains com.altabloh.app; no official key changed, no data reset, no merge/deploy, visual recovery preserved. Only wizard button positioning fixed because it blocked use. Debug build is not an official signed update or permission to replace an installed app. |

## Verification

- JavaScript/source/Web build: 420 tests passed, zero failures/skips at the final functional source gate; syntax and native-bundle contract checks passed.
- Python offline compiler: 3 tests passed.
- Browser functional integration: 16 checks passed, zero page errors; real Cairo package/resume/route plus explicitly synthetic hardware fixtures.
- Full Android app `:app:assembleDebug` succeeds using Java21/API36; no stub-bridge-only compilation. Native `:app:testDebugUnitTest`: five trip lifecycle/journal tests + one all-transport diagnostic-policy test + unchanged template arithmetic test, all pass.
- Bundled-web Chromium smoke passes at 320px, 390px and 800×480: first-car wizard, Egypt selector/back, all embedded modules, independent GPS opt-in, reload persistence, maintenance preferences, plain/encrypted native backup handoff and zero page errors. Final full-app `:app:assembleDebug :app:testDebugUnitTest :app:lintDebug` passed together after the last PID policy change: **zero lint errors, 30 warnings** (existing resource/icon/dependency/style warnings and guarded inlined API constants; no lint suppression added). All 495 packaged Web files match the prepared bundle. APK is a local debug verification artifact; no installation or official signing was performed.

## Physical operational acceptance still required

Actual road route/turn/speech/deviation and airplane-mode installed region; foreground trip under screen lock/OEM battery restrictions, notification actions/process return; Classic/BLE/Wi-Fi ELM discovery/ECU PID/DTC/readiness/freeze-frame and OBD→GPS fallback; safe vehicle change on-device; HOME default/revert/reboot; enrolled/unenrolled biometrics and credentials;200+ installed app package changes; real media sessions and HONOR; rotation/background/permission denial with retained records. Hardware absence blocks these acceptance tests, not the delivered code or build.

## Alternatives examined and limitations

Android SDK/JDK/Chromium were initially missing; installed a local complete toolchain and built the actual app instead of treating this as a coding blocker. Public map/search/router services work without paid activation but supply no availability SLA. Tile-only caching rejected: implemented a real local road graph/compiler and licensed Cairo package instead. No full-country or offline POI coverage is implied. Wi-Fi adapters without mDNS use explicit host/port instead of a blind subnet scan. Unresumable media players fall back to a clearly labelled user opening action. Native point journal avoids quadratic rewrites and retains recovery copies on partial-write corruption.

## Reproduction and resumption

`npm run build:pages`; `python3 tests/offline_compiler_test.py`; prepare native bundle and run `node scripts/verify-native-bundle.cjs`; with Playwright/Chromium run `node tests/android-web-smoke.cjs` and `node tests/functional-closure-browser.cjs`. `TABLOH_CHROMIUM_EXECUTABLE` can select an installed browser. Generate/sync Capacitor, inject OBD, brand/configure Android, then run `:app:assembleDebug :app:testDebugUnitTest :app:lintDebug` under Java21/API36. The debug workflow now includes this branch, compiler/browser/native gates and retains a QA artifact; it never signs this branch with production credentials.

Next operational task is physical acceptance above, beginning with a foreground trip on HONOR with screen locked, followed by actual navigation and ELM fallback. No additional execution command is needed for code in this scope. Physical equipment, enrolled credentials and a compatible authorized QA installation are required for these tests. Automated results are in `docs/functional-verification-20261130.json`. No device result is fabricated.

GitHub CI evidence: [Android run, blocked before execution](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/46357863995). Run summary explicitly states account payment/spending restriction. This is a **service/account execution blocker**, not a source, SDK or device limitation. The configured workflow cannot produce a remote QA artifact until account Actions execution is available. Local APK compilation and the SHA recorded in JSON remain valid. No GitHub green-check claim is made.
