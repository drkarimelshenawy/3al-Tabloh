# الحلبة · The Circuit

An opt-in theme sharing the cockpit appearance picker and 12×12 board; the five featured themes and existing active choices are unchanged. Select it independently from AutoHome or Drive Mode → Appearance and design → Interface theme → Additional themes. Portrait and landscape placements are stored separately.

- **AutoHome:** separate local race-track background, Garage vehicle, verified live speed (unavailable if no fresh reading), weather, trip and compact media. No force-enabling location, autoplay, or additional downloads. A map tile uses the existing map preview preference. The trip tile only shows distance when statistics are enabled and the existing active trip has a valid reading.
- **Drive Mode:** navigation, speed and Garage card share the parked board. Guidance, waiting and rerouting use a temporary map-first layout showing speed and the map; guidance uses the existing stop button, turn cue, ETA and GPS marker, not a second navigation session. The parked layout returns unchanged. Existing driver-distraction rules still prevent editing during guidance and motion.
- **Garage:** no car is baked into the wallpaper. The cockpit reuses the original active vehicle pipeline: existing user photo, applicable registered vehicle art, or the existing Garage preview for the saved shape and color. If unavailable the existing fallback remains honest. No new model packs.
- **Colors:** navy/asphalt, signature orange and restrained cyan. Day/AMOLED and reduced-art settings do not load a decorative wallpaper.

Browser integration: `NODE_PATH=<path containing playwright> CHROMIUM_PATH=<chromium> node tests/circuit-theme-browser.cjs`, using the production WebView staging folder or `TABLOH_TEST_SITE`. Device acceptance remains separate from browser checks.

## Approved reference redraw
The outdoor plates are separate inpainted assets made from the supplied AutoHome straightaway and Drive curve. Keep the sunset perspectives independent. The visible car is still the selected Garage asset; a rear view cannot be fabricated if that vehicle only has a different angle. The existing renderer draws the actual streets and route; the illustrated road line in the reference is never used for directions. The active Drive map shares the established consent and offline boundaries.
