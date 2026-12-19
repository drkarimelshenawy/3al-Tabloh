# Pro Max recovery: batch 1, app drawer only

- App baseline: a3a69bfa3eb21ef60281ddd25c8559c1a12ebe24 (1.2.4). The signed 1.2.4 build used 968fb1e757708453709c29c9305fb57b3875cbdb, a child which only changed the build workflow.
- This batch ports the app-drawer portion of 7f957bdc08da3f13542ed985d17e09ec5922e38e. It does not import that commit's navigation or offline test changes.
- Drawer: immediate search without autofocus, existing favorites and order, bounded list batches, internal scroll, and parked-only search/manage in Drive Mode. Existing app IDs and storage keys are unchanged.
- No theme, navigation, background worker, build workflow, application version or Android native changes. The drawer URLs and app-shell cache revision advance to avoid stale assets.
- Validation uses the staged web output and a simulated Android bridge. Physical Android, in-place upgrade over 1.2.6, and the reported cockpit exit remain unverified. Distribute no APK from this source-only checkpoint without separate approval and a compatible signed build.
- Next gate: open Drive Mode and AutoHome repeatedly on the affected Android device, test portrait and landscape, check original favorites and no unwanted autofocus. If the reported exit recurs, do not stack the next recovery batch on top.
