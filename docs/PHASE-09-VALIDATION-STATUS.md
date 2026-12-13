# Phase 09: stabilization and acceptance status

This is evidence for the review candidate, not an approval to release. App ID `com.altabloh.app` and app version remain unchanged. Qibla direction is out of scope by owner decision; prayer times and audio remain in scope.

## Verified before field acceptance

| Workstream | Evidence | What it does not prove |
|---|---|---|
| Navigation and recording | Chromium replay kept a single location watcher and recovered the original map after GPS and tile failures. The native trip-fix window passed with the JDK compiler. | Native route quality, sustained combined load, or road performance. |
| Packaging and offline | Shared web/Android asset tests pass, and the app entry JS remains under its unraised size ceiling. Content Center tests cover bad downloads, offline reuse, and vehicle scope. | APK size, installed size, or a signed upgrade. |
| Drive Mode, AutoHome, and Studio | Chromium covers direct card switching, portrait map space, palette persistence, and standby controls. | Android WebView responsiveness and actual launcher/HOME behavior. |
| Vehicle Health and OBD | Tests cover incomplete scan evidence, verified MIL transitions, stopping capture, per-vehicle isolation, and notification deduplication before both save and publish. No vehicle commands were sent. | Real adapter support or a complete scan on any vehicle. |
| Media | Chromium tested local audio controls. The native media contract and code-level regression are separate from USB, headset, call and navigation-audio acceptance. | Android audio routing, hardware buttons or station rights. Returning to a saved playback position also requires fresh stationary speed evidence and an explicit tap; it never starts playback. |
| Backup, sync, AppCore | The actual backup UI round-tripped Road layout and saved Studio palette between clean browser profiles. A synthetic Drive sync checks full rescue copies and labels records-only journals. AppCore management and download were exercised using fixtures. | An authenticated Google Drive operation, real AppCore delivery, or signed installation. |

These checks do not cover every requirement in the original eight briefs. Do not compute a completion percentage by dividing test counts or treating historical audit rows as current.

## Vehicle switch isolation

The local inbox drops prior vehicle and trip notices on a Garage selection change. GPS, connectivity and battery notices remain on the device under their existing opt-in and expiry rules. No vehicle identifiers or notice history are sent to Drive or AppCore by this change.

## Final acceptance, after code stabilization

1. Pin the specific candidate commit and approved test build. Record device, Android version, package ID, signer and SHA-256. Upgrade in place; an uninstall/reinstall is not a migration test.
2. Protect real records with a separate verified backup. Use a disposable test profile and account for the actual Google Drive backup and restore. Compare records and settings, including Road layout and saved Studio design. Exercise cancellation independently.
3. On compatible equipment, verify Android navigation, read-only OBD, audio/USB and trip recording together. Use a parked/simulated setup where possible. Check resume, permission loss, source removal, and vehicle switching without inducing faults or changing vehicle settings.
4. Check actual update discovery and installation separately. No production release, signing change, or Main merge without approval.

No hardware, live Google Drive or live AppCore result is asserted here.

## Original Phase 08 scope checked during stabilization

- §09–11: the supported Android HOME choice remains opt-in. Garage recognition uses fresh unique Classic/BLE bindings, does not trust a Bluetooth name, and does not silently switch vehicles. This does not establish VIN recognition, every automatic trigger, or a background Android launch.
- §14: temporary-stop and arrival gates do not treat loss of a GPS sample as proof the trip ended. The code and fixtures cover resumption and explicit finish; the city/traffic field scenarios in §80 remain pending.
- §48: disabling automation, changing rules, or resetting context while an operation is pending drops the stale result and prevents subsequent old-context rules from running. This does not attempt to undo a handler already in progress. Production handlers provide local suggestions, not automatic native commands.
- §58 and §64: the app uses its existing recovery owners. Navigation replay, manual media bookmark recovery and interrupted trips have scoped checks. Trip destination hints expire, and navigation completion clears the hint for the next trip without altering past trips. A universal recovery path for all services, and real hardware or cloud recovery, have not been established.

## Local database upgrade check

`node tests/phase09-legacy-database-browser.cjs` seeds existing v5 and v6 IndexedDB stores before loading the staged app. On the v5 upgrade, missing vehicle indexes are created without replacing rows. An existing v6 database with a missing index can still update odometer readings and document links within the selected vehicle. The fixture verifies that another car, the selected vehicle, and existing settings are preserved. This is browser evidence for database compatibility, not an APK upgrade or signer check.

## Offline maps during data restore

Full restore replaces portable records, not the routing packs already installed on the destination device. The application excludes these device-owned packs from export and ignores map-pack entries from imported backups. An end-to-end browser check exports from one profile, imports into a fresh profile that has a different local map pack, and verifies the destination pack, restored Road layout and saved Studio palette.
