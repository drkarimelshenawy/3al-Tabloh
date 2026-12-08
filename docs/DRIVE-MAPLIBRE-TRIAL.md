# Drive Mode — MapLibre on the map card

Enable **Try MapLibre on the card** in Navigation settings. The choice lasts for the current cockpit session. Return to the cockpit to see the vector card. The expanded navigation map uses Leaflet. The vector card is disposed while the expanded map is open or the page is hidden. The card falls back to the original view if the basemap fails or the WebGL context is lost.

OSRM, Photon, destination handling, GPS permissions, on-device routing packs and guidance remain in the navigation session. The trial uses OpenFreeMap vector styles when online, shows the basemap attribution and loads the MapLibre library and worker from the app bundle. OpenFreeMap receives the requests for the viewed tile area following the consent dialog.

For an isolated comparison on the same device, replay local geometry through one renderer at a time with `node tests/map-renderer-comparison-browser.cjs` after installing Playwright and Chromium. Desktop results and the remaining Android Native comparison are documented in [Cockpit Recovery](COCKPIT-RECOVERY-1.0.9.6.md).
