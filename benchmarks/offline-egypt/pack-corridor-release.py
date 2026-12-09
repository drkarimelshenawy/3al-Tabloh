#!/usr/bin/env python3
"""Build hosted Android-ready map + road packages around an exact chosen GeoJSON route.

Run on a host with pinned compatible Valhalla tiles, ODbL Shortbread MBTiles and
the pinned pmtiles CLI. It never fetches tiles, publishes or sends a route.
"""
import argparse
import gzip
import hashlib
import importlib.util
import json
import math
import re
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile
from datetime import date
from pathlib import Path

spec = importlib.util.spec_from_file_location("pack_trip", Path(__file__).with_name("pack-trip.py"))
trip = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trip)
MIN_MARGIN = trip.MARGINS_METERS["economy"]
COVERAGE_ZOOM = 14
CHUNK_BYTES = 2 * 1024 * 1024
MAX_TILES = 3000


def selected_line(data):
    if data.get("type") == "Feature":
        data = data.get("geometry") or {}
    if data.get("type") != "LineString":
        raise ValueError("Provide the exact chosen route as a GeoJSON LineString or Feature")
    points = data.get("coordinates")
    if not isinstance(points, list) or not 2 <= len(points) <= 50000:
        raise ValueError("Invalid or oversized route")
    clean = []
    for point in points:
        if (not isinstance(point, list) or len(point) != 2 or
                any(type(value) not in (int, float) or not math.isfinite(value) for value in point) or
                not (24 <= point[0] <= 37.5 and 21.5 <= point[1] <= 33)):
            raise ValueError("Choose a valid route inside the Egypt input bounds")
        if not clean or tuple(point) != clean[-1]:
            clean.append(tuple(point))
    if len(clean) < 2:
        raise ValueError("Route should contain at least two different points")
    # Bound archive planning: rejecting sparse or unreasonable segments is safer
    # than claiming coverage for the straight chords between disconnected points.
    for a, b in zip(clean, clean[1:]):
        if math.hypot(a[0]-b[0], a[1]-b[1]) > .15:
            raise ValueError("Supply road geometry, not sparse waypoints")
    return clean


def coverage_rows(database, expected):
    def spans(columns):
        out = []
        for col in sorted(set(columns)):
            if out and out[-1][1] == col - 1:
                out[-1][1] = col
            else:
                out.append([col, col])
        return out

    with sqlite3.connect(database.resolve().as_uri()+"?mode=ro", uri=True) as db:
        available = {(COVERAGE_ZOOM, x, tms_y) for x, tms_y in
                     db.execute("SELECT tile_column,tile_row FROM tiles WHERE zoom_level=?", (COVERAGE_ZOOM,))}
    if expected - available:
        raise ValueError(f"Input map has {len(expected-available)} missing detail tiles in the corridor")
    rows = {}
    for _, x, tms_y in available:
        rows.setdefault(str((1 << COVERAGE_ZOOM)-1-tms_y), []).append(x)
    return {row: spans(columns) for row, columns in rows.items()}


def map_keys(points, margin):
    boxes = list(trip.extents(points, margin))
    keys = set(trip.tile_keys(boxes, COVERAGE_ZOOM))
    if len(keys) > MAX_TILES:
        raise ValueError(f"Corridor too large: {len(keys)} detail tiles")
    return boxes, keys


def validate_routes(actor, points, probes, detail_keys):
    for start, end in [(points[0], points[-1]), *probes]:
        result = trip.route(actor, start, end)
        geometry = [p for leg in result["legs"] for p in trip.decode_polyline6(leg["shape"])]
        if set(trip.tile_keys(trip.extents(geometry, 0), COVERAGE_ZOOM)) - detail_keys:
            raise ValueError("An offline route escaped the downloaded corridor coverage")
        if (math.hypot(geometry[0][0]-start[0], geometry[0][1]-start[1]) > .0025 or
                math.hypot(geometry[-1][0]-end[0], geometry[-1][1]-end[1]) > .0025):
            raise ValueError("Routing engine did not find a nearby road for a probe")


def release_file(source, target, chunks):
    with source.open("rb") as stream:
        for n, payload in enumerate(iter(lambda: stream.read(CHUNK_BYTES), b"")):
            filename = f"{source.name}.{n:02}"
            (target / filename).write_bytes(payload)
            chunks.append({"source": source.name, "file": filename, "bytes": len(payload),
                           "sha256": hashlib.sha256(payload).hexdigest()})
    return {"name": source.name, **trip.describe(source)}


def write_release(args, actor_factory):
    points = selected_line(json.loads(args.route.read_text(encoding="utf8")))
    boxes, _ = map_keys(points, trip.MARGINS_METERS["extended"])
    files = trip.select_graph_files(args.graph_dir, boxes)
    if not files:
        raise ValueError("No compatible graph tiles cover this route")
    if args.output.exists():
        raise ValueError("Refusing to overwrite an immutable corridor ID")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="tabloh-corridor-", dir=args.output.parent) as temp:
        work = Path(temp)
        publish = work/"publish"
        publish.mkdir()
        graph_file = work/"routing.tar"
        with tarfile.open(graph_file, "w") as archive:
            for filename in files:
                archive.add(filename, arcname=filename.relative_to(args.graph_dir), filter=trip.stable_info)
        expanded = trip.describe(graph_file)
        if expanded["bytes"] > 1000 * 1024 * 1024:
            raise ValueError("Expanded road data exceed the Android package safety limit")
        local = actor_factory(graph_file)
        manifest = {"id": args.output.name, "name": args.name, "updated": args.updated,
                    "license": "ODbL-1.0", "attribution": "© OpenStreetMap contributors",
                    "coverageZoom": COVERAGE_ZOOM, "maps": {}, "chunks": []}
        for profile, margin in trip.MARGINS_METERS.items():
            boxes, expected = map_keys(points, margin)
            validate_routes(local, points, args.probe, expected)
            mbtiles = work/(profile+".mbtiles")
            trip.copy_vector_tiles(args.vector, mbtiles, boxes)
            rows = coverage_rows(mbtiles, expected)
            pmtiles = work/("map.pmtiles" if profile == "balanced" else f"map-{profile}.pmtiles")
            subprocess.run([args.pmtiles, "convert", str(mbtiles), str(pmtiles)], check=True)
            subprocess.run([args.pmtiles, "verify", str(pmtiles)], check=True)
            manifest["maps"][profile] = {**release_file(pmtiles, publish, manifest["chunks"]),
                                         "coverageRows": rows, "marginMeters": margin}
        packed_graph = work/"routing.tar.gz"
        with graph_file.open("rb") as src, packed_graph.open("wb") as dst:
            with gzip.GzipFile(filename="", fileobj=dst, mode="wb", compresslevel=3, mtime=0) as z:
                shutil.copyfileobj(src, z)
        manifest["graph"] = {**release_file(packed_graph, publish, manifest["chunks"]),
                             "installedBytes": expanded["bytes"], "installedSha256": expanded["sha256"]}
        (publish/"manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+"\n", encoding="utf8")
        (publish/"README.md").write_text(
            "# Licensed navigation package\n\n"
            "© OpenStreetMap contributors. ODbL-1.0; see https://www.openstreetmap.org/copyright.\n\n"
            f"Data update: {args.updated}. Source snapshots: {args.provenance}.\n"
            "Compressed transfer bytes are recorded in manifest.json, separately from installed road bytes.\n"
            "Use only within verified map/route coverage. No live traffic or full POI coverage.\n",
            encoding="utf8")
        publish.rename(args.output)
    return {name: item["bytes"]+manifest["graph"]["bytes"] for name,item in manifest["maps"].items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--route", type=Path, required=True, help="exact chosen GeoJSON road geometry")
    parser.add_argument("--vector", type=Path, required=True, help="licensed Shortbread MBTiles")
    parser.add_argument("--graph-dir", type=Path, required=True, help="compatible Valhalla graph tree")
    parser.add_argument("--output", type=Path, required=True, help="immutable, versioned directory under offline-data/")
    parser.add_argument("--name", required=True)
    parser.add_argument("--updated", required=True, type=lambda value: date.fromisoformat(value).isoformat())
    parser.add_argument("--provenance", required=True, help="license, source URLs, source dates and digests")
    parser.add_argument("--probe", action="append", nargs=2, type=trip.endpoint, metavar=("FROM", "TO"), required=True,
                        help="one or more genuine detour reroute pairs; lon,lat lon,lat")
    parser.add_argument("--pmtiles", default="pmtiles")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}",args.output.name):
        parser.error("output basename must be a versioned package ID (lowercase ASCII and hyphens)")
    from valhalla import Actor, get_config
    print(json.dumps(write_release(args, lambda graph: Actor(get_config(tile_dir="",tile_extract=graph))),
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
