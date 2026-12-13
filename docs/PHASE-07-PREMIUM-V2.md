# Phase 07 Premium Visual Redesign V2

The baseline is `186547ddaec9edd3fa452ba13fb5f185a9c134fd`.
Open `design-studio/index.html` from a local static server. The standalone studio uses the existing draft store and generic catalogue. The new RPM face option defaults to the chosen theme when absent from an older preset.

| Reference | Implementation | Difference for review |
|---|---|---|
| 01–02, Signature | Blue/cyan ring, dark satin blue, separated instrument and vehicle surfaces | Flat vector scenery and sample-only cockpit; no mock weather, gear, range or route |
| 01, 05, Luxury | Paired champagne analog dials and warm metal surround | Open flat-screen panels; generic vector vehicle |
| 01, 06, Motorsport | Angled speed panel, rising segmented geometry and warm red accent | No fabricated RPM redline or racing telemetry |
| 01, 07, Digital Future | Cyan hexagonal instrument, violet wash, sparse panel edges | No simulated map or live HUD |
| 01, 08, Minimal | Thin arcs, generous spacing, low chrome | Mode is independently selectable; no decorative system alerts |
| 01, 09, Retro | Ivory instrument face, engraved-style ticks, brass rim | No physical bezels or steering wheel |
| 10–11, Speed/RPM libraries | Searchable reusable SVG thumbnails, independent selection and live local draft | RPM sample is opt-in, with an illustrative scale and no redline |
| 03, Clocks/standby/technical | Existing clock options, separate full-screen standby, availability states | Clock is a fixed sample; no service data or production standby gating |
| 03, Wallpapers/AutoHome | CSS backgrounds and launcher group preview | Abstract scenery instead of photographic references; launcher tiles show categories only |
| 12, Vehicle | Search and type filters, 12 generic classes, selected vehicle, colors and available angles | 2D vectors; model results remain descriptive metadata. No OEM renderings or 360° model |
| 01–03, Studio | Category navigation, searchable component panels, independent modes, and accessible draft actions | System typography and existing project logo; no reference graphics in runtime |

The references are conceptual art. Production cockpit, launcher actions, maps, standby gating, telemetry and real Android acceptance require a separate integration decision. The V2 browser suite checks six themes, four modes, both document directions and six viewport sizes. It also exercises component selection, filtering, local photo save/remove, dialog focus, and RPM availability. The existing studio suite covers preset behavior and the core instrument tests cover stale/missing sample semantics. The visual evidence is separate from the application.
