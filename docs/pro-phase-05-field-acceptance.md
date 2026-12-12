# Phase 05 — field acceptance

All rows below are **NOT RUN on Android/hardware**. Record source commit and APK build/hash, phone/Android version, display orientation/language, adapter model/firmware/transport, vehicle make/model/year, confirmed protocol and result (PASS, FAIL, NOT RUN or UNSUPPORTED with evidence). Redact VIN, endpoints and IDs. Test parked in a safe setting; use isolated fixtures for movement, partial responses and disconnects. Do not induce faults, deflate tires, clear codes, activate actuators or otherwise write to vehicle systems. Use only the implementation's existing read-only commands.

| Area | Pass criterion |
| --- | --- |
| Engine, battery and fuel | Real supported values and units match the comparison instrument. Distinguish real zero, missing and stale. Module voltage is not a battery-health diagnosis. Computed L/100 km is clearly labeled and absent if timing, speed or fuel-flow evidence fails. |
| Current scan | DTC categories and originating controller only when verified. Partial Readiness doesn't imply MIL OFF. Conflicting or truncated Freeze Frame isn't shown as a value. Mode 06 advertised identifiers aren't pass/fail results. Mode 04 stays disabled. |
| Transmission | Generic hardware must not imply gear or fluid-temperature support. A new mapping requires documented vehicle/profile/protocol and independent same-setup validation. No source has been approved for telemetry yet. |
| TPMS | No generic adapter support is claimed. Before enabling, identify a documented receiver, confirm units, tire position, freshness and disconnect behavior against a trusted pressure reference without inducing low pressure. No supported combination marked verified yet. |
| Alerts | Replay MIL changes, distinct and partial code sets, connection re-established before disconnect timer, and a different vehicle. No false new-code notice, impression of repair, stale notice or private payload in the banner. |
| Drive Mode and AutoHome | Connect once; navigate between Garage diagnostics, Drive Mode and AutoHome; return, background, disconnect and switch vehicle. Ensure correct vehicle, no competing session and honest display of any reconnection or lost sample. |
| Reporting and upgrade | Upgrade in place from authorized signed baseline. Preserve existing history, selected vehicle and settings. Test partially recorded older reports, encrypted export/import, privacy-limited UTF-8 CSV and readable Arabic/English PDF via the Android chooser. Don't report successful sharing until the Android flow is exercised. |
| Live recording and CSV | Start/stop while parked; verify filter, duplicate and stale rejection, actual zero, 1,000-sample stop, no mixing across vehicles, no background capture and no automatic share. Test native chooser, cancellation and cache cleanup on device. Compare covered-interval fuel estimate with independent measurements; no claim of complete trip consumption. |
| Protocol and Mode 06 | Verify reported ATDPN against actual known protocols; on non-CAN no Mode 06 results request. For supported CAN, verify page continuation, exact MID selection, multi-record response, incomplete result handling, and no unsupported or automatic monitor reads. Raw words only; no pass/fail or scaling claims until separately validated. Confirm Mode 04 remains disabled on all native bridges. |

Log each actually supported transport separately (Wi-Fi, Classic, BLE and USB where compatible hardware is available). A fixture result or one vehicle is not proof of general compatibility.

## Consolidated source check — 2026-12-12

On Phase 05 source `b6e4cbe843d7` plus the cache-metadata fix in this commit: `node --test tests/*obd*.test.cjs tests/*diagnost*.test.cjs` passed 154 test cases (fixtures/source assertions, not hardware). `npm run qa:drive:syntax`, `npm run build` and `npm run verify:bundle` passed. The generated application bundle and service-worker file matched the baseline Git blob hashes after aligning `package.json` with the committed cache revision. Without the fix the version generator could rewind cache revision 188 to 179, and the bundle verification would refuse the mismatch. The new regression tests check the package/worker contract and exact precached OBD script URLs in both entry pages.

No signed APK, native Gradle build, browser offline first-load, Android upgrade, or adapter/vehicle validation was performed in this pass. The field matrix above remains open.

## Whole-app Node regression triage — 2026-12-12

Ran the complete `npm test` command (198 test files) in a scratch staging of the tracked textual source, based on `40855c1b0863`. Baseline: 906 passed, 29 failed, 14 skipped. After updating six stale test fixtures/assertions: **912 passed, 23 failed, 14 skipped**. The six changes align earlier tests with the Content Center page required in the Android fixture, the retired browser map bundle policy, semantic release naming, structured Egyptian-Arabic turn instructions, and exact cockpit cache URLs. There are no runtime source changes in this incident. Several remaining cases need exact PNG/WebP/SVG assets or offline package chunks not present in the scratch staging; other source assertions (gauge count, cockpit controls, map opt-in, About) still need individual review. Do not call this a green regression. This was not a Gradle or signed APK build or an Android/vehicle run.
