# Smart Diagnostics & Service

Development branch only. No production rollout, signed APK, vehicle I/O or GitHub Actions run was used to deliver this source batch.

## What changed

- The standalone bilingual diagnostics center keeps connection and the active vehicle visible, presents an offline catalog without opening a transport, and has dedicated reports, comparison and saved coverage. The cockpit is still the live entry point, using the existing transport/session, active vehicle and speed arbitration. Setup and advanced probing stay parked-only; no changes were made to the fuel pump, seven-segment display, navigation or AppCore.
- The existing 9,533 English definitions remain local. This batch adds 95 curated Arabic titles and 29 bilingual detail entries from pinned OBDex data. English fallback is explicit. See [source, licenses, counts and exact regeneration](OBDEX-OFFLINE-REFERENCE.md). No manufacturer data or paid API is bundled.
- A response, an empty valid code list, a timeout and an untested capability are different states. Saved capability observations are local to the vehicle and adapter. The adapter key is a local salted hash of the connection endpoint/device handle, not a raw address in the report. Changed device handles may produce a new profile; an observed standard code or PID does not establish access to any manufacturer-specific module.
- The current health summary is evidence-based triage of existing DTC, MIL, readiness and freeze frame results, not a whole-car percentage or a parts diagnosis. Only real read results drive status. Report comparisons label codes not seen again without implying that a repair succeeded. Important observed changes receive short local visual notices; the batch does not claim vehicle-specific coolant, voltage or fuel trim warning thresholds or verified audible alerts.
- Each vehicle retains up to 20 reports. Arabic or English PDF is generated locally, with on-device Arabic text shaping; it does not include VIN or raw adapter address. Android uses the existing private-cache chooser bridge, not an unverified blob download, and opening the chooser does not prove the selected destination saved the file. A passphrase-encrypted export can be previewed and merged for the same vehicle without overwriting matching local reports. Reports and capabilities are not pushed into background Drive synchronization.
- A dated maintenance follow-up may be added to the existing Garage plan only after confirmation; it stores the inspection reference, adds no expense or odometer event, does not mark an inspection as repaired, and does not change any factory interval.

## Compatibility and verification

| Surface or operation | Implemented behavior | Verification boundary |
|---|---|---|
| Offline catalog and reports | Web/Android same-origin local assets; no adapter needed | Desktop/mobile Chromium; Android APK not built in this batch |
| Android Wi-Fi TCP, Bluetooth Classic (SPP), supported BLE UART, USB serial/OTG | Existing native plugins. No browser hardware claim. | Synthetic adapter/bridge fixtures; actual phone, screen and cable combinations remain untested |
| Service 01 | Current data, advertised/observed PIDs and monitor readiness | Mock protocol fixtures; optional standardized fuel trims, fuel pressure, timing and conventional O2 voltage only when reported |
| Service 02, 03, 07, 0A | Stored/pending/permanent DTCs and supported freeze-frame values | Positive, empty, partial and timeout data separated. Real OEM/vehicle coverage must be measured |
| Service 05 | Not probed | Compatibility and interpretation on legacy vehicles not verified |
| Service 06 | Parked read-only test-ID support page; **not** monitor-test evaluation | Valid response shape required; no invented thresholds or pass/fail values |
| Service 09 | Parked support probe, then optional separately confirmed VIN for one exact, documented ELM327 CAN response | No VIN for ambiguous, incomplete/legacy responses. Display is temporary; never saved/shared |
| Service 04 (clear) | **Disabled at every Android bridge**, including callers passing the old confirmation flag | Existing code did not prove fresh independent stationary + engine-off status, snapshot retention or unknown-result recovery. No ECU write is exposed |
| ABS/SRS/BCM/TPMS and OEM services | Not activated by generic code definitions | Manufacturer/license/adapter evidence required before each read-only vehicle pack |

References: [Snap-on service-mode documentation](https://www.snapon.com/DiagnosticsManuals/Help/OBDII/Content/Common/Help%20Topics/OBD/OBDII%20Service%20Modes.htm), [ELM327 datasheet](https://www.elmelectronics.com/wp-content/uploads/2020/05/ELM327DSL.pdf), [python-OBD command reference](https://github.com/brendan-w/python-OBD/blob/master/obd/commands.py) (reference only, no source code bundled).

## Remaining before wider release

Validate each physical transport, multiple ECU response variants, screen and adapter lifecycle, and the Android file chooser with real devices. Confirm vehicle-specific diagnostic and warning thresholds with documented independent evidence before adding them. Implement and prove Mode 04 only with independently fresh speed and engine state, explicit confirmation and durable pre-clear evidence; no repeat on ambiguous replies. Manufacturer data and transport coverage must be verified separately; the generic database is not such verification. No production AppCore action is included.
