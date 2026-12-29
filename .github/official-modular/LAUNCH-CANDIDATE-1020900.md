# Official 1.2.9 candidate (1020900) — build and test only

This branch descends from the verified 1.2.8 repair and component-host routing
patch. It does not modify the public 1.2.8 deployment or AppCore production.
The original 18-piece source archive is left byte-for-byte intact. The
candidate applies reviewed patches in a clean restoration, then switches to
the existing permanent application identity, not a fresh package.

## Build gate

Run `prepare-launch-candidate.py RESTORED_SOURCE OFFICIAL_GOOGLE_SERVICES_JSON`
against the verified original 1020421 archive. This applies the report
calendar-day patch, the OCR candidate changes and separately pinned model
asset, official identity 1.2.9 / 1020900, and the previously verified exact-tag
GitHub module routing. All guards reject an already prepared or mismatched
tree. The historical 1.2.8 source and host remain unchanged.

The build workflow creates a signed APK and six split APKs with unchanged
permanent certificate. It checks package, version, signer, compiled assets,
Smart linkage, app-owned classes/methods and catalog signatures. It stages
18 flattened split assets for the exact GitHub tag `v1020900`, with no
automatic public release. Android 24 and 36 disposable emulator jobs each
test clean base install and both Smart entry paths, offline, after installing
the signed splits. These are emulator smoke checks only, not evidence of
real OBD, Google account login, backup restoration, GPS navigation, Android
component installer UI, or every device architecture.

The workflow must not run until the owner approves the build/test job.
The branch's initial commit carries `[skip ci]`; no automatic publishing
or third-party write access is configured. No secrets are included in the
stored source or release plan.

## Release checklist — independent of source tests

1. Review exact signed APK, 6 split files and all 12 catalogs/signatures;
   check AppCore plan generated against exact signed APK SHA and size.
2. Test both supported Android versions and real account/device flows where
   hardware is needed: existing-data upgrade, Google and Drive, test vehicle
   data, PDF/report, Arabic receipt review, component download/pause/resume/
   verification/install/remove, Smart Home/Drive, GPS/map/route/offline,
   OBD and media. Do not claim hardware acceptance from source/host tests.
3. After candidate is accepted, publish the 18 signed split assets in
   Tabloh-Components at exact `v1020900` and verify anonymous downloads
   including redirects, hash, size and Range. Keep 1.2.8 Cloudflare serving
   existing clients. Publish the matching APK to the compatible AppCore
   release path only after all intended checks.
4. Publish AppCore Android update as **optional**, no minimum version change,
   no forced notice or broadcast. Read live record revision at publication,
   verify exact public signed base, and preserve prior record and rollback.
   Existing 1.2.8 recognizes the AppCore or 3al-Tabloh GitHub APK URL;
   do not point old clients to an unaccepted repo. Production record was
   1.0.9.8 build1000908 revision16 at audit; never assume it remains unchanged.
5. If a Google Play build is requested, use Play-managed feature delivery and
   updates; the direct-distribution candidate is not a Play-compliant substitute.

No release is approved or published by this build recipe.

## Source-stage evidence (29 Dec 2026)

- Integrated on fresh archive: report/calendar patch, OCR manual-review +
  optional ArabicIndic model, official v1020900 identity, GitHub routing.
- 40/40 targeted Node checks, 10/10 standalone real Java routing checks,
  7/7 optional AppCore policy compatibility checks using synthetic record.
  Full 318/328 Node results: identical ten baseline ENOENT omissions, no new
  failing test names. These missing fixtures are not a passing test result.
- Report browser regression: legacy 125 EGP at Cairo 05:30 appears immediately
  in monthly/all report, history and PDF; new 75 EGP gives 200 EGP immediately,
  no JS error. No migration or deletion of existing transaction timestamps.
- OCR actual baseline model had only ٠ and ١ in Arabic model's Indic digit
  character set; optional compact model contains all ten, adds 354802 bytes
  raw to optional OCR module only. Real bundled WASM recognition: standard
  English and Arabic with Western digits preserved; experimental model
  corrected 2/3 test amounts but not all, and still misreads invoice numbers.
  This is a safety-oriented improvement, **not** complete Arabic-Indic OCR
  accuracy. Original photo + editable candidate + explicit digit/decimal
  confirmation required before any text transfer; never auto-save a guessed
  monetary value. Keep manual review and test representative physical receipts.
