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
