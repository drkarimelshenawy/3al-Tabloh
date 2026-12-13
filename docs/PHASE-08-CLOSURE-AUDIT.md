# Phase 08 — closure audit / traceability register

## Scope and evidence

- Repository: drkarimelshenawy/3al-Tabloh; branch feat/altabloh-pro-phase-08.
- Audited starting head: ea5f7e26931c17f715c364f69d6d5adb3fb8d163 (108 commits ahead / 0 behind backup base 2e4e6eb1c6716db5844ce5a1337b2e2ab98b14b3; 55 changed files).
- Audit code-fix checkpoint: 10bd79d7d067fe374ed6767a64093303b34df485 (114 commits ahead of base, cacheRevision 232). Current Phase 06 review head 8c9770d345c54d6c0bdbc42cc84d988aeb9bd06f: Phase 08 ahead 114 / behind 2. Current Phase 07 head b8563c834e479e10b5140ce714742449200744e5: Phase 08 ahead 208 / behind 17. Both comparisons are diverged; no merge.
- Primary evidence: GitHub branch/file inspection, comparison and historical QA records; earlier checkpoint docs are supporting evidence, not substitutes for actual source or device tests.
- **The original verbatim 01–86 specification and 46-deliverable list could not be recovered from available context/Project reference files.** The groups below follow the retained specification summary. A01–A86 are reconstructed audit IDs, not a claim that each original numbered heading is identical. Reconcile against the authoritative original text before final sign-off.
- I = scoped implementation observed (NOT final acceptance); P = partial; B = acceptance or integration blocked by external dependency/test; U = not sufficiently verified. Counts: I 20, P 57, B 7, U 2 (86 reconstructed checks). No percentage completion claim.

## Gaps fixed during this audit

1. AutoHome last-parking cards query the selected vehicle explicitly; recheck selection after async reads, clear old card on changes, reject cross-vehicle rows. Manual parking capture respects driving-safety lock. Existing all-vehicle history stays intact.
2. Local assistant honors the existing AppCore assistant feature switch; disabling hides it and clears the preview. Device checkup accepts only fresh selected-source speed evidence when tracking known motion. No AppCore endpoint or data payload added.
3. On-demand System Checkup reuses existing TablohOfflineTrip.storageSummary and appStorageStats. Validated Android app-volume available space, partial map size (suppressed while busy), app/data/cache counters. Android data already includes cache; no double counting or cleanup. IDs/path/package details omitted. Unsupported values stay unknown.
4. New regression fixtures; cacheRevision 232. Direct JS execution of committed production source passed 15 focused checks for parking scoping, async vehicle change, native storage contract/privacy, and assistant switch/preview. No actual hardware validation.

## Traceability matrix

### 01–04: Baseline and inventory

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A01 | Base and isolated branch | I | Git compare: 108 ahead / 0 behind original base before audit | Keep branch; no merge. |
| A02 | Pre-08 backup | I | backup/altabloh-before-pro-phase-08 = 2e4e6eb1 | Keep immutable. |
| A03 | MyCar Pro reference | P | Earlier static archive inspection only; no runtime parity proof | Actual feature/reference review with accessible reference. |
| A04 | Reuse existing owners | I | Changed-file inventory and checkpoint docs; existing Garage/trips/GPS/OBD/media owners | No parallel persistence or sensor engine. |

### 05–07: Intelligence architecture

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A05 | Central intelligence | P | intelligence/core.js, cockpit/automation-center.js | Core is live for suggestions; context engine is not the universal owner. |
| A06 | Bounded event bus | I | intelligence/core.js createBus | Freshness, dedup, reentrancy, bounded state; device QA pending. |
| A07 | Analytics, alerts and health/recovery layers | P | core-services.js, cockpit-health.js, automation-center.js | Multiple existing owners; unified integration and recovery policy incomplete. |

### 08–12: Smart vehicle and driving

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A08 | Driving context detection | P | createContext; trip-session.js sustained motion | Physical association and driver identity not proven. |
| A09 | Start Drive Mode automatically | P | drive-runtime.js, core suggest.drive template | No live safe auto-launch; Android lifecycle and user consent required. |
| A10 | Start AutoHome automatically | P | drive-runtime.js and existing launcher choice | No automatic Home change or background launch. |
| A11 | Recognize connected vehicle | P | obd-profile-store.js adapterBindings; obd-transports.js | Classic/BLE candidate only, native handoff and non-Bluetooth identity incomplete. |
| A12 | Per-vehicle profile and conflict handling | P | Garage selection, OBD locks; recognition policy | No VIN-based identity or full per-car context automation. |

### 13–17: Trips

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A13 | Optional automatic recording | I | trip-session.js actual acquisition evidence, native existing owner | Foreground opt-in; field calibration required. |
| A14 | End/temporary stop/recovery | P | 120s passive hint; native paused interruption | No automatic finish or comprehensive durable idempotency. |
| A15 | Trip analytics | P | trip-session.js summaries, routeEvidence, statistics | No full trip fuel/cost/alert provenance aggregation. |
| A16 | Saved trip summary | I | trip-session.js details, stationary review | No unsolicited popup; visual and hardware QA pending. |
| A17 | Purpose, notes, export | P | trips/trip-core.js manual personal/work/other + notes/CSV | Native recorded-trip metadata, additional/custom categories and unified export unresolved; avoid breaking old backup readers. |

### 18–23: Driving, fuel and maintenance

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A18 | Driving-pattern evidence | P | obd-transports.js drivingPatternEvidence | Saved capture samples only; no verified whole-trip events. |
| A19 | Efficiency analytics | P | recordedFuelEstimate and saved OBD intervals | No complete trip-level efficiency or calibrated comparison. |
| A20 | Recorded fuel comparison | I | core-services.js intelligencePeriods | Complete homogeneous full-fill cycles; electric cycles excluded. |
| A21 | Fuel provenance and sources | P | Existing OBD 5E and manual ledger, independent estimates | No unified per-trip measured/calculated/manual provenance. |
| A22 | Expense comparison | I | Existing ledger and scoped report; planned costs excluded | No new expense writes; actual-data QA pending. |
| A23 | Predictive maintenance | P | maintenanceUsageEstimate, maintenanceScheduleOutlook, existing TablohSmart | Forecasts schedule only, no fault prediction; generated/smart schedule coverage incomplete. |

### 24–25: Parking

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A24 | Vehicle-scoped last parking | I | parking-ui.js latestForVehicle (audit fix); parking-log.js | Saved last location, not current live position. |
| A25 | Smart parking details | P | Manual accurate capture, journal and sync | Automatic parking, note/photo fields, stronger quality policy across historical fixes incomplete. |

### 26–31: Road and journey

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A26 | Road speed limits | P | Personal speed warning exists, no verified road-limit provider | Licensed data and provenance needed; do not fabricate. |
| A27 | Personal overspeed warning | I | speed-source.js createSpeedWarning | Opt-in visual threshold; not legal limit. |
| A28 | Road/POI awareness coverage | U | Existing hybrid-navigation.js, roadside owners; no new source verification | Verify source and coverage, then fill real gaps. |
| A29 | Journey assistant | P | cockpit-health.js journeyAdvice | Route source, arrival, offline hint only; no full planned-stop assistant. |
| A30 | Offline map readiness | P | native-trip.js coverage, downloaded route source; current policy | No universal coverage inference or automated new download. |
| A31 | Wi-Fi-only and consent | P | native-trip.js native wifiOnly; browser optional requireWifi | Browser setting not wired; Wi-Fi OBD routing field test needed. |

### 32–36: GPS and connectivity

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A32 | GPS freshness and accuracy | I | gps-speed.js; cockpit-health.js | Actual reported quality and age. |
| A33 | GPS context normalization | P | core quality uses latitude/longitude; live GPS uses lat/lon | Separate live health adapter exists; central quality contract not unified. |
| A34 | Speed source arbitration | I | speed-source.js acquisition timestamps, immediate fallback, sustained OBD recovery | Manual mode preserved; road QA pending. |
| A35 | Connectivity intelligence | P | navigator.onLine hint, data saver, offline download guard | No verified general internet reachability or OS network steering. |
| A36 | Wi-Fi OBD routing and disconnect | P | Existing OBD transport and bounded reconnect | Device-specific internet/OBD coexistence unverified. |

### 37–42: Adaptive system

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A37 | Manual/system appearance | I | cockpit-theme-picker.js adaptivePreferences | Existing themes only; final Phase 07 visual mapping pending. |
| A38 | Day/night schedule and light | P | adaptiveTheme hour schedule/system | No sunrise or ambient sensor integration. |
| A39 | Brightness | P | autohome-standby.js widget dim control | No safe system brightness override/restore contract. |
| A40 | Screen/wake-lock ownership | I | autohome-standby.js, TablohDrivePlugin native screen method | Actual hardware behavior still unverified. |
| A41 | Adaptive power and standby | P | Standby economy and checkup power hints | Not a system-wide power/thermal manager. |
| A42 | Performance modes | P | Standby clock refresh reduced; no active service changes | CPU/GPU/RAM/thermal and performance profiles remain unmeasured. |

### 43–49: Automation

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A43 | Rule CRUD and opt-in | I | automation-center.js versioned config; default disabled | Maximum 20, local. |
| A44 | When/If/Then | I | Editor, conditions and allowlisted suggestion actions | Only supported event/action subset. |
| A45 | Event adapters | P | GPS/OBD/network/trip/nav/power/vehicle alerts | No all-event coverage, trip identity and global context integration incomplete. |
| A46 | Rule simulation | I | Separate core engine dryRun | No real action. |
| A47 | Starter templates | P | Four default disabled plus four addable templates; isolated core templates | Original eight requested kinds not all live. |
| A48 | Priority, conflict, cooldown, global off | I | core createAutomation and live editor | Actual native actions intentionally not wired. |
| A49 | Explainable history and manual override | P | Bounded session/local opt-in history, filter and clear | Full action lifecycle, cross-surface override, durable replay incomplete. |

### 50–54: Alerts and auxiliary services

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A50 | Prioritized notification center | P | automation-center.js session inbox; smart-obd-alerts.js | OBD/automation only, no complete notification lifecycle. |
| A51 | DND and deduplication | P | Existing alert cooldown and local inbox | No full DND policy or centralized cross-service audio coordination. |
| A52 | Offline qibla | U | Existing auxiliary features not fully inspected at audited head | Verify real offline direction source and parked UX. |
| A53 | Prayer and travel/media coordination | P | autohome-prayer-card.js actual reminder tracker | Existing chime/adhan; unified travel/priority logic not verified. |
| A54 | Weather freshness and source | P | autohome-weather-card.js fetchedAt/modelTime | Existing source and timestamps; cross-service alert policy incomplete. |

### 55–66: Health, recovery, permissions and storage

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A55 | System Health | P | cockpit-health.js GPS/OBD/network plus device check | Not every actual service observed. |
| A56 | System checkup | P | On-demand checkup and existing Android storage APIs | No real thermal or Bluetooth state; device validation needed. |
| A57 | Troubleshooting | P | Bilingual health guidance and journey assistant | Media/assets/navigation/notification troubleshooting not unified. |
| A58 | Safe recovery | P | Existing GPS gate, bounded reconnect, paused native trip, media restore | No universal service recovery orchestrator or field failure matrix. |
| A59 | Redacted diagnostics | I | intelligence/support-report.js allowlist | No location/IDs/tokens/finance in report. |
| A60 | Explicit support preview/copy | I | cockpit-health.js parked preview; AppCore switch (audit fix) | No upload; clipboard/device test pending. |
| A61 | Permission center | P | Existing native/browser location and notification checks | Bluetooth/storage/background permission remediation incomplete. |
| A62 | Storage status | P | Android storageSummary/appStorageStats reused (audit fix); origin quota | No global device disk claim; native test needed. |
| A63 | Safe cleanup | P | Existing package removal/asset owners; no automatic deletion | Unified preview of reclaimable verified temp files and safe cleanup not implemented. |
| A64 | Local/Drive sync | P | google-drive-session.js, data-services.js, parking-log.js | Existing safeguards, unified status and conflict acceptance not verified. |
| A65 | Session recovery | P | Native trip pauses and media-session-restore.js inert restore | No complete cross-service recovery, navigation and UI field tests needed. |
| A66 | Maintenance and suggestion center | P | Local assistant, schedule outlook, checkup | No comprehensive maintenance toolbox or all-service recommendation center. |

### 67–68: Smart assistant

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A67 | Local assistant | P | cockpit-health.js fixed suggestions, no remote AI | Limited vocabulary and source channels. |
| A68 | Voice and broader commands | P | Existing guidance/audio owners; local assistant has no voice action interface | Optional voice support and safe command contract not implemented/verified. |

### 69–75: Integration

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A69 | AppCore privacy and management | P | appcore-management.js public GET no user payload; local assistant obeys switch | No new AppCore endpoint; end-to-end update/management regression needed. |
| A70 | Drive Mode integration | P | Existing panel, trip/speed/health and automation | Final cockpit card/visual acceptance outstanding. |
| A71 | AutoHome integration | P | Existing card layout, parking scope, adaptive standby | Final launcher cards and Android HOME test outstanding. |
| A72 | Vehicle Health integration | P | diagnostics and OBD owner; alert categories | Full integrated health workflow needs field validation. |
| A73 | Media integration | P | Existing inert restore and prayer reminder owners | No full cross-service notification/media regression. |
| A74 | Design Studio integration | B | Phase 07 at b8563c83, independently diverged | Do not merge or overwrite design work; agreed integration required. |
| A75 | Unified settings | P | Existing theme/automation/checkup controls | No unified cross-surface settings/permission navigation. |

### 76–77: Privacy and efficiency

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A76 | Privacy and opt-out | P | Opt-in automation/parking sync, bounded logs, redaction | Full data-flow/retention audit and persistent deletion verification pending. |
| A77 | Resource efficiency | P | Existing owners reused, foreground timers, bounded state | No measured resource regression or full duplicate-listener audit. |

### 78–80: Testing

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A78 | Simulation and unit tests | P | Phase08 fixtures, earlier CI; direct checks from current source | Run whole current-head Node suite and record actual results. |
| A79 | Regression and Android hardware | B | Last full suite failure on 9f0d7315; focused fix verified, later heads skipped CI | Full Web/Android/browser suite and real device matrix required. |
| A80 | Simultaneous driving/service scenarios | B | No actual road/hardware evidence at current head | Test GPS/OBD/media/nav/trip/permissions/lifecycle with real equipment. |

### 81–86: Acceptance and release

| Audit ID | Requirement area | Status | Code evidence / limitation | Remaining gate |
|---|---|---|---|---|
| A81 | Actual screenshots | B | No Phase 08 Arabic/English landscape/portrait day/night capture | Obtain actual integrated screenshots, not mockups. |
| A82 | Performance and size measurements | B | No current-head CPU/GPU/RAM/battery/FPS/jank/APK/startup dataset | Measure before/after and combined load; native counters not equivalent to benchmarking. |
| A83 | Acceptance gate | B | Code scope not final certification; real-device and regression blockers | Do not claim complete or begin final release. |
| A84 | Identity, signing, data and CI constraints | P | No version bump/schema migration/signing change in audit; skip ci | Verify actual signed upgrade, installed identity, preserved data and AppCore. |
| A85 | 46 deliverables | B | Checkpoint docs and fixtures available, exact original deliverable list not retrievable; no signed candidate | Reconcile original checklist and produce remaining measurements, screenshot, APK/release artifacts only with approval. |
| A86 | Real value and remaining phase09 handoff | P | Working narrow functions plus documented limitations | Finalize gaps by dependency, then acceptance; no invented completion percentage. |

## Prioritized closure backlog

**Before integration, code work:** native trip metadata and compatible journal categories/notes/export; conservative automatic parking only after explicit opt-in and validated parking evidence; central context and event adapter contracts; unified provenance for per-trip fuel and expenses; wider rules/notifications with safe consent; permission guidance and storage cleanup restricted to known temporary artifacts; broader actual service status and safe recovery; safe Wi-Fi/OBD connection policy; adaptive brightness/thermal only if supported by verified native API. Do not create new duplicate engines or infer vehicle identity, road limits or driver scoring.

**Dependency-bound:** source/licensing for road speed limits/POIs, real Android GPS/OBD/USB/BLE/Wi-Fi and permissions, original MyCar reference runtime behavior, Phase 06 latest fixes and Phase 07 approved themes/layout integration, native safe actions and OS lifecycle constraints. No forced merges.

**Acceptance:** last isolated run 49108990200 succeeded; last full Web run 49108990201 failed due to CustomEvent absence in legacy fixture (addressed in c1d65e94; targeted scenario passed, complete regression not rerun). Later heads have intentionally skipped CI. Run one consolidated current-head suite after code closure, then Android/browser/physical-device matrix, actual screenshots, performance baseline, upgrade/data preservation, signing and authorized APK/AppCore candidate. No new Actions runs, Work, Codex, merge, APK build or release during audit.

**Decision:** Phase 08 is not closed. This register prevents duplicate implementations and identifies concrete code gaps separately from blocked acceptance. Phase 09 remains gated.

## Implementation checkpoint — 2026-12-13, through 20ee5049

The preceding 86-check register is a historical baseline, not a current completion count. Subsequent branch work includes actual scoped trip metadata and CSV, local parking notes and photos, opt-in parking after verified manual finish, notification retention, native health/permissions, known partial-map cleanup, sample-matched and streaming fuel evidence, native GPS review recovery, local bilingual assistant with optional on-device recognition, AutoHome standby brightness and adaptive economy, native guidance audio coordination, interrupted finish history recovery, one-trip arrival-based automatic finish, and local reviewed automation actions. These are implementation observations, not release acceptance.

Recent checkpoints:
- `a010799`: local-only parking photos, scoped journal association, no Drive photo upload.
- `d61f0f4`: per-trip arrival finish, five-minute stationary GPS evidence plus cancellation period; native same-trip and fresh-fix guards. Manual finish remains available.
- `21fd957`: allowlisted same-page review actions from the automation notice center. No arbitrary command execution or unattended service changes.
- `20ee5049`: optional foreground Drive Mode live OBD fuel integration using valid PID 5E and speed 0D pairs, bounded intervals and per-trip durable aggregate. Estimates cover observed samples only; no extrapolation or summing with manual captures.
- This checkpoint also drains pending fuel samples after a pending write at session end, strips non-contract aggregate properties and invalidates late results on reopened summary panels. Cache revision 254; application version remains 1.1.7.

Targeted JS checks at the three immediately preceding commits: 2/2 arrival-finish cases (11 assertions), 1/1 review-actions case (16 assertions), 2/2 streaming fuel cases (17 assertions). These are isolated JavaScript checks, not full Node, Chromium, Java or device validation.

Remaining implementation and acceptance: confirm actual WebView and Android behaviors (particularly trip finish/stop recovery, GPS/OBD association, audio lifecycle, photo storage and speech capability); continuous background fuel coverage is not implemented; wider automation actions and safe recovery for other services, unified settings, physical adapter identity for non-Bluetooth transports, route limits/licensed POI data, cross-service/Drive backup and conflict behavior, full performance controls and measurements remain open. Do not invent missing evidence, force integration with Phase 07, change application identity/signing, or release an APK. Run existing applicable branch CI on the consolidated head; no successful full suite is asserted here. Phase 08 and Phase 09 acceptance remain gated.
