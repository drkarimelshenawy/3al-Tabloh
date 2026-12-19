# Pro Max navigation: Android renderer and routing

On supported Android devices, MapLibre is the default when there is no saved choice. An explicit Leaflet choice is preserved. The setting replaces the map in-place while parked and when no route request or guidance is active. This is not a change of navigation provider or consent.

## Enable the online provider for Android

There is no public or demo Valhalla endpoint bundled in the repository. Deploy an authorized HTTPS Valhalla service using a host-compatible Egypt road graph and provide its complete POST route endpoint to the Android build via `TABLOH_VALHALLA_ENDPOINT` (for example, `https://routing.example.test/route`). Run the same configuration with both `scripts/configure-android.cjs` and its `--check` validation. The generated WebView CSP permits the exact endpoint origin; the endpoint must allow the packaged app origin by CORS. Do not include credentials or tokens in URLs. If a server handles routing for the app, avoid recording route endpoints in its application/access logs and document who operates it.

When configured, both MapLibre and Leaflet use the same Valhalla transport for an ordinary online route. The request uses Valhalla's OSRM-compatible response format and GeoJSON geometry, and requires the existing map/routing consent. In the standard offline path there is no network call. Existing specialized motorcycle and multi-stop plans continue to use the installed Valhalla graph; they do not silently substitute an ordinary online car route. Legacy Leaflet behavior is unchanged for unconfigured builds. Do not combine the owner-demo flag with a Valhalla endpoint.

## Acceptance before signing an Android release with the new default

1. Confirm that the authorized endpoint is present in the final packaged Android config and reachable from the release WebView. Verify that no demo host receives the MapLibre route.
2. On Android without any downloaded routing graph, preview and start a route to Damanhur and an inter-governorate route. Confirm the actual provider is Valhalla and the line, maneuver instructions and ETA agree.
3. On Android with a covering graph and no connection, repeat a local route and a supported motorcycle or multi-stop route. Confirm that no online request is made, and report absent coverage explicitly.
4. While parked, switch MapLibre → Leaflet → MapLibre within the same screen and verify the chosen point, current preview, GPS and 3D setting persist. Verify switching is blocked during active guidance.

The repository charts and hosted downloads are data assets, not a running Valhalla service. The browser and unit fixtures do not replace the resolved online service check or the Android device test above.
