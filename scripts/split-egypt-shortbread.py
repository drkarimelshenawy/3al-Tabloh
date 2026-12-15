#!/usr/bin/env python3
"""Subset a ready-made Geofabrik Shortbread MBTiles archive. Requires Shapely 2."""
import argparse
import hashlib
import json
import math
import re
import sqlite3
import subprocess
import tempfile
from pathlib import Path

from shapely import intersects, make_valid, prepare, union_all
from shapely.geometry import box, shape

ORIGIN = "https://download.geofabrik.de/africa/egypt/egypt-shortbread-1.0.mbtiles"
ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
BOUNDARIES = "geoBoundaries EGY-ADM1-46179711, OpenStreetMap and Wambacher (ODbL-1.0)"


def tile_range(bounds, zoom):
    west, south, east, north = bounds
    count = 1 << zoom

    def x(lon):
        return min(count - 1, max(0, math.floor((lon + 180) * count / 360)))

    def tms(lat):
        lat = min(85.05112878, max(-85.05112878, lat))
        return min(count - 1, max(0, math.floor((1 + math.asinh(math.tan(math.radians(lat))) / math.pi) * count / 2)))

    return zoom, x(west), x(east), tms(south), tms(north)


def tile_extent(x, y, zoom):
    count = 1 << zoom

    def lat(row):
        return math.degrees(math.atan(math.sinh((2 * row / count - 1) * math.pi)))

    return box(360 * x / count - 180, lat(y), 360 * (x + 1) / count - 180, lat(y + 1))


def subset(source, output, name, geometry, zoom_min, zoom_max, source_sha):
    if output.exists():
        raise FileExistsError(output)
    if geometry.is_empty or not geometry.is_valid or geometry.area <= 0:
        raise ValueError(f"Invalid region: {name}")
    prepare(geometry)
    pending = output.with_suffix(".mbtiles.part")
    if pending.exists():
        raise FileExistsError(pending)
    try:
        with sqlite3.connect(pending) as target:
            target.executescript("""
                CREATE TABLE metadata(name TEXT PRIMARY KEY, value TEXT NOT NULL);
                CREATE TABLE tiles(zoom_level INTEGER, tile_column INTEGER,
                    tile_row INTEGER, tile_data BLOB NOT NULL,
                    PRIMARY KEY(zoom_level, tile_column, tile_row)) WITHOUT ROWID;
            """)
            count, first, last = 0, None, None
            for zoom in range(zoom_min, zoom_max + 1):
                rows = source.execute("""
                    SELECT zoom_level, tile_column, tile_row, tile_data FROM tiles
                    WHERE zoom_level=? AND tile_column BETWEEN ? AND ?
                    AND tile_row BETWEEN ? AND ?
                """, tile_range(geometry.bounds, zoom))
                selected = (row for row in rows if intersects(geometry, tile_extent(row[1], row[2], zoom)))
                cursor = target.executemany("INSERT INTO tiles VALUES (?, ?, ?, ?)", selected)
                if cursor.rowcount:
                    count += cursor.rowcount
                    first = zoom if first is None else first
                    last = zoom
            if not count:
                raise ValueError(f"No source tiles for {name}")
            original = dict(source.execute("SELECT name, value FROM metadata"))
            metadata = dict(name=name, type="baselayer", format="pbf", version=original.get("version", "1"),
                            minzoom=str(first), maxzoom=str(last), bounds=",".join(map(str, geometry.bounds)),
                            attribution=ATTRIBUTION, description="Geofabrik Shortbread subset, ODbL-1.0",
                            json=original["json"])
            target.executemany("INSERT INTO metadata VALUES (?, ?)", metadata.items())
        with open(pending, "rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        pending.rename(output)
    except BaseException:
        pending.unlink(missing_ok=True)
        raise
    return dict(file=output.name, name=name, bounds=list(geometry.bounds), tiles=count,
                minZoom=first, maxZoom=last, bytes=output.stat().st_size, sha256=digest,
                license="ODbL-1.0", source=ORIGIN, sourceSha256=source_sha)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("boundaries", type=Path, help="GeoJSON from geoBoundaries EGY ADM1")
    parser.add_argument("output", type=Path, help="New output directory")
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--region", action="append", help="ISO codes such as EG-ALX, repeat to combine")
    selection.add_argument("--bbox", type=float, nargs=4, metavar=("WEST", "SOUTH", "EAST", "NORTH"))
    parser.add_argument("--pmtiles", help="Convert with this go-pmtiles executable and verify the result")
    parser.add_argument("--min-zoom", type=int, default=0)
    parser.add_argument("--max-zoom", type=int, default=14)
    args = parser.parse_args()
    if not 0 <= args.min_zoom <= args.max_zoom <= 18:
        parser.error("Invalid zoom range")
    with args.source.open("rb") as stream:
        source_sha = hashlib.file_digest(stream, "sha256").hexdigest()
    source = sqlite3.connect(args.source.resolve().as_uri() + "?mode=ro", uri=True)
    metadata = dict(source.execute("SELECT name,value FROM metadata"))
    layers = {layer["id"] for layer in json.loads(metadata.get("json", "{}")).get("vector_layers", [])}
    if metadata.get("format") != "pbf" or not {"streets", "water_polygons"}.issubset(layers):
        parser.error("Expected a Shortbread vector MBTiles archive")
    if args.bbox:
        west, south, east, north = args.bbox
        if not (-180 <= west < east <= 180 and -85 <= south < north <= 85):
            parser.error("Invalid bounds")
        regions = [("custom", "Custom area", box(*args.bbox))]
    else:
        regions = []
        for feature in json.loads(args.boundaries.read_text())["features"]:
            prop = feature["properties"]
            iso = prop["shapeISO"]
            if not re.fullmatch(r"EG-[A-Z0-9]{1,4}", iso):
                parser.error("Invalid governorate identifier")
            regions.append((iso, prop["shapeName"], make_valid(shape(feature["geometry"]))))
        if len(regions) != 27 or len({r[0] for r in regions}) != 27:
            parser.error("Expected 27 unique Egyptian governorates")
        if args.region:
            selected = [r for r in regions if r[0] in args.region]
            if {r[0] for r in selected} != set(args.region):
                parser.error("Unknown governorate")
            regions = selected if len(selected) == 1 else [
                ("combined", " / ".join(r[1] for r in selected), union_all([r[2] for r in selected]))
            ]
    if args.output.exists():
        raise FileExistsError(args.output)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".shortbread-", dir=args.output.parent) as directory:
        staging = Path(directory) / "export"
        staging.mkdir()
        rows = []
        for code, name, polygon in regions:
            mbtiles = staging / (code.lower() + ".mbtiles")
            row = subset(source, mbtiles, name, polygon, args.min_zoom, args.max_zoom, source_sha)
            if args.pmtiles:
                converted = mbtiles.with_suffix(".pmtiles")
                subprocess.run([args.pmtiles, "convert", str(mbtiles), str(converted)], check=True)
                subprocess.run([args.pmtiles, "verify", str(converted)], check=True)
                with converted.open("rb") as stream:
                    digest = hashlib.file_digest(stream, "sha256").hexdigest()
                row.update(file=converted.name, bytes=converted.stat().st_size, sha256=digest)
                mbtiles.unlink()
            rows.append(row)
        (staging / "manifest.json").write_text(json.dumps({
            "schema": "tabloh-shortbread-export/1",
            "attribution": ATTRIBUTION,
            "boundarySource": None if args.bbox else BOUNDARIES,
            "maps": rows,
        }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        staging.rename(args.output)
    source.close()


if __name__ == "__main__":
    main()
