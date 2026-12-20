# AutoSmart import status

Source: user-provided Lawnchair 1.2.0.1884 ZIP and APK.

**Source import into GitHub: NOT COMPLETE.** Full source has been prepared locally, but the available GitHub connector supports individual text-file writes rather than direct archive upload.

Local preparation changes:
- Application display label changed to AutoSmart.
- Bundled legacy debug signing key removed.
- Old CI signing references removed; do not ship or reuse legacy signing credentials.
- Java package and applicationId remain unchanged until manifest/provider authority audit.
- Existing copyright/license notices preserved.

Technical blockers: Gradle 4.5, Android Gradle Plugin 3.1.3, Kotlin 1.2.30, SDK 27, jcenter, old Android support libraries, Android 12+ exported declarations.

Next: upload the prepared source tree, verify full file inventory and SHA, then incrementally modernize/build. AutoHome must not be modified. No GitHub Actions run.
