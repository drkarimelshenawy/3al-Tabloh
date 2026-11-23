# PR #42 exact-HEAD verification — 2026-11-23

This is an evidence checkpoint, **not production acceptance**.

- Branch: `feat/v4-consolidate-pr39-pr40-pr41-20261123`; verified head `0beb27260e87d01bb3faf0e692835c092d1ef40a` before this documentation-only commit.
- PR: https://github.com/drkarimelshenawy/3al-Tabloh/pull/42 (Draft, base PR #41 branch; includes PR #40 ancestry and PR #39 safety/logos).
- Web data safety checks: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45209852355 — **success** on the above SHA.
- Android Capacitor Debug APK: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45209852263 — **success** on the above SHA. Job verified web assets, 320/390px browser smoke, native sync, `assembleDebug`, `lint`, and artifact upload.
- Artifact: `3al-tabloh-android-debug-apk`, GitHub artifact ID `14835703464`, artifact ZIP digest `sha256:9c1db331edb6548509c4e0a16cc6d0ca8af8501d467a7131205d81c0f574a5cf`. **This is the ZIP artifact digest, not the APK file digest or signing identity.**

## Remaining gates

- Motorcycle catalogue: 30 research brands and 181 research models; **0/181** verified authentic model photographs bundled locally. Five remote source references are not bundled photographs. **5/30** brand SVGs bundled with attribution; **25/30** remain unresolved. Each candidate photo needs exact make/model/year match, original source, attribution, redistributable license, and local binary review before acceptance.
- Physical-device QA: Android WebView navigation, GPS permissions/readings, ELM327 Wi-Fi/Classic/BLE/USB read-only transport, battery/background behavior, and restore/update path remain unverified on actual hardware.
- Signing: Debug APK cannot be assumed to update a differently signed installation. Preserve existing app data; do not recommend uninstalling without a verified backup/restore test.
- Data: keep IndexedDB v6 and migration/rollback guarantees. Do not merge `main`, deploy production, restore deleted pothole/road-log features, or introduce ECU write commands.

## Next executable batch

1. Inspect the newest PR #42 SHA and CI again before edits; concurrent workers may have advanced the branch.
2. Audit photo provenance and license for a small exact-model batch; only add local images with explicit redistribution permission and year-match evidence, and test offline fallback.
3. Update the canonical feature matrix with actual source paths and status vocabulary; avoid converting unverified source archives into `ACCEPTED` entries.
4. Test physical Android device and maintain a stable authorized signing lineage before release.
