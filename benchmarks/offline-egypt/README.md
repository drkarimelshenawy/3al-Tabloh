# Egypt offline package engineering proof

Inputs are independently verified Geofabrik OSM PBF and Shortbread MBTiles. `evidence-2026-12-09.json` records source links, exact byte counts, SHA-256 digests and the test routes. Attribution is © OpenStreetMap contributors under ODbL 1.0.

1. Install the pinned host tool `pyvalhalla==3.9.3`. Generate the tile config with `get_config(tile_dir=..., tile_extract="")` and prepare a fresh output directory. Set `mjolnir.data_processing.use_admin_db=false` for this right-driving Egypt-only test. This fixture has no time zone database. A release must test admin/time-zone data and time-dependent and vehicle restrictions.
2. Run the package's `valhalla/bin/valhalla_build_tiles -c egypt-config.json egypt.osm.pbf`. Keep the three validated hierarchy folders and exclude builder temporary files from archives.
3. Run `pack-trip.py` against the generated graph directory and verified vector input. Its output uses public test endpoints and separate manifests. It checks that an actor using the generated routing extract reproduces the complete graph's route geometry. Source archives are read-only.
4. Use Protomaps `pmtiles 1.31.2 convert` to create the final `.pmtiles` and `pmtiles verify` for on-disk verification. Package transfer sizes include the PMTiles plus the `gzip -n -3` archive of the graph. The archive is decompressed before a memory-mapped actor opens it.
5. The selected OSM sources provide maps and roads. Test offline place lookup from a separately prepared index and Arabic font resources with networking disabled. Before loading the data in the app, match the Mobile engine's native graph version, test its supported ABIs and 16 KB page size, handle updates atomically, and validate reroute coverage on a real device.

The corridor levels reserve 500 m, 1,500 m and 3,000 m around the sample route. All three hit the same 15 Valhalla graph tiles because the graph has coarser tile boundaries than the vector source. Their differences in size come from the rendering files. The downloadable full-country and corridor artifacts are engineering inputs. They are outside the current app's downloadable catalog.

## Exact selected-route, Android-ready pack

Use a dedicated data host with vetted, licence-compatible inputs; never use the public interactive OSM tiles as an offline download source. The compiler accepts a resolved road GeoJSON LineString, not just two end points. It publishes nothing by itself:

```sh
python benchmarks/offline-egypt/pack-corridor-release.py \
  --route public-test-route.geojson --vector egypt-shortbread.mbtiles \
  --graph-dir compatible-valhalla-tiles --output offline-data/qa-example-v1 \
  --name 'QA example' --updated 2026-12-09 \
  --provenance 'Source locations, dates, SHA-256 and ODbL terms' \
  --probe 31.236,30.051 31.25,30.05
```

The immutable output has economy, balanced and extended PMTiles, a shared verified Valhalla graph, byte-level manifests and checksummed chunks. Use the same ID when publishing the directory to the already configured same-origin data location. Include the manifest in the Android catalog (the Gradle configuration embeds manifests, **not** the map or graph data). Use a new ID to update a published package. Before release, verify the validated provider inputs and that the host serves matching chunks. No dynamic or nationwide generation service is deployed by this change; a route not covered by an approved published pack has no download. Automatic per-route generation needs licensed data provisioning and an explicitly provisioned service.

Host engineering check used the existing Egypt Shortbread archive and Cairo–Suez graph input to compile a distinct 3.212 km public Cairo test corridor from exact route geometry. PMTiles verification and an offline detour route passed for all three variants. Payloads: economy 36,494,939 B, balanced 37,637,648 B, extended 38,254,616 B. The generated QA binaries were not embedded, uploaded, or distributed. Android launch, interruption/restore, map rendering and field operation still need device verification. Full vector map rendering from the package uses the Android map option; the default Leaflet map can use downloaded roads for rerouting but does not display the downloaded vector basemap.
