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

## Batch 3: The Circuit, appearance only

This checkpoint is based on 64922b94420894798a7b6c2d110fcafa621cc637. Restore the approved straight/curved Circuit artwork and cockpit-specific card geometry from a6f9ccd, 103ca62 and a82df89. The avatar is drawn from the existing Garage vehicle and speed uses the existing verified reading. The optional theme, standard themes and saved choices stay independent by mode and orientation.

The theme can style the existing map palette and display an already active navigation summary. The recovery batch leaves renderer selection, GPS/route providers, consent, offline packages, Android source and map lifecycle unchanged. The old native map keeps its existing palette implementation until the separate map batch; there is no new automatic activation of a live map. Browser guidance fixtures are not a device or real-route acceptance test.

Circuit-specific CSS adapts the 1.2.4 card structure: the stop button stays above the directions and the web route surface stops before the direction lane. Both background plates are included in the app-shell cache. Do not treat the Circuit colors as a map-renderer default.

## Batch 4: map presentation, search and renderer switch

Based on 3aa0e4bb5f5598bcdcacc6131b8ac87a30ddfe4c. Bring back map card fill and native overlay controls (fc25052), the renderer lifecycle subset of 4a00b8d, compact guidance controls and readable route fields (7d4771c), and non-obscuring full-screen search (6b7a4cf). Keep Circuit's orange route and compact labeled stop affordance. Required OpenStreetMap/OpenMapTiles attribution remains. The optional provider brand is not a substitute for the data attribution.

A fresh installation still starts with Leaflet in this recovery branch; a saved valid renderer choice is respected. Explicitly selecting MapLibre on Android with the renderer bridge switches immediately without page reload. Switching back disposes the old surface, removes its pointer listeners, and carries across the camera, entered destination and already computed route. Do not switch during route calculation or active guidance. Do not make MapLibre the automatic default before affected-device acceptance.

No Valhalla/Geoapify gateway, online provider registration, offline pack, saved-route feature or worker is reintroduced in this batch. Native source changes are restricted to the Android map view. Browser passes use a simulated Android map bridge, not Android's native view. Verify the actual native overlay, touch actions, rotation, search dismissal and switching both ways on the affected device before signing off on the regression.
