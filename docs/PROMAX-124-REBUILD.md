# Pro Max recovery: batch 1, app drawer only

- App baseline: a3a69bfa3eb21ef60281ddd25c8559c1a12ebe24 (1.2.4). The signed 1.2.4 build used 968fb1e757708453709c29c9305fb57b3875cbdb, a child which only changed the build workflow.
- This batch ports the app-drawer portion of 7f957bdc08da3f13542ed985d17e09ec5922e38e. It does not import that commit's navigation or offline test changes.
- Drawer: immediate search without autofocus, existing favorites and order, bounded list batches, internal scroll, and parked-only search/manage in Drive Mode. Existing app IDs and storage keys are unchanged.
- No theme, navigation, background worker, build workflow, application version or Android native changes. The drawer URLs and app-shell cache revision advance to avoid stale assets.
- Validation uses the staged web output and a simulated Android bridge. Physical Android, in-place upgrade over 1.2.6, and the reported cockpit exit remain unverified. Distribute no APK from this source-only checkpoint without separate approval and a compatible signed build.
- Next gate: open Drive Mode and AutoHome repeatedly on the affected Android device, test portrait and landscape, check original favorites and no unwanted autofocus. If the reported exit recurs, do not stack the next recovery batch on top.

## Batch 2: editor, card catalogue and layout templates

This checkpoint is a direct child of 877ab9bd40a23ded63ad5b7ba3512315638829c6 (drawer-only checkpoint). It carries the editor-only changes from bf33db6, 638bb3f and 2636103. Keep editor controls in a reserved rail outside the dashboard. Use the shared card catalogue and the three editable placeholder layouts; preserve protected Drive controls, last valid geometry, undo/cancel semantics and independent portrait/landscape saves. Existing saved layouts should remain intact until explicit Save.

The editor may suppress its map preview while placing cards; this does not change the navigation engine, renderer selection, provider or Android bridge. The existing Sirocco regression checks its integration with the shared editor; this is not a rollout of The Circuit.

Test both cockpit modes plus Studio through staged UI and the shared-board browser matrix. Do not infer Android or an in-place update from passing browser checks. No signed build is created by this checkpoint.
