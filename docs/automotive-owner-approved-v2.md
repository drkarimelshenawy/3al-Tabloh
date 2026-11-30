# 3al-Tabloh Drive Mode × AutoHome — Owner-Approved Implementation Contract

Date: 2026-11-29 | Branch: `feat/3al-tabloh-drive-launcher-20261129` | Draft PR: #52

**This document is the owner-approved design and functionality contract, not evidence of finished device QA.** The official app architecture, production signing, native package and customer data must be preserved. No merge or production deployment.

## References and acceptance
- Reference visual concepts already supplied by the owner: `3al-Tabloh-Drive-Mode-Concept.png` and `3al-Tabloh-AutoHome-Concept.png`.
- Four real previous-APK captures: Drive/AutoHome in portrait and landscape. These are failure evidence, not the target.
- Visual fidelity is judged by composition, proportions, metallic relief, gradients, lighting, glass layers, vector/real icons, nav/media panels, car framing, backdrop, border curvature, and dock/rail. Passing DOM geometry tests **does not imply a visual match**.
- The automotive UI must adapt structurally, not merely shrink, to 360×800, 393×873, 800×480, 1024×600, 1280×720, 1536×864, 1920×720 and ultrawide head units, with Arabic/English, RTL/LTR, font scaling, rotation and OS safe areas. No clipped tappable controls, unintended scrolling, fake data or dock intersections.
- Final acceptance requires real screenshots of the updated code, side-by-side and where useful transparency overlays against both owner-supplied concepts; real Android screenshots in both orientations are required. Do not generate replacement mockups and call them runtime screenshots.

## Owner-approved Drive Mode
1. Larger, strongly central dial than previous real-device revision, with comfortable clearance around the status band and bottom dock, visually close to the cyan/gold instrument reference. The numerical speed remains — unless actual GPS/OBD yields a verified reading.
2. **Navigation C (balanced)**: map-like quick preview with clear heading, a destination and a small number of tools; never depict decorative route graphics as a live route. Real integrated mini-map is conditional on available, consented map provider; external Maps handoff remains functional.
3. **Media must be reconstructed** with real visual album tile, heading, small timeline, 5 reference controls (shuffle/previous/play-pause/next/repeat) and a discreet source picker. Unsupported buttons stay disabled.
4. **Smart Auto Media**: show active Android media-session app when authorized and available; fallback to user-selected default app when no active session; allow local audio. Remote control only for advertised capabilities. Notification access is an optional broad Android permission, never auto-enabled. No reading/uploading notification contents.
5. Vehicle widget: use actual Garage make/model/year, a manufacturer-transparent PNG (no recoloring, stretching, opaque white box) and user car picture where available. Optional color-sensitive vehicle rendering should be verified against Garage data. Fuel/temperature/battery only from trustworthy actual data.
6. Trip widget: manual start default, opt-in automatic start; actual duration/distance/average GPS speed if real tracking is available. The existing Trip page must remain reachable; never fabricate a trip.
7. Metallic floating dock similar to the concept, comfortable driving tap targets. HOME button opens a two-choice modal: ordinary app HOME or AutoHome; never silently changes system HOME role.
8. Custom top band with real clock/status, immersive Fullscreen default; user may choose always-visible Android bars. Preserve native gesture access and restore preexisting bar appearance on exit.

## Owner-approved AutoHome
1. **Distinct Android HOME launcher**, not the Drive speedometer with another label. Keep optional HOME intent, Android lifecycle and the normal main app experience untouched.
2. Cinematic **fixed default road/car scene** comparable to AutoHome visual reference. Actual Garage vehicle appears **only in vehicle card**. Do not replace owner reference with a static image of the whole UI.
3. Glass clock/date, 12/24-hour system option, optional Arabic/English numeral style independent of UI language.
4. Favorites tray with starter Navigation/Media/Phone/Apps shortcuts; user may add/remove/reorder pinned apps; retain native app icons unmodified (including transparent PNG). Horizontal scroll at high counts; comfortable portrait layout.
5. Six stable rail actions in landscape; well-spaced horizontal footer in portrait, always accessible, with active styling matching reference.
6. Navigation preview smart mode: an actual mini map when compatible provider and active navigation are available; otherwise premium reference-style non-live preview. An inactive decorative map must never pretend to be live.
7. Smart Auto Media shares one playback-source policy with Drive, with visual composition specific to AutoHome.
8. Smart vehicle card emphasizes Garage vehicle and transparent manufacturer logo; only show reliable vehicle readings. Tapping opens existing Garage page.
9. Immersive Fullscreen by default, option to show Android bars, and restore state when exiting.
10. Header display name is customizable without changing app ID/official package or Android HOME label: `AutoHome`, `3al-Tabloh`, `عَ التابلوه`, automatic by language, or up to 28 characters user-defined. Always preserve reference typography, centered position, trimming and RTL handling.

## Actual implementation in the current working branch
Source changes uploaded to the existing Draft PR:
- Runtime: persisted AutoHome title and system-bar preferences; Android native immersive API and restoration.
- Drive HOME selection dialog and AutoHome title/Fullscreen dialog.
- New reference-oriented 5-control Media layout; local playback remains and independent native/media-session controls use capability flags.
- Optional native notification-listener service (no callbacks for reading notification contents), Android media-session list/status/Play-Pause/Next/Previous/Seek bridge; app selection/opening/permission choices, active/default/local source logic in `cockpit/smart-media.js`.
- Starter favorites and persistent reordering/removal/restore, transparent local make PNG badge, adaptive larger Drive dial and changed media viewport grid.
- Service worker cache revision r67 and syntax/static regression test `tests/automotive-owner-20261129.test.cjs`.

**Not yet validated:** native Java compilation, SDK runtime behavior, notification listener eligibility, Android 16 bar restoration, third-party media apps, full viewport screenshot acceptance, and real Android APK output for this revision.

## Outstanding / do not claim completed
- Full reference-level scene artistry and real Android visual fidelity remain unverified; the last tested screenshots were from an older commit.
- Actual embedded active mini-map requires choosing and integrating an authorized map provider and correctly handling offline/no-access; the current preview remains schematic.
- Garage user photo/color composition and reliable OBD indicators are not fully linked; only the local make PNG fallback was added in this batch.
- Manual/automatic trip start and telemetry calculations from this screen are not implemented; existing Trip page handoff remains.
- 12/24-hour and numeral-style preference UI/clock rendering should be audited against existing controls before changing behavior.
- External media shuffle/repeat may be unsupported in native MediaSession; leave disabled, do not invent controls.
- Device QA and regression suite must run before declaring the owner contract fulfilled.

## Mandatory Termux QA and acceptance
From the active branch (must be clean tracked files), run:
```bash
git switch feat/3al-tabloh-drive-launcher-20261129
bash scripts/drive-termux-qa.sh
```
The script pulls the latest branch and produces a **side-by-side QA package** `com.altabloh.app.qa`; it does not install/modify the production app.

Device checklist: launch Drive → HOME chooser → ordinary app / AutoHome; configure title presets/custom and restart; Fullscreen on/off with bars and swipe; app/launcher HOME user selection; favorite reorder/remove/restore and genuine native icons; transparent brand logo; local media playback; optional notification access and external Spotify/YouTube Music session if supported; source fallback and unsupported controls; 7+ viewport matrix and actual Android portrait/landscape; no ANR, unresponsive buttons, overflow or regressions.

**Hard gate:** no merge, production deploy or visual-fidelity success claim until measured browser screenshots **and** on-device QA are reviewed and approved by the owner.
