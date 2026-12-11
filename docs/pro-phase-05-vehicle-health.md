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
