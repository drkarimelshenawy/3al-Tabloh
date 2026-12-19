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

## Batch 5: routing and explicitly saved routes

Based on e2b52e5df5cc6e121a2d3a51479d50ed416c1b02. Restore the configured-provider portion of 4a00b8d, the short fallback of c7512bb, and the local-first, saved-route and Geoapify gateway portions of 08e0dda with the subsequent gateway redirect corrections. Preserve the recovery renderer default and present the same routing choices to both map renderers.

The on-device road graph takes priority when it covers the request; it does not send coordinates to a network provider. Geoapify is optional: the signed Android build must be configured with the approved HTTPS Worker route URL, the provider key stays outside the APK, and the route request follows existing consent and provider limits. No new configuration, key, deployment, real-location probe, or signed APK is part of this source checkpoint. An explicitly saved preview can be reopened without network requests; calculating a new route after leaving it still requires applicable graph data or a configured, consented online provider.

No offline catalogue restructuring, pack management, work queue or background-download worker is restored here. All route/provider checks in this checkpoint use fixtures rather than actual coordinates or user accounts.

## Batch 6: optional packs and resumable background transfer

Based on e4591d0baef4612c4bdaa32d54099a417a70bcd6. Restore catalogue separation and verification from 60b14b5, the route preview chooser from 39be013, and the WorkManager queue from 6961659. Include only the affected regression checks from 7f957bd, not its already integrated drawer changes.

Fresh Android payload contains metadata but no map tiles, offline search database or routing graphs. Existing installed/partial packages and the compatibility manifest are retained. The fetch probe checks publication via HEAD without downloading payloads. Route selection shows display and routing separately; the offline page also distinguishes search. The user selects the files explicitly and can prefer Wi-Fi. The queue persists selection, reports native progress, and can pause or resume; Android force-stop suspends scheduled work until the next user launch. No periodic update notification is restored in this batch.

Acceptance: test upgrades with installed and partial packs, Wi-Fi-only versus mobile connectivity, backgrounding/Recents, actual Android cancellation and resumption, and restart. Local JVM checks cover the transfer classes and source-extracted, Android-independent queue validation/retry methods, not WorkManager on a real Android device. Generated Android registration and web payload are checked without producing a signed APK.
