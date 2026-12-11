# Android map comparison

In Drive Mode → Navigation settings → Map and location, Leaflet (raster tiles) is the default. MapLibre (vector rendering) uses the real guidance screen. When the current map has already opened, leave Drive Mode and reopen it to apply the saved selection. Selection is ignored while a route request or live guidance is active. The separate MapLibre preview is view-only.

Both renderers use the same configured Android routing provider, with the same Photon address search; the selection changes map drawing, not route geometry. Release builds without a configured service preserve the existing Leaflet route behavior; MapLibre can still use a compatible locally installed routing graph. Without either, MapLibre explains why it cannot calculate a route.

The private owner 1.1.1 QA build opts into the existing OSRM demo as a shared routing source for limited non-commercial comparison only. Do not publish, promote, or push that APK through AppCore. A public release needs a suitable configured provider. See the [OSRM demo policy](https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server).

For on-device comparison, test with the same destination, starting point and recorded GPS trace while stationary. Check street/address results, selecting a result, route preview, Start, recenter/zoom, instructions, continuous marker motion at turns and U-turns, rerouting, return to the map after leaving it, and the absence of two live renderers. Record stutters and load times before choosing a default. Automated fixtures verify search and routing UI and calls to the Android bridge; they are not a measurement of Android rendering.
