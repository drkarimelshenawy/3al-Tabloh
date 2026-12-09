# Cairo–Suez trip packages

Economy, balanced and extended maps cover the reference route with 500 m, 1,500 m and 3,000 m buffers respectively. All three use the same Valhalla routing extract. Switching coverage downloads only the missing PMTiles file. The original directory name and balanced filenames remain stable for installed clients.

The manifest lists the zoom-14 vector tile columns present on each row per map. Each file uses independently numbered chunks starting at zero. Concatenate each set in order and verify its full SHA-256. Decompress the graph and verify its installed SHA-256 before opening it with the native actor.

Map and routing data © OpenStreetMap contributors, licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source extracts are from [Geofabrik Egypt](https://download.geofabrik.de/africa/egypt.html). See [source fingerprints and measurements](../../benchmarks/offline-egypt/evidence-2026-12-09.json) and the [build procedure](../../benchmarks/offline-egypt/README.md).
