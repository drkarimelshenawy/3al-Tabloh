# AutoSmart — Android build modernization

Base: `69606acefc51dd9d821b201fdd522040a0bfa53b` on `feat/autosmart-launcher`.

- Gradle 8.13, AGP 8.11.1, Kotlin 2.1.21; restored generated wrapper scripts and JAR, pinned verified distribution SHA-256.
- Compile SDK 36, Build Tools 36.0.0, Java/Kotlin JVM target 17. AndroidX replacements across Java/Kotlin, resources, manifests and Gradle dependencies. Jetifier enabled for legacy external dependencies.
- Added explicit module namespaces, AIDL and BuildConfig, compatibility flags for legacy resource IDs. Removed unused Kotlin Android Extensions plugin; retained FileProvider metadata key intentionally.
- Existing targetSdk 27 deliberately retained during migration for baseline testing. This is not a target-36 migration or a statement of Android 16 runtime compatibility. Package rebranding and legacy runtime/dependency fixes remain subsequent work.
- No changes outside autosmart. No CI dispatch.

Validation: Gradle 8.13 distribution executed locally; its SHA-256 matched the official checksum. Modified XML parsed and migrated Java/Kotlin files checked for old Support references. `git diff --check` passed. Attempted `:app:assembleDebug` twice; both attempts stopped at dependency resolution because Gradle could not connect to Maven/Google repositories from the execution environment. No APK generated; compilation/runtime remains unverified. Other vendor dependencies remain pinned to their original versions pending dependency resolution and API checks.
