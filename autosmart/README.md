# AutoSmart — independent launcher integration workspace

Status: **Bootstrap / source import pending**

## Source baseline
- User-provided archive: `lawnchair-1.2.0.1884.zip` (also provided as tar.gz).
- User-provided reference APK: `Lawnchair-1.2.0.1884.apk`.
- Archive root: `lawnchair-1.2.0.1884/`.
- Android project modules: `app`, `launcherclient`, `lawnfeed`.

## Integration boundaries
- AutoSmart must be built and validated as a standalone Android HOME launcher first.
- Do not modify or replace AutoHome.
- Do not modify existing Drive Mode behavior.
- Do not integrate the launcher into the main Capacitor APK before standalone testing.
- Keep original license and attribution records during source migration; evaluate centralization separately.
- Do not trigger GitHub Actions automatically.

## Next engineering steps
1. Import the complete user-provided source tree, excluding debug signing keys, generated files, and unrelated CI secrets.
2. Verify original build configuration, Java/Kotlin compatibility, manifest, and Android API requirements.
3. Update the Android toolchain incrementally; do not assume the 2018 source builds on Android 16.
4. Rebrand standalone package and application label to AutoSmart while retaining launch and widget functionality.
5. Build and install a standalone test APK; test HOME selection, app drawer, shortcuts, widgets, portrait and landscape.
6. Design a separate IPC integration boundary for 3al-Tabloh.

This file records bootstrap scope only. It does **not** claim that the complete Lawnchair source has been uploaded or that an APK has been built.
