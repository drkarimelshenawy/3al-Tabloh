# Native Drive: featured theme and editor port

Base: 628aa9f568571473f143777cfd2b32eb150f991b.

The five featured themes are generated from the existing Design Studio catalog and board definitions: Obsidian, Silver Light, Titanium Metal, Crystal, Egyptian GT. This port preserves the exact authored supported-card grid positions, palette tokens, theme gauge identity, background selection and corner radii. Native Canvas speedometers interpret the existing gauge faces; they never show invented speed/RPM. Artwork is loaded from the existing packaged wallpaper files, with a safe gradient fallback. Other existing experimental/legacy themes remain untouched in Web Drive; they are not silently treated as featured Native themes.

## Studio
- Theme picker selects a full-screen **live** Native preview, not a save. Apply or Cancel stays visible on the Native dashboard.
- Compact portrait form; two-column landscape form. Display mode, accent, background, gauge face, card corner form, font and size are independently saved per theme and orientation. Selected card accent/shape uses the same editor transaction and undo stack.
- Widgets are rendered by the actual dashboard renderer. Drag follows raw touch movement immediately using native translations; resize changes scale immediately. The grid outline shows whether the snap/swap is available. Dropping commits the grid operation once, cancel restores the visuals, and undo/save/cancel remain available. Touching inside the bottom-right handle performs resize.
- The Native theme state never modifies AutoHome, AutoSmart, or the legacy Web theme settings. Previously saved Native phase 2 layouts remain available through the Old layout action rather than being erased or copied into every theme.
- The shared MapLibre owner receives the selected palette/mode only while the Native surface is active; legacy rendering restores on exit. Existing safety guard remains mandatory for live layout/appearance changes; independent QA remains a design-only editor.

## Validation boundary
Generated catalog, Java model tests, and source compile check with Android API 36 and MapLibre 13.5.5 (Capacitor signatures and generated R represented by compilation fixtures) are not visual/gesture acceptance on an Android device. No APK or GitHub Actions in this batch. The five theme identity interpretations still require side-by-side real portrait/landscape screenshots and actual touch latency checks. Native cards currently supported by the editor are map, speed, clock, media, trip and OBD; legacy optional maintenance/prayer/weather/vehicle art and personal-photo pickers are not yet native implementations. Do not claim pixel-perfect equivalence or production readiness before device QA.
