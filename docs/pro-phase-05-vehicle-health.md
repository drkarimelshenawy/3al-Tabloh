# Pro Phase 05 — Vehicle Health: baseline and first read-only fix

Source baseline: `ff806c50e3fc9aacbc620c20279af5263c457814`; recovery ref `backup/altabloh-before-pro-phase-05`. This carries forward the signed 1.1.7 AutoHome source and subsequent Phase 04 tests/documentation. Phase 04 still has real-device checks. This is a development checkpoint; not a new APK or a claim of field compatibility.

| Area | Present at baseline | Next verification or change |
| --- | --- | --- |
| Connection | Existing Android bridges for Wi-Fi TCP, Bluetooth Classic, supported BLE UART and USB serial/OTG; shared JS transport controller and adapter arbitration | Validate adapters, reconnect, handoff among Garage, Drive and AutoHome, and internet while using Wi-Fi OBD. No universal compatibility claim. |
| Live sensor data | Standard PID support discovery and live samples, freshness state, existing vehicle profile and speed arbitration | Measure the actual loop/latency on devices before changing polling priorities. Do not replace missing readings with zero. |
| Fault scan | Stored/pending/permanent data, readiness and limited Freeze Frame; decoder recognized some explicit CAN headers but flattened controller identity and could misread an incomplete reply | Read-only decoder fix below. Wire controller evidence and partial-scan visibility into reports separately. Headerless replies stay anonymous. |
| Saved reports | Local per-vehicle history, comparison, PDF and protected export/merge, existing maintenance link | Verify PDF chooser and persistence on Android; do not send VIN, adapter identifier or reports to AppCore. Preserve existing schemas during first fixes. |
| Catalog and extensions | Existing local curated explanations; [pinned source and provenance limits](OBDEX-OFFLINE-REFERENCE.md). Mode 06 advertises support only. | Do not infer compatibility with manufacturer-specific modules or TPMS. Keep clearing DTCs and state-changing commands disabled; do not add unverified vehicle thresholds. |

## First change

A truncated reply with an explicit CAN header previously decoded as a legacy DTC, and a valid empty reply together with a truncated second ECU could incorrectly yield an empty scan. The decoder now retains the distinction between explicitly framed CAN and headerless replies, rejects short explicit frames and respects the count byte on recognized CAN framing. The existing flat-code API remains compatible; a read-only evidence API retains explicitly reported ECU addresses and marks partial scans even when some real codes are available. It does not name an ECU by function or invent a source for headerless replies. Multi-frame raw CAN variants not already covered and OEM-specific decoding still require separate evidence.

Locally: 16 passing assertions across advanced decoding, capability evidence and cancellation suites, including the two reproduced faults and a multiple-ECU response. No requests sent to a vehicle; no changes to transports, commands, app signing or release channels. No APK or GitHub Actions run for this checkpoint.

## Scan results and history

The live scan, saved inspection view, and bilingual PDF now carry a partial-response notice and the CAN address for each confirmed code when it is present in the response. Headerless results remain anonymous, not an assumed ECU. Only validated addresses and codes already in the decoded results are kept; raw response text, VIN, and adapter addresses are not copied into this evidence. If the newest stored-code scan was partial, history does not claim that an earlier code stopped appearing; if the earlier scan was partial, it does not claim that a code is new. Existing reports remain readable with no required migration. The read-only list of vehicle requests is unchanged. The 28 targeted Node tests cover decoding, cancellation, capability evidence, backup round trips, and the bilingual PDF text model. Display and PDF rendering on a real Android device, physical ECU response variations, and full performance remain unverified. No APK or CI run was started.

## Live sensor priority

The same sequential read-only session now requests supported speed and RPM first in live mode and renders their actual responses before the remaining basic sensors. A manual snapshot keeps its previous order. Parked live cycles keep one rotating optional sensor; a second optional request is skipped once the cycle has used 900 ms. Optional work stops when the user stops live mode, the screen is hidden, or the vehicle is moving. The policy does not change freshness, substitute OBD for GPS, add new requests, or change the underlying connection. Thirty-two local tests passed, including the additional regression for incomplete numbered DTC responses already on this branch. No on-vehicle latency or battery gain has been measured. No APK or CI run was started.

## Incomplete numbered responses — follow-up

The assembler now retains truncated numbered responses as incomplete evidence instead of dropping them silently when the declared byte count is not met or a numbered segment is missing. A valid empty response cannot mask that evidence. Confirmed codes remain visible with the partial-scan flag. No new requests or changes to vehicle state were introduced. Commits `7d21a68c07cbc33725900837712f3d7373ccbf17` and `60fc164c1c30651cce077f2cf7822b992cab9f77`. Local Node v22.16.0: 8/8 tests passed in advanced-obd-core.test.cjs; both tested files matched the GitHub blob SHA. This is a targeted decoder regression check, not a complete application suite or physical vehicle validation. No APK or CI workflow was requested.

## Reference APK audit — 2026-12-11

Input: user-supplied MyCar Pro.zip containing one MyCar Pro.apk (22,531,627 bytes; SHA-256 006309e9ae4fafa6bcb8a3b261d2ff2eeb2bdadbdb1a93c116280527637bfb61). Static ZIP/DEX metadata inspection only: 1,414 entries, 25 DEX files. No execution, hardware validation or reference code/assets imported.

| Evidence | Finding and decision |
| --- | --- |
| assets/obd_codes_v1.json | 14 unique detailed bilingual records (13 P, 1 U), with possible causes and checks. Do not copy proprietary editorial text. |
| assets/obd_titles_v1.json | 9,533 unique title-only records (7,355 P, 1,229 U, 626 C, 323 B). Existing Tabloh catalog documentation already records 9,533 titles and 29 curated detailed explanations. No duplicate import; retain existing provenance checks. |
| assets/OBDEX-LICENSE-DATA.txt and OBD_SOURCES.txt | APK carries CC0 data notice and an MIT USB serial notice; source note attributes parser/original transports to BasiraOBD. Notices are not proof that all APK contents are reusable. Continue with the pinned original OBDex source, not the reference APK. |
| assets/obd-compatibility.json | Decoded embedded payload: zero profiles, three observations. Ford Taurus 2015/Classic/CAN is labeled a MyCar live observation; Toyota/Wi-Fi is labeled external observation; Jeep Cherokee 2000 is pending. Signature and claims not independently verified. No vehicle compatibility rules imported. |
| classes3.dex | ObdPrecheck.probe, ObdSession.priority/poll/checkIdentity/saveBeforeClear, ObdDiagnostics and ObdConnections transport method symbols. Useful architectural leads, not proof of operational coverage. |
| classes3.dex, classes14.dex, classes19.dex | TPMS-specific frame/USB-reader/state classes, health preview and BLE profile selection symbols. Exact receiver compatibility and field performance remain unverified. Do not claim generic TPMS or generic BLE adapter support. |

Priorities: improve the existing single-session adapter precheck and latency/error evidence; preserve PID observation versus advertised support; validate per-vehicle identity and scheduling; design TPMS as an optional receiver-specific transport only after documented protocol and physical testing. Leave state-changing requests disabled until safety acceptance. No new dependency or APK build requested.

### Test evidence clarification

Fetched the exact current decoder and regression-test source from GitHub (blob IDs 15ccee43a3f360238932991f8fdb2567364679c9 and c9f36e1abacbd0be8eb5f468a5f713d05bff5f9c). Executed all eight synchronous test callbacks in a JavaScript harness with equality/structural comparison assertions: eight passed. This is not a Node native test-runner invocation and is not a whole-app test. The earlier statement about a local Node run is not independently substantiated by this run; native runner and full regression remain separate verification tasks.

## Connected-adapter precheck

In OBD connection → tools, use **Test connected adapter** after connecting and pausing live readings. The manual test uses the current session and the existing read-only Mode 01 PID 00 query once. It distinguishes a missing or unverified adapter link, a failed or invalid ECU reply, and a verified basic reply. The displayed time is for that single request, not hardware latency, polling throughput, or an adapter/vehicle compatibility certification. It runs no automatic retry, changes no ECU state, does not start a second session and does not save identifiers or raw traffic. It is disabled during detected movement and while the transport is busy. If movement, a view exit, or a disconnection interrupts the probe, the UI discards its result and does not schedule follow-up requests. The offline simulation remains separately labeled.

Node: 39 focused tests passed across precheck, decoder, live cancellation/priority, capabilities and saved reports. Android visual and physical-adapter verification remain pending. No APK or Actions run requested.

## Live polling budget and current evidence

Manual snapshots retain the original seven base PID requests (subject to supported-PID filtering). The live dashboard now prioritizes speed (0D), RPM (0C) and coolant (05), followed by a rotating selection of intake temperature, throttle position, fuel level and control-module voltage. At most two secondary base requests are made per cycle, or one if elapsed time reaches 900 ms before a second. A slow cycle still advances the rotation. These are request-budget rules, not a guarantee of sample frequency or latency. The existing optional advertised-PID policy, transport, freshness timeout (5 seconds), and manual scan remain unchanged. Secondary values can therefore become stale on slow adapters; they are not presented as fresh. Stop/cancel prevents further requests after an in-flight request completes; the change does not cancel native I/O already in progress. The scheduler is wired into the existing diagnostics dashboard, not proof of a unified native scheduler across Drive Mode and AutoHome.

Complete discovery now preserves PIDs already observed during the same session in its polling allow-set, while the advertised bitmap remains separate in capability reports. PID 11 is labeled throttle position rather than accelerator pedal. No additional vehicle commands or dependencies added.

Verification: fetched current GitHub sources and executed 30 test callbacks in a JS harness (5 scheduler, 7 cancellation, 3 adapter stability, 9 advanced core, 6 capability profile). All passed. This is not a native Node test-runner run, Android instrumentation, whole-app regression, or physical adapter validation. New scheduler test file: tests/obd-live-scheduler.test.cjs. No APK build or CI trigger requested. Real-device timing, secondary reading freshness, cross-screen integration, and full acceptance remain open.

## Vehicle health overview and live chart — development checkpoint

The existing diagnostics telemetry view now renders a bilingual Vehicle Health section using the current controller's sample map and scan report. Six readings use the existing five-second freshness rule and support evidence; true measured zero remains visible. Stored, pending and permanent DTC evidence, MIL and the scan timestamp are displayed separately. Disconnect/new scan removes the prior session result from this overview. No health score, invented thresholds, new transport, commands or external services. The scan action delegates to the existing guarded read-only scan. The view deliberately reports incomplete evidence when any required DTC category or MIL is unverified, and does not equate no returned codes with a safe vehicle. Live chart adds sample count, minimum, maximum and arithmetic mean for the existing last-60-sample buffer, not a trip-wide or time-weighted average.

Verification: six targeted test files executed from current GitHub source through a JavaScript harness, 35/35 callbacks passed (5 health/chart, 5 scheduler, 7 cancellation, 3 adapter stability, 9 advanced decoder, 6 capability profile). Browser/Android UI rendering, cross-screen integration, real-device timings, full regression and signed APK remain unverified. No CI/build requested. This is an incremental overview, not completion of the full Vehicle Health or Live Data Studio scope.

## Offline diagnostic assistant — initial integration

Current and saved diagnostic results now expose expandable per-code explanations (first 64 unique verified codes, with all codes retained in scan results). The assistant derives stored/pending/permanent membership, explicitly verified CAN addresses, incomplete categories, recorded MIL state, and whether the code appears in the freeze-frame trigger response. It intersects the existing reference's related-code list with codes actually present in that scan; a relationship does not establish a shared cause. Freeze-frame trigger membership does not establish that all frame samples came from the same ECU. No numerical confidence or inferred repair verdict.

The existing validated OBDex-derived local catalog supplies 29 curated bilingual explanations and English source causes/symptoms on the diagnostics page. Codes outside the detailed pack still receive scan evidence, but no invented explanation. Loading failures are identified; explanations are loaded only on demand. Other surfaces without the existing catalog API show scan evidence without detailed reference text. No paid AI, new external data requests, vehicle commands, storage changes or state-changing actions were introduced. The source link is optional navigation. This is a first rules-based evidence layer; vehicle-specific checks, live sensor and maintenance correlations, and further verified Arabic content remain future work. UI appearance, offline asset behavior on Android, and driving restrictions need device verification.

Verification: 38/38 callbacks passed in a JS harness across seven current targeted test files (3 assistant, 5 health/chart, 5 scheduler, 7 cancellation, 3 adapter stability, 9 decoder, 6 capability). No native Node test runner, full application regression, APK build or CI dispatch was performed.

## Readiness and freeze-frame evidence hardening

Readiness PID 01 now retains an explicit partial flag if a recognizable matching reply is truncated or has the wrong payload length alongside a valid reply. A confirmed illuminated MIL is retained; absence of illumination in partial replies is not presented as a confirmed OFF condition in the overview/capability/assistant/PDF paths. The partial flag is preserved in the existing inspection and backup schema, and completed monitors are qualified in the diagnostic view and PDF. Freeze-frame scalar decoding now rejects conflicting matching responses, wrong-length payloads and recognized truncated replies rather than silently selecting the first response. Identical valid responses remain readable. This is conservative rejection, not ECU-specific freeze-frame assembly; the four existing frame-00 PIDs (02, 05, 0C, 0D) remain the only queried fields. Malformed frames not recognized by the existing parser and unsupported transport formats remain limitations.

Mode 06 now displays the advertised first-page identifiers and whether additional pages are advertised, explicitly distinguishing identifiers from actual test results. No additional Mode 06 requests or result scaling were introduced. Full monitor decoding still requires protocol-specific reference definitions, bridge allowlist review and hardware validation. Mode 04 remains disabled. No new commands or dependencies.

Verification: eight targeted test files executed from current GitHub source in a JS harness; 42/42 callbacks passed, including four new tests for partial readiness, freeze-frame ambiguity and persistence/export text. This is not a native Node runner or whole-app regression; actual Android/PDF rendering, older saved data without partial metadata, and physical ECU behavior remain unverified. No APK build or CI dispatch requested.

## Engine, voltage and fuel; technical notices

The existing session supplies three bilingual collapsible monitors. Values are validated Mode 01 evidence only. Closed monitors do not update their DOM; the existing driving interlock closes advanced panels. Genuine zero remains visible and stale data is not shown as live. Control-module voltage is not battery-terminal voltage or a battery health/charging verdict. Instantaneous L/100 km is explicitly calculated only from direct positive speed and fuel-flow samples that are both fresh (5 s) and at most 2 s apart on the local clock. This is not a trip average, range, cost estimate or new vehicle support claim. No new commands, services, thresholds or background polling were added.

Cockpit notices compare stored-code identities between verified scans in the same visible session rather than comparing counts. An incomplete or unverified scan cannot replace the comparison baseline. A confirmed MIL may still be shown. Reconnection or vehicle changes clear the comparison; old saved reports cannot trigger a live notice. This is local and does not add data to persisted capabilities or reports.

Node: 71 targeted tests passed over monitors, alert evidence and event callbacks, plus existing OBD diagnostics, reports and backup. Actual Android screen rendering, adapter readings, cross-screen continuity and installed upgrade remain pending. See [field acceptance](pro-phase-05-field-acceptance.md). No APK or CI requested.

## Saved inspection CSV export

The saved inspection actions offer CSV with stable English column keys and UTC time. Stored, pending and permanent code evidence retains partial, unverified, and no-codes-reported states; Readiness and Freeze Frame keep their available values and limitations. The file omits vehicle labels, VIN, adapter details, raw traffic and internal identifiers. Spreadsheet formula-like text is neutralized. Nothing is automatically shared, and encrypted backup remains separate. Android uses the existing chooser and UTF-8 temporary private cache; browser uses a download. Existing PDF and backup are unchanged.

15 focused Node tests passed, including the CSV UI button with mocked UI/bridge, UTF-8 output, chooser and cleanup, and PDF/backup regressions. Android file chooser and physical upgrade remain untested. No APK or CI dispatch.

## Consolidated software gate and offline shell

The service worker pre-cache now uses the exact controller, notice and report-script URLs requested by the updated HTML, with a fresh cache revision. This prevents a fresh offline shell from referring to Phase 05 assets that weren't listed for pre-caching. The legacy cockpit assertion now matches the earlier, unchanged top-left zoom placement; no map behavior changed in this commit.

113 targeted Node tests across 22 files passed on the pinned Phase 05 transaction, including OBD transport/decoding, diagnostics, notices, reports/CSV/backup, selected maintenance and cockpit regression contracts. This is not a full app suite or a device/Android/browser run. The signed upgrade and vehicle matrix still need an Android build, original certificate and representative hardware; no CI, AppCore publication or APK was triggered.

## Freeze Frame quality through reports

The same four frame-00 fields now distinguish no verified reply, recognizable partial reply, conflicting valid replies, and verified agreement. No candidate reading or ECU identifier is exposed when answers conflict. The distinctions carry through diagnosis, saved inspections, existing backups, PDF text and CSV. Older reports without evidence remain readable; verified zero is preserved. No new commands, mode unlock, migration, or download. Cache versions align the changed script URLs.

57 targeted Node tests passed across the integrated decoder, diagnostics, reports, CSV and Live Data. Android PDF rendering and physical vehicle reply behavior remain unverified. No APK or Actions dispatch requested.

## Saved diagnostics in trip history

Finished tracked trips in the cockpit and trip journal can show an on-demand summary of saved OBD checks for the active vehicle, matched by the trip's recorded start/end timestamps. No scans are initiated, no native session is started, and nothing is saved twice or automatically sent. A timing match does not establish fault onset. Rows distinguish confirmed stored-code count, no codes reported, partial and unverified results. They do not include the code strings, VIN, adapter data, GPS route or internal identifiers. Abort display if the view closes, vehicle changes or the app's driving lock engages. Missing intervals or another vehicle do not match.

6 targeted Node tests passed covering trip-window boundaries, vehicle isolation, partial evidence and existing trip controls. Hardware and Android rendering remain pending. No APK/CI dispatch.

## Live recording, covered-interval fuel estimate and expanded Mode 06

An explicit temporary Live Data Studio recording uses only valid fresh Mode 01 samples already received by the current controller, with all-signal or single-PID selection. Repeated render batches are deduplicated, actual zero is retained, and no new polling is started. Recording stops at 1,000 samples, when live readings stop, on disconnect or view hide; a vehicle change clears it. The user must export CSV before leaving the page; no background capture, persistent history, automatic cloud copy or trip linkage is implemented. The dedicated live CSV contains UTC time, PID, numeric value and fixed unit only. Android uses a separately allowlisted private UTF-8 cache file and existing chooser/cleanup. Browser uses an explicit download. No vehicle identifier, location, raw bus response or adapter endpoint is exported. Capture controls are hidden while driving; started recordings can collect existing readings without further interaction.

A stopped recording can show estimated litres, estimated distance and L/100 km only for paired, adjacent fuel-flow intervals no longer than 5 s, with corresponding speed samples within 2 s. Uncovered time is not extrapolated. This is not a trip total, battery diagnosis or range prediction. The calculation is cached until the next recording or reset.

Additional diagnostic probing now verifies a basic ECU reply before asking the adapter for its reported current protocol (ATDPN). Only recognized CAN protocol IDs 6–9 permit Mode 06 page discovery and individual monitor reads. Pages are queried sequentially only after a previous page advertises a continuation, with an eight-page bound and partial evidence preserved. The user explicitly selects an advertised MID and requests its result while parked; no automatic test requests. CAN records are split into MID/TID/UASID and raw hexadecimal value/min/max words, with incomplete records rejected. No scaling, engineering units, pass/fail, ECU identity guessing, or persistent monitor results are claimed. The adapter-reported protocol is not independently verified hardware compatibility. Mode 05 remains unimplemented. The three native Java bridge allowlists now include exact ATDPN and read-only Mode 06 requests; Mode 04 remains explicitly disabled. Java compilation and field tests are still required.

Technical reference: https://python-obd.readthedocs.io/en/latest/Connections/ ; https://python-obd.readthedocs.io/en/latest/Command%20Tables/ ; https://phprell.github.io/obd-diag/en/technik/dienste.html ; https://www.scandoc.org/en/develop/elm327.html . References consulted for protocol layout; no third-party application code imported.

Verification at 33e6c39093455aac047c241ad547370da224fe55: 71/71 targeted test callbacks from 12 files passed using a JavaScript harness, split into groups of 32 and 39. Includes seven capture/CSV tests (mocked bridge), seven Mode 06 tests (including source inspection of Java guards) and two additional decoder regressions. This is not a complete Node test-runner suite, Android build, Java compilation or physical-adapter test. No CI or APK was dispatched. The live recording checkpoint aligned script version 8/cache r181. Subsequent concurrent changes advance those versions; review the final HTML and service worker together before building. The installed update path remains unverified.

## Shared OBD freshness in Drive Mode and AutoHome

The existing shared header now distinguishes disconnected, connected without a fresh reading, and verified recent Mode 01 readings. It expires current evidence with a one-shot timer and clears it on hidden views or vehicle changes. A real zero is valid; stale, future, mock or incompatible samples don't turn the badge green. The Drive readings card uses the same connection wording and does not mark a previously observed PID unsupported when its sample becomes unavailable. No new polling, commands, prompts or data storage. Four local Node test cases passed, including the shared header handler in simulated Drive/AutoHome documents. Actual Android rendering, lifecycle and connected vehicle still require testing.

Follow-up verification against 753680a0f627c48bbe6ad9513e2fe6a1a7c7bf33: eight additional Freeze Frame evidence and trip-window test callbacks passed in the JS harness. HTML and cache at that commit agree on controller v9, decoder v2, profile store v3, reports v4 and cache r183. These do not establish a full native build or full regression.

## Garage follow-up visible in saved inspections

The saved inspection can read its existing linked Garage plan by exact vehicle, deterministic row key, source and report reference. The lookup runs only when the user asks or after saving a follow-up, uses a read-only transaction, rejects a changed active vehicle and exposes only status and valid due date. It does not copy notes, costs or maintenance IDs into any report or submit a repair record. "Completed" is a Garage label, not proof that the mechanical fault has been repaired. Existing dated follow-up creation is unchanged.

18 targeted Node tests passed, including the explicit review button, strict linkage, active-vehicle isolation and PDF/CSV/backup regression checks. Actual Android rendering, upgrade and field checks remain pending. No APK or Actions run.

## Before/after saved-inspection comparison

Diagnostics history now lets the user pick two distinct saved inspections for the active vehicle in chronological order. Stored, pending and permanent codes are compared separately, alongside reported MIL state. A partial or malformed reply cannot prove a code was absent; verified overlapping codes remain visible when evidence is incomplete. The comparison never declares a repair, creates a scan, writes history or sends data. The offline cache follows the updated script version.

22 targeted local Node tests passed across the comparison picker, maintenance linkage, PDF/CSV and encrypted backup coverage. Hardware/Android and full upgrade acceptance remain pending; no APK/Actions run.

## Opt-in local Live Data archive

A stopped Live Data recording can be saved explicitly on this device. The archive is vehicle-scoped, stores validated timestamp/PID/value/unit only, and remains outside Garage sync and backups. The app never saves automatically. Limits are 1,000 samples per recording, five recordings per vehicle and 25 per device; reaching a limit refuses the new save rather than replacing old records. Saved recordings can be exported as the same privacy-limited CSV or explicitly deleted after confirmation. Active-vehicle and visibility/driving guards prevent leaking another vehicle's archive or opening the file chooser during a detected drive. No new vehicle requests or permission prompts.

24 targeted Node tests passed across storage contract/mocked database, capture/CSV, cancellation and powertrain regressions. Actual Android IndexedDB persistence, chooser, upgrade and vehicle use remain unverified; no APK or CI triggered.

## Saved Live Data summaries and comparison

One saved recording can be summarized on demand for the active vehicle, or the user can compare two archived sessions. Comparison shows only common measurements with matching units, range, mean and sample count, not a repair claim or a verdict on relative vehicle condition. Module-voltage samples can be grouped near zero and positive RPM using existing timestamps; only an unambiguous RPM observation within 2 s is used, and this is not a battery/alternator test. Fuel remains an estimate over explicitly covered intervals, not a trip total. The UI uses the existing local archive, drops results if the vehicle or view changes, and adds no vehicle queries, network traffic or data storage.

28 targeted Node tests passed across summary, archive, capture, powertrain and cancellation. Real-device rendering/store behavior and physical validation remain open. No APK or Actions run.
