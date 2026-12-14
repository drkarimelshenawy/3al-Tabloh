# Pro Max — visual parity is an acceptance gate

The owner requires at least 98% **for each approved design**, legacy Pro and new Pro Max, not an average. This is a visual acceptance gate, not a claim about any current rendering. All changes in this review stay on Pro Max, preserving the original Pro backup and user preferences.

| Existing group | Canonical comparison source | Production view | Current status |
|---|---|---|---|
| Signature, Luxury, Motorsport, Future, Minimal, Retro | `Tabloh-Premium-V2-Final-Visual-Review.pdf`, pages 1–6, each labelled actual Studio reference and concept panel; corresponding source 0e4995cf | Drive, relevant AutoHome/clock panels | Studio renders and production palette switching proved separately. Production composition parity not accepted. |
| Night GT, Day Sport | Historical reference styles in `cockpit/drive-reference-themes.css`; recover original screenshot handoffs, not a later screenshot of the current implementation | Drive | Source identified; comparable old screenshot and visual acceptance still open. |
| Lounge, Studio (AutoHome) | `cockpit/autohome-reference-themes.css` plus historical AutoHome preview evidence | AutoHome | Source identified; same-state old screenshot and visual acceptance open. |
| Legacy original palette/scene set | `docs/DRIVE_THEME_BIBLE.md` (eight palette and eight scene specifications) and original handoff captures | Legacy Drive where retained | Document what is still selectable before promising restoration; no inferred approval from source names. |
| On the Road | Original `on-the-road-390.png` and `on-the-road-1280.png` (actual stored dimensions 322×722 and 1152×404) | Drive, map-first, portrait and landscape | Exposed missing wide music art; first targeted improvement only. Reference maps are illustrative; a real map continues to use the actual navigation renderer. |
| 32 CarMate-inspired cm-* choices | Exact matching WebP pair per ID under CarMate `assets/launcher-theme-previews/` and `portrait/`; source archive hash in Phase 01 visual intake | AutoHome reference composition; Drive adaptations must retain Drive safety/geometry | All 32 apply, persist and honor the safety lock in actual packaged Chromium surfaces at two sizes. Color application is not composition parity. No original artwork bundled. |

## How to measure

1. Save expected and actual captures with the exact theme, surface, viewport, orientation, direction, day/night choice, font rendering and deterministic sample inputs. For references that are crops, use the equivalent crop and record coordinates. Do not stretch a landscape reference to portrait or compare a studio preview to an unrelated mode.
2. Compare bounding boxes of map, controls, media, clock and gauges; type styles, colors, material and static background; then compare pixel similarity of the aligned fixed-content capture or cropped design region. Record a score per reference and orientation, not just for the easiest screen.
3. Mask only genuinely live values or map tile content where an identical fixture is impossible; record mask coverage and inspect that region's geometry separately. Do not pass a mismatched framing/header or omit major design regions. Unresolved references and noncomparable images are “not scored,” not evidence above 98%.
4. Independently keep one-tap switches, genuine app-owned data, accessible touch targets, follow the original driving safety guard, and validate installed Android visually. A screenshot in the background is not a functional implementation.

First deltas: keep Drive theme settings reachable in Focus; implement the static wide music motif and keep portrait compact without touching route ownership or playback. Do not declare the visual review finished merely because the behavior checks pass.

The reproducible numeric check is `python3 scripts/promax/promax_visual_pair.py --case "theme / surface / orientation / language / fixture" --reference ref.png --actual packaged.png` (Pillow). It hashes its inputs, refuses mismatched image dimensions, uses a fixed 8/255 per-channel tolerance, reports actual coverage, and excludes at most 10% with an explicit audited binary mask and reason. The pixel gate is not visual approval. The raw Road preview crop and full app screenshot were intentionally rejected as unaligned; no match percentage was assigned to them.

The app's wide rail originally shrank to 36 CSS px under inherited cockpit padding, clipping names such as Weather. The scoped Road rail now has full-width single-line buttons and a short visual label for Faults while retaining the full accessible Diagnostics name. Checked 44 px targets, retained 70% full-height portrait map and original palette override behavior, no replacement of the map or audio owner.
