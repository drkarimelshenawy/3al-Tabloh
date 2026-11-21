# «ع التابلوه» — development plan

## Non-negotiable rules

- **This repository is 3al-Tabloh**, not the separate Tabloh project.
- The baseline source is v0.9.9.1-RC2, verified against 27 production-served files.
- **No automatic production Firebase deployment** from GitHub commits.
- Preserve IndexedDB schema v6 and existing customer records unless a tested, explicit migration is approved.
- Make changes to the development branch; do not rewrite baseline `main`.
- Never commit actual backups, credentials, private vehicle data or customer data.

## Phase 1 — Web application

1. Fix data-integrity and backup/restore blockers.
2. Fix Drive backup pagination, cleanup privacy and restore usability.
3. Add reproducible validation tests and do real-browser/Android-device QA.
4. Implement further user-approved product and UI features on the **same Web App**.
5. Validate and publish a stable web release only after review.

## Phase 2 — Android and website

- Continue to use the same **web application source** as the core of Android and browser experiences.
- Evaluate **Capacitor** for native Android functionality; actual choice requires testing local data migration and offline behavior.
- Package and test signed APK/AAB for Android phones **and compatible standalone Android car head units**.
- Test adaptive landscape layouts and touch targets on a range of Android head-unit sizes.
- **Android Auto is a separate future feasibility and policy track**, not part of head-unit APK installation.
- Produce a separate public marketing home page for «ع التابلوه» with: Google Play link (once published), direct signed APK download, and **Use Web App** link.
- Never replace the app's live URL or storage origin without a documented data-continuity plan.

## Initial safety patch (development branch only)

- Reject missing backup stores and impossible ISO date values.
- Confirm all backup replacements, including imports initiated from the login screen, and show record totals.
- Enumerate every Drive backup page and verify deletion.
- Allow selection of older Drive restore copies.
- Clear persistent **and in-memory** local telemetry on device-data reset.
- Run `npm run check` and `npm test` on development pushes.

## Release gates still required

- Browser/device tests for IndexedDB atomic restore/rollback and storage quota failures.
- Android Chrome and installed-PWA tests (Arabic/English, online/offline, service-worker update, backups).
- Real Google OAuth and Drive tests using a dedicated test account and synthetic data.
- Validate restore compatibility with archived *legitimate* backup formats. Incomplete archives now fail closed.
- UX review and tests of the older-backup selection prompt (especially long backup histories).
- Version bump, URL/cache busting, release notes and approved staging/production deployment.

**No production release has been approved by this document.**

## Feature preview: car catalog and optional smart maintenance

- 88 makes / 1,713 model entries recovered from the owner's archive are search suggestions, not manufacturer-certified specifications; free-text make/model remains possible.
- Opt-in per-vehicle smart schedules use existing IndexedDB v6 settings keys: `smartMaintenance:<vehicle-id>`. No schema migration or automatic maintenance entries.
- Every item is editable (distance, months, exact next odometer and date), can be disabled/re-enabled, and reset to default. Manual plans are authoritative; completed entries stay in the normal history and accounting flows.
- On first enable, the activation odometer/date are stored as non-authoritative metadata, **not** the last actual service. No next-due alert is calculated until an actual maintenance record or a user-confirmed next due point exists. Recorded date and odometer are independent; a missing reading is never treated as zero. Manufacturer recommendations must be checked by the owner.
- Offline cache includes catalog and smart feature assets; production remains unchanged. Browser/Android PWA, Arabic/English, restore/Drive and user-device testing are still required prior to release.
