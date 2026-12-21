# Drive Mode Native Foundation
Base: feat/altabloh-promax at a82df89f17c7ed599b3003b41e0b0374ccfb633b.

## Scope
Experimental Android Activity in com.altabloh.app. It is private, has no HOME or LAUNCHER filter, and never replaces the existing Drive entry. The only UI entry is Drive Mode > Settings > Appearance and design > Open Drive Mode Native (experimental), on Android with the plugin available. The existing parked/edit guard must permit entry and reject active navigation/trip sessions. Back finishes only the preview. The Activity is read-only and intended for parked testing; it does not have a continuous motion monitor yet and must not be used for driving.

Display options include fullscreen/system bars and automatic/manual left/right landscape offsets (16–96 dp); actual cutout and system insets are always accounted for. Rotation recreates the Activity with the orientation-specific layout and intent configuration.

The logical 12x12 grid has six widget kinds and immutable add/move/resize/remove operations with vacancy and bounds checks, inspired by AutoSmart's layout policy. The view host maps coordinates into Android view bounds. Only the clock is live; the other five cards explicitly direct users to the original mode. No invented telemetry. Live widgets, editing gestures, persistent customized layouts, original theme migration, and native service adapters are subsequent phases. The preview neither reads nor writes legacy settings, map packs or trip history, and starts no GPS/OBD/media/route sessions. Existing Drive/AutoHome runtime, launcher manifest alias, core services and AutoSmart source remain intact.

## Verification
- Node syntax checks of changed JS/config code.
- `node --test tests/drive-native-foundation.test.cjs tests/drive-launcher.test.cjs tests/drive-naming.test.cjs`: 14 passing, using the affected sources and required fixtures fetched at the pinned SHA.
- Java model checks: compile DriveNativeLayout, DriveNativeDisplayPolicy and DriveNativeFoundationTest, then execute the test main: 16 passing. The available Java compiler module was invoked directly.
- Android SDK/Gradle and a complete checkout were unavailable in this execution environment; no APK, Android compilation, emulator, device or full repository suite was run. Before release: compile locally and verify actual entry/return, non-default HOME, rotation, display cutouts, system bars, and existing navigation/recording/media/OBD regression on real devices.

No workflow dispatch. Commit uses [skip ci].
