# Pro Phase 02 — packaging, content and storage

## Baseline and gate

The starting source is phase 01 commit `e3a356a975fa9a76d995b7458c2027e1869945e9`.
The corresponding 1.1.4 owner APK is private, original-signed, version code
1010400, **87,918,971 archive bytes (83.85 MiB)**, SHA-256
`bdd90a2d07c17c51e6d980738fbc5f47b223e6bd945234d6cac8b8af3b1a305d`.
Its emulator did not boot: 3459.86 MB remained where the emulator requested
7372.80 MB for userdata. Thus profiles and trip survival were not verified by
that run. The latest source, not an older substitute, is pinned in
`backup/altabloh-before-pro-phase-02`.

## What the source and release prove

| Area | Before | Interpretation |
|---|---:|---|
| Signed 1.1.4 APK | 87,918,971 B | Download artifact, not installed size |
| Exact-source assets/ | 30,429,875 B | Raw Git tree bytes, not APK compressed entries |
| Exact-source cockpit/ | 1,147,259 B | Contains shared and drive-specific source; not all removable |
| Hosted offline-data/ | 68,500,322 B | Staged as hosted downloads, intentionally excluded from native distribution |
| Garaj WebP previews | 96 / 11,398,238 B | Critical precache, preserve until actual offline selection/fallback works |
| Already excluded duplicate Garaj visuals | 4,729,036 B | Existing optimization; not new savings |
| Test/document source | 1,037,062 B / 17,914,687 B | Outside the published allowlist |

The previous signing workflow separately verified native MapLibre and Valhalla
libraries for arm64-v8a, armeabi-v7a and x86_64. There is no per-entry measurement
until the signed APK is available to the audit script; do not extrapolate bundle
savings from raw Git files. Standalone content and the read-only storage view
are additive. Browser MapLibre GL JS trial, its CSP JS/worker/CSS/LICENSE, HTML
and precache entries are removed from generated **web** output. The four pinned MapLibre GL 5.24.1 distribution files total 1,506,762 raw
bytes, excluding the two wrappers; this is a measured staged Web component,
not first-load network transfer. That trial was
already excluded from Android; its removal is not an APK-size saving. The
reference's static AssetLibrary symbols suggested signed/curated provenance,
hashing, partial downloads and protection of selected content; no reference
assets, URLs, code, secrets or DEX were used.

## Dependency decision

| Component | Original role / dependency | Decision |
|---|---|---|
| Browser MapLibre experiment | Optional preview, Android native mode never uses it | Exclude from publication; retain source and npm lock for rollback/preflight. |
| MapLibre Native and Valhalla | Drawing and offline routing on Android | Keep both; never fetch libraries from the content catalog. |
| Leaflet | Fallback renderer and saved-trip history | Keep; decide removal only from a specific driving entry after verified parity. |
| Shared cockpit OBD | Garage embedded diagnostics and Diagnostics HTML load cockpit assets | Keep paths and native plugin. |
| Roadside nearby search | Current four actions enter the cockpit navigation entry | Keep the dedicated path functional; decouple before full web cockpit pruning. |
| 96 Garage previews | Existing offline first-use and selected appearance | Keep precache/storage; measure selective staging with a real fallback before removal. |
| Offline PMTiles/route files | Existing on-device package store and versioned host catalog | No migration, duplicate copy, or auto-replacement; show measured health and partials read-only. |

There is no forced deletion of user data, existing maps, or selected visuals.
Native follow-up: stationary tests must include missing speed versus measured zero
at zoom 21, then low-speed departure; test on hardware without synthesizing speed.

## Internal boundary; no executable distribution change

```text
Core UI / Settings
  ├── Existing Core datastore, backups, sync and AppCore (unchanged)
  └── Content Center entry (loaded on view only)
       ├── Optional raster Asset Manager → dedicated IndexedDB
       └── Android package usage / map inventory → read-only OfflineTrip plugin
            └── existing TripPackageStore and existing navigation download controls

Automotive UI (Drive Mode / AutoHome) → existing GPS, OBD, trips, media and renderers
Web build → core and still-needed shared paths; no browser MapLibre trial
Android builds → same package/signing; use existing installed map engines
```

- **Internal modularity now:** retain one signed APK and keep basic features
  usable offline. Make optional non-executable assets data-only. No app ID, key,
  ABI support, or AppCore behavior changes. A separate content DB requires no
  legacy data migration.
- **ABI-specific signed APK prototype next if approved:** strongest candidate to
  measure because libraries repeat across three ABIs. Keep universal fallback.
  Never let AppCore resolve a variant from filename only; it must match channel,
  device ABI, version/build, app ID and signer. Do not mix upgrade schemes before
  proving data retention and detection; never overwrite the known rollback.
- **Play Dynamic Features:** publish an AAB with Play Feature Delivery for
  executable optional modules only after module boundary and device testing.
  Play Asset Delivery is for data without executable code. Bundletool fusion
  controls universal APK contents; a standalone APK is not a Play download.
- **Companion app:** largest ownership, permission, sync and signing change.
  Not recommended or started. **Core/Full flavors:** feasible to benchmark;
  same-ID variant replacement can hide functions/data if upgrade handling is
  not explicit. Not enabled.

## Asset and content security

See [Tabloh Asset Manager](tabloh-asset-manager.md) for the JSON contract and
transport guarantees. Shipped catalog is empty and there is no approved external
origin. PNG/JPEG/WebP only initially; no archive expansion or executable payload.
A future remotely signed first-party manifest needs key rotation, compatibility,
monotonic anti-rollback, license evidence and tests before enabling. Existing map
data is separate, not moved into the asset DB. The UI shows true package app/data
and cache measurements where Android supplies them; cache is a subset of data.
Asset and map byte rows are breakdowns, not extra totals to add. Full app storage
is not inferred from ZipFile entry sizes. No global cleanup action.

## AppCore, GitHub, Cloudflare and Play

AppCore can keep publishing original-signed APK/version/signer metadata as
before. Later Remote Config could point to a verified manifest version only; it
must not change certificate trust, origin policy or entry digests. The owner
test channel remains private; no production or AppCore publish in this work.
GitHub Releases is fine for verified owner QA, but a private release is not a
public media CDN (and each asset is under 2 GiB). R2 offers object delivery but
storage and request operations can cost money; no account, bucket, billing or
public host was enabled. Google Play apps must not fetch executable updates or
DEX/JAR/native libraries from a source outside Play.

Official sources: [Play policy](https://support.google.com/googleplay/android-developer/answer/16559646),
[Play Feature Delivery](https://developer.android.com/guide/playcore/feature-delivery),
[Play Asset Delivery](https://developer.android.com/guide/playcore/asset-delivery),
[bundletool](https://developer.android.com/tools/bundletool),
[app-only storage counters](https://developer.android.com/reference/android/app/usage/StorageStatsManager),
[GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases),
[R2 pricing](https://developers.cloudflare.com/r2/pricing/).

## Acceptance

1. Audit both signed APKs with `scripts/inspect-apk-footprint.py`; distinguish ZIP
   compressed, uncompressed, and installed storage. Run a same-device empty and
   populated test with Content Center counters and Android Settings.
2. Verify clean/fresh offline start, current photographs/selected themes, Garage
   diagnostics, Roadside nearby paths, saved trip display, AppCore and sync.
3. Verify integrity failures, expiry, version mismatch, consuming a verified
   image only, hold/drop only the optional partial, replacement rollback, and
   explicit offline/Wi-Fi policy with a licensed source when provided.
4. Verify original-signed in-place upgrade and device workflows; no claims about
   physical GPS, OBD, battery, storage overhead or installed size from Chromium.
5. To complete full web core isolation, separate roadside search and Garage
   diagnostics entry, measure output again and confirm both versions regressions.
   Only then remove more cockpit routes/assets from hosted distribution.
