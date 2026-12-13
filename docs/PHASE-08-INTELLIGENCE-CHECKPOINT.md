# Phase 08 — Tabloh Intelligence: isolated checkpoint 01

## Baseline
Development branch: feat/altabloh-pro-phase-08
Backup ref: backup/altabloh-before-pro-phase-08
Base: 2e4e6eb1c6716db5844ce5a1337b2e2ab98b14b3 (Phase 06 review).
Phase 01–06 feature branch tips and Phase 05 CI tip are ancestors; this is ancestry evidence, not acceptance. Phase 07 tip 186547ddaec9edd3fa452ba13fb5f185a9c134fd is independent (+7 vs base common ancestor); integrate only after review. OBD review branch has two independent commits affecting a private Android workflow; not merged.
Baseline Phase 06 native compile succeeded; full source QA failed. Phase 07 isolated studio QA succeeded; Web data safety failed. No fresh device or size/performance measurements. Web package version 1.1.7, cacheRevision 217 (not proof of installed APK identity).
MyCar Pro archive not inspected in this checkpoint.

## Existing owners (read at base)
- trips/trip-core.js and trips/trip-store.js: trip domain and existing IndexedDB settings storage; no new trip database.
- cockpit/gps-speed.js: foreground GPS freshness/accuracy and speed event; consume existing readings, never start another watch.
- cockpit/drive-runtime.js: existing native plugin gateway and mode entry.
- assets/obd-profile-store.js: per-vehicle adapter settings, inspection history.
- diagnostics/vehicle-health.js: actual readiness/pressure displays, no invented health score.
- assets/smart-maintenance.js: optional estimates, no data writes.
- assets/core-services.js and assets/data-services.js: validation, financial ledger, transactional writes.
- cockpit/media-session-restore.js: inert saved summaries, explicit paused seek only; no autoplay.
- assets/tabloh-asset-manager.js: verified optional media.
- Phase 07 docs/PHASE-07-ISOLATED-CHECKPOINT.md: preview not integrated in production; use agreed contracts later.

## Implemented in isolation
intelligence/core.js: event whitelist, fresh timestamps, bounded deduplication, disposable subscriptions, reentrant rejection; GPS quality by purpose; conservative motion evidence (not driver identification); opt-in automation with rule validation, explicit unknown state, dry-run, priority, conflict groups, cooldown, bounded history, action allowlist and injected handlers. No action handler is wired to production; no automatic trip start, screen launch, profile change or sync. No native APIs, new sensors, network, storage migration or AppCore changes. Event data is transient. All in-memory state is lost on process death; durable idempotency and safe recovery remain required before enabling actions. Policy thresholds are provisional and require device calibration. Context driving state means motion plus associated-vehicle evidence, not proof that the user is driving. Stopping only suggests possible trip end.

## Test
node --test tests/phase08-intelligence-core.test.cjs
Tests use isolated synthetic inputs. Initial in-memory smoke checks passed before hardening; final Node suite status must be taken from CI. No device tests or prior regression certification.

## Remaining acceptance
The user-provided Phase 08 specification (86 sections, 46 deliverables) remains authoritative. This checkpoint is a partial implementation of sections 05–08, 33, 43–49 and 78, not completion of any whole stage. Remaining: full owner audit, real adapters and lifecycle integration, profile and trip recovery, analytics, parking, speed warnings, connectivity, power, UI and persistent automation history, diagnostics, permission and privacy UX, safe recovery, AppCore compatibility, Phase 07 integration, real screenshots, performance baselines, full regressions, device matrix, signed upgrade and release approval. No APK, no deployment.
