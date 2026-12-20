# AutoSmart source import — first preparation pass

Original source: user-uploaded Lawnchair 1.2.0.1884 ZIP.

Changes in this preparation package:
- Android app display label changed to AutoSmart.
- Removed bundled legacy debug.jks from redistributed source package.
- Removed references to custom legacy CI signing config; standard Android debug signing is available when Gradle builds.
- Original source package name and applicationId are intentionally unchanged pending provider/authority audit.
- Original copyright and license notices are retained.

Build blockers / required checks:
- Gradle 4.5, Android Gradle Plugin 3.1.3, Kotlin 1.2.30, SDK 27.
- jcenter() dependencies and deprecated support libraries.
- Android 12+ exported component requirements; Android 15/16 edge-to-edge and launcher/widget compatibility.
- No build or Android 16 runtime validation completed.
- Keep standalone AutoSmart separate from AutoHome and Drive Mode.
