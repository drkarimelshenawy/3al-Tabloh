# Cairo–Suez balanced trip package

The Shortbread PMTiles file and Valhalla routing extract cover the reference Cairo–Suez route and its 1,500 m buffer. The manifest lists the actual zoom-14 vector tile columns present on each row. Chunk numbers start at zero for each file. Concatenate the chunks in manifest order, verify the complete file digests and decompress the routing tar before opening it with the native actor.

Map and routing data © OpenStreetMap contributors, licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source extracts are from [Geofabrik Egypt](https://download.geofabrik.de/africa/egypt.html). See [source fingerprints and measurements](../../benchmarks/offline-egypt/evidence-2026-12-09.json) and the [build procedure](../../benchmarks/offline-egypt/README.md).
