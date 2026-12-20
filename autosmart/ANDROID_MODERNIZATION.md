# AutoSmart Android modernization — source-based audit

Source: user-uploaded `AutoSmart_source_preparation.zip` derived from Lawnchair 1.2.0.1884. This is an audit of that archive, **not** proof of an Android 16 build.

## Verified build configuration

- `build.gradle`: Android Gradle Plugin `3.1.3`, Kotlin `1.2.30`, `jcenter()`.
- `gradle/wrapper/gradle-wrapper.properties`: Gradle `4.5`.
- `app/build.gradle`: compile/target SDK `27`, build tools `27.0.3`, support libraries `27.1.1`, legacy `kotlin-stdlib-jre7`, release suffix `.plah`.
- Other modules include `launcherclient` and `lawnfeed`.
- `app/src/main/AndroidManifest.xml` contains HOME intent filters, notification listener service, receivers, widgets and an activity alias. All components with intent filters must be audited for explicit `android:exported` before targeting API 31+.

## Execution sequence

1. Import entire verified source tree, keeping third-party notices intact and excluding signing secrets.
2. Establish a reproducible baseline build in a compatible legacy environment, if possible.
3. Upgrade AGP/Gradle/JDK together, then Kotlin and dependencies; migrate Support Libraries to AndroidX as needed.
4. Review all manifests, including library manifests, for `android:exported` and package visibility on Android 11+.
5. Assign a new AutoSmart application ID only after auditing provider authorities, permissions, widget host state and hardcoded package strings.
6. Build standalone debug APK and test Android 16 HOME selection, app drawer, widgets, app shortcuts, landscape and portrait.
7. Integrate with 3al-Tabloh only after standalone acceptance. AutoHome remains untouched.

## Current limitations

The complete source is not yet in this GitHub branch. This connector does not accept local ZIP uploads directly. No APK build, Android 16 validation or CI execution has been completed. Do not treat this documentation as a working launcher.
