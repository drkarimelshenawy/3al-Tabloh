# 3al-Tabloh Pro — Phase 03 / Drive Mode

## Baseline and rollback

Source baseline: `a484ad2be43469642e3181f1117c49709f42a136` (Phase 02 plus the map eye,
wrapped address results, nonoverlapping zoom/location/compass and the Leaflet route cut).
Backup: `backup/altabloh-before-pro-phase-03`. Application ID remains
`com.altabloh.app`. The prior signed candidate, 1.1.5 (1010500), is from
`db03b5600389deaf09b3f86f73216a21b445ceb7` and predates those four fixes.
Its archive measures 87,931,584 bytes (83.86 MiB), 12,613 bytes above 1.1.4.
It is not a measurement of installed size, CPU, jank or battery consumption.
Its upgrade fixture did not start: the Android emulator could not create its
userdata partition. A successful signing job must not be mistaken for a
successful in-place migration.

## What was reviewed

The old Drive screen uses a single stage from `sovereign-ui.js`, which
`precision-ui.js` enhances in place. GPS/OBD, media, trip recording and map
controllers are separate already. The old preset surface primarily changes
appearance; duplicating the view and sensors would introduce races, split
state and cause the map or track to reset. Keep the same nodes and listeners.
The user-supplied MyCar Pro static inventory distinguishes card placement,
adaptive dashboards, compact media and alerts. These are design ideas only;
no recovered source, assets or visual brand are copied.

## Integrations and limits

- Compact navigation text is a presentation of the existing navigation
  summary, with no separate location or route source. At the full-map level,
  the existing controls and route paint are preserved. Hidden compact
  Leaflet views suspend activity; the native compact map goes through the
  existing layout/hide path and can be brought back without clearing route
  state. The mode switch has no right to restart GPS, OBD or media.
- The status indicator uses network state reported by the device, not a
  server-reachability claim. GPS and OBD indicators use events already
  emitted by their respective controllers. Trip recording comes from the
  existing trip session, not from active navigation alone.
- Application signing, user records and stored maps are not changed by a
  layout selection. Phase 02 executable splitting, live asset catalog and
  background download are deferred. There is no second content manager.
- Phase 03 is not approval to publish, notify, redesign AutoHome, add an
  OBD protocol, or install a paid provider. Any QA distribution stays private.

## Acceptance checks

Use the same source and same Android device for before/after measurements:
cold start, renderer ready, layout switch, route state continuity, frame
times while following the same replay, idle memory/CPU and an in-place signed
upgrade. Treat a headless browser as layout/DOM evidence only, not evidence
of Android rendering, Bluetooth playback, OBD, GPS accuracy or battery.
Independently inspect day, dark and AMOLED on a representative display.
Physical device QA should begin parked; do not operate preview/editor while
driving. Check fallback/offline, native and Leaflet rendering, session across
Drive/AutoHome, screen wake, native controls and AppCore/update discoverability.

## Original interface is retained

The original Drive Mode arrangement is the default for users without a new
layout preference, and remains selectable as **Original interface**. The
four Pro layouts are separate choices; selecting Original removes the Pro
grid/visibility rules rather than rebuilding the app. AutoHome is unchanged
by the Drive Mode engine. When Phase 04 is authorized, its old AutoHome
interface must likewise remain selectable independently of the four new
launcher profiles. The four launcher pictures supplied on December 11 are
concepts, not evidence of an implemented release.

## Current scope

Four additional layout profiles and additive gauge faces use the same
navigation, vehicle, media and trip nodes. The editor has a draft-only
preview, cancel/reset and button-based ordering. It refuses changes during
movement and cannot infer a stop during an active trip from missing data.
The portrait layout widens OBD/media on narrow phones instead of clipping
controls. Focus reduces the stage to the speed display, route cue and a
map entry. The optional maintenance, prayer and weather cards mount the
original renderers only when enabled; there is no parallel data store.
Existing vehicle selection, recording controls and parking actions remain
wired to the original controllers.
