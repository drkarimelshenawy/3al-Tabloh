# Phase 07 — V3 composition correction
Base: 6055a9538c338b7262cd2e7a74c423daf54eb5e9. Uses existing V3 art; no new asset pack.
- Preview occupies the main workbench row; responsive integrated instrument stage replaces individual boxed gauge panels; compact technical readings, larger vehicle, distinct theme composition and wider galleries. Portrait keeps paired readings above the vehicle. Focus layout remains focus. AutoHome preview groups clock, vehicle and existing four non-operational tiles.
- Frame selection follows the selected gauge geometry; minimal/hud/linear do not receive mismatched rings. Light mode uses vector faces except the ivory retro dial. Minimal omits heavy gauge and clock raster ornaments. Linear Motorsport no longer draws an unrelated circular bezel. All readings, sample labels, masks and fallback behavior remain intact.
- Cache catalog and gallery render inputs, keep selected states current, use neutral catalog thumbnails, avoid repeated gauge/vehicle/clock redraws for unrelated settings, release deferred observers before replacing galleries.
- No change to app production files, settings schema, live telemetry, source images or existing Asset Manager. No new asset downloads. No merge or publication. [skip ci] preserves Actions minutes.
- Local Chromium/Android visual acceptance and comparable timings remain required; do not infer performance gains solely from reduced rebuilds.

Follow-up: selected wallpapers remain visible through the instrument stage; expanded modal preview moves the actual existing live DOM and restores its original position and focus when closed. OLED standby offset is applied to the full-screen content as well. Browser test includes expanded modal open/close, single preview and restoration. No new art.
