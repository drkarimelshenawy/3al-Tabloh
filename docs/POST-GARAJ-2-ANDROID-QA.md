# Post GARAJ 2 Android release QA

Base: afd7ff6b5ccfa82b797c0cfb169fce60bdb8f192. This is a QA checkpoint, not a released APK.

The Git tree contains 30,299,833 bytes of static published files before native preparation, including 25,076,866 bytes in the two GARAJ asset directories. The legacy 8 MiB total cap predates this requested offline content. Retain 8 MiB for the core, add a separate 25 MiB GARAJ cap, and enforce 33 MiB combined. No assets or safety checks removed. Review duplicate archive assets separately before distribution.

Run npm run qa:android:bundle to build the native payload and require all 12 native contract tests to execute. Then run the Chromium and Android emulator checks using the existing workflows. Physical notification delivery, update retention, ELM327 and asset redistribution rights remain unverified. Do not publish or mark release ready before these gates pass. Version and package identity unchanged at this checkpoint.
