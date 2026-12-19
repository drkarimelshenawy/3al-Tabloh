# Cockpit Design Studio

The layout catalogue is authored from the widget board definitions, not from the
old legacy layout names. It exposes three candidates with a miniature of the
actual portrait or landscape grid. Trying a candidate opens the board draft;
only the board's Save action applies that orientation's arrangement. Existing
saved layouts and runtime identifiers remain compatible, but no old preset
entries or fallback picker are shipped in the Studio catalogue.

Primary actions stay fixed while only the options pane scrolls. Small screens
use the field selector rather than a second strip of scrolling tabs. Preset
save and restore are under a disclosure. The actual cockpit preview scales to
the remaining space; full-screen preview is still available.

Stand-alone swatches and samples are provided for appearance options. AutoHome
speed faces share their alias mapping with the speed widget. A speed specimen
is labelled as an illustration and never creates a real speed observation. If
the chosen board has no speed widget, the Studio explains how to add it.
Drive uses the actual existing live speed preview; the auxiliary instrument
options remain in Drive rather than appearing as ineffective AutoHome controls.

Browser tests cover the real cockpit, two orientations, compact control reach,
preview geometry, template cancellation, profile persistence, and gauge preview
and save. Signed Android APK and hardware acceptance are separate.
