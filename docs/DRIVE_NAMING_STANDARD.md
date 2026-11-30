# 3al-Tabloh — Official Product Names

The following names are the single canonical public-facing product labels for the unified source. Do not substitute the underlying package, component, storage or repository identifiers when changing presentation text.

| Experience | Official display name | Role |
| --- | --- | --- |
| Primary Android and PWA application | **3al-Tabloh** | All existing garage, vehicle, maintenance, fuel, expenses, trips and diagnostics features |
| Optional Android HOME launcher | **3al-Tabloh AutoHome** | User-selected system HOME surface on compatible Android head units; never enables itself |
| In-app driving interface | **3al-Tabloh Drive Mode** | Optional dashboard and driving UX within 3al-Tabloh, independent of the system HOME role |

## Android / Web identity rules
- `com.altabloh.app` remains the only Android applicationId and namespace. Never create a second APK just for AutoHome.
- Capacitor `appName`, generated Android `app_name`, the Web manifest and ordinary browser title use `3al-Tabloh`.
- The `.DriveHome` activity alias has `android:label="3al-Tabloh AutoHome"` to distinguish it in Android's HOME picker. The underlying alias class, plugin name `TablohDrive` and Home intent behavior do not need renaming.
- The in-app cockpit/Drive Hub has the visible heading `3al-Tabloh Drive Mode`. Its existing routes, user preferences and local database keys remain unchanged.
- In Arabic UI, the exact product names stay in Latin script, with Arabic descriptions; captions, accessibility labels and English text should not substitute `Drive` for `AutoHome`.
- Keep update signing, versionCode, PWA identity/scope, database stores and AppCore IDs unchanged.
- **Android Auto** is a separate compatibility initiative and must never be called `AutoHome`.

## How to verify names
1. Check `capacitor.config.json`, `manifest.webmanifest` and generated Android resources.
2. Run `node --test tests/drive-naming.test.cjs`; then all project checks.
3. Build with the existing Termux QA script and check the **installed app title** versus the **Android HOME picker**; the native alias label should be different.
4. Switch between Drive Mode (in-app) and AutoHome (Android's HOME picker), then restore the previous Home app before release.
