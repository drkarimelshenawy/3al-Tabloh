# Post GARAJ 5 checkpoint

- Branch: `feat/post-garaj-5-20261128`
- Baseline: `950d88414d41711264c487554c28a12645a44973`
- Version: `1.0.4.1` (`1000401`)
- Application ID / namespace: `com.altabloh.app`
- AppCore project: `altabloh`

## Implemented

- Restored the refuel page to the shared application shell without changing the protected pump subtree, digital price display, calculations, odometer validation, or quick increments.
- Added a refuel structural and atomic-persistence regression contract.
- Added safe-area, sticky header/navigation, iframe, focus, theme-accent, contrast, and compact shared UI rules.
- Added a five-step first-vehicle flow while retaining the existing catalog bridges, optional fields, photo handling, and storage API.
- Added an independent notification/reminder settings route with lead-day presets, diagnostics, permission state, optional test notification, and existing scheduler integration.
- Restricted Cockpit iframe native OBD discovery to the same-origin parent and the existing read-only plugin allow-list.
- Added functional contracts for the vehicle wizard and restricted OBD bridge.
- Updated the service-worker cache and package version.
- Added a one-pass Termux release script; it does not print or commit signing secrets.

## Protected refuel baseline

See `docs/POST-GARAJ-5-PROTECTED-REFUEL.md`. The final CSS additions intentionally contain no selector for `.rf-machine`, `.rf-display`, `.rf-digits`, `.rf-entry`, or `.rf-results`.

## Verification performed

- JavaScript syntax check of the combined app parts.
- JavaScript syntax checks of both OBD controllers.
- JavaScript syntax check of the protected-refuel test.
- GitHub comparison confirms the branch is strictly ahead of the supplied baseline and not behind it.
- The protection test initially exposed a stale assertion; it was corrected to validate the real `saveFuel` atomic transaction contract.

## Final release verification

Run once on the signing Termux environment:

```bash
bash scripts/post-garaj5-termux-release.sh
```

The script runs build, syntax checks, the complete Node test set (including protection contracts), catalog coverage, page preparation, Capacitor/native bundle checks, Android injection/configuration checks, Gradle build/lint, signing, signer digest verification, package/version verification, and APK SHA-256 generation.

Hardware-only checks remain explicit: real ELM327 over Wi-Fi/Classic/BLE/USB, Android background scheduling timing/reboot behavior, camera capture, GPS, and physical-device insets/keyboard behavior. These cannot be reported as passed without the corresponding device and adapter.
