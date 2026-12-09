"""Prepare and verify a local, two-file proof from existing Egypt OSM archives.

Requires pyvalhalla with the same graph format as the supplied Valhalla tiles.
The Shortbread MBTiles and the Valhalla graph are independent inputs.
"""
import argparse
import hashlib
import json
import math
import sqlite3
import tarfile
from pathlib import Path


ATTRIBUTION = "© OpenStreetMap contributors — https://www.openstreetmap.org/copyright"
GRAPH_LEVELS = ((0, 4), (1, 1), (2, 0.25))
MARGINS_METERS = {"economy": 500, "balanced": 1500, "extended": 3000}


def route(actor, start, end):
    return actor.route({
        "locations": [{"lat": p[1], "lon": p[0]} for p in (start, end)],
        "costing": "auto",
        "units": "kilometers",
    })["trip"]


def decode_polyline6(shape):
    point = [0, 0]
    value = shift = field = 0
    points = []
    for character in shape:
        byte = ord(character) - 63
        value |= (byte & 31) << shift
        if byte & 32:
            shift += 5
            continue
        point[field] += ~(value >> 1) if value & 1 else value >> 1
        field = 1 - field
        value = shift = 0
        if field == 0:
            points.append((point[1] / 1e6, point[0] / 1e6))
    if shift or field or len(points) < 2:
        raise ValueError("Invalid route polyline")
    return points


def extents(points, margin):
    for a, b in zip(points, points[1:]):
        south, north = sorted((a[1], b[1]))
        west, east = sorted((a[0], b[0]))
        lat_pad = margin / 110574
        lon_pad = margin / (111000 * math.cos(math.radians(max(abs(south), abs(north)) + lat_pad)))
        yield west - lon_pad, south - lat_pad, east + lon_pad, north + lat_pad


def coords(point, zoom):
    lon, lat = point
    tiles = 1 << zoom
    x = (lon + 180) * tiles / 360
    tms_y = (1 + math.asinh(math.tan(math.radians(lat))) / math.pi) * tiles / 2
    return math.floor(x), math.floor(tms_y)


def tile_keys(boxes, zoom):
    tiles = set()
    for west, south, east, north in boxes:
        x0, y0 = coords((west, south), zoom)
        x1, y1 = coords((east, north), zoom)
        tiles.update((zoom, x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1))
    return sorted(tiles)


def copy_vector_tiles(source, target, boxes):
    with sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True) as upstream, sqlite3.connect(target) as db:
        meta = dict(upstream.execute("SELECT name, value FROM metadata"))
        if meta["format"] != "pbf":
            raise ValueError("A vector MBTiles database is required")
        db.execute("CREATE TABLE metadata (name TEXT NOT NULL PRIMARY KEY, value TEXT NOT NULL)")
        db.execute("""CREATE TABLE tiles(
            zoom_level INTEGER NOT NULL, tile_column INTEGER NOT NULL, tile_row INTEGER NOT NULL,
            tile_data BLOB NOT NULL, PRIMARY KEY (zoom_level, tile_column, tile_row))""")
        meta["name"] = "Egypt offline route sample"
        meta["attribution"] = ATTRIBUTION
        meta["bounds"] = ",".join(str(extreme(values)) for extreme, values in
                                  zip((min, min, max, max), zip(*boxes)))
        meta.pop("center", None)
        db.executemany("INSERT INTO metadata VALUES (?, ?)", sorted(meta.items()))
        count = {}
        for zoom in range(int(meta["minzoom"]), int(meta["maxzoom"]) + 1):
            rows = (
                record for key in tile_keys(boxes, zoom)
                for record in upstream.execute(
                    "SELECT zoom_level, tile_column, tile_row, tile_data FROM tiles "
                    "WHERE zoom_level=? AND tile_column=? AND tile_row=?", key)
            )
            db.executemany("INSERT INTO tiles VALUES (?, ?, ?, ?)", rows)
            count[zoom] = db.execute("SELECT count(*) FROM tiles WHERE zoom_level=?", (zoom,)).fetchone()[0]
        if db.execute("PRAGMA quick_check").fetchone()[0] != "ok" or not count[int(meta["maxzoom"])]:
            raise ValueError("The corridor vector database did not pass validation")
        return count


def select_graph_files(source, boxes):
    files = set()
    for level, size in GRAPH_LEVELS:
        columns = round(360 / size)
        for west, south, east, north in boxes:
            x0, x1 = math.floor((west + 180) / size), math.floor((east + 180) / size)
            y0, y1 = math.floor((south + 90) / size), math.floor((north + 90) / size)
            for x in range(x0, x1 + 1):
                for y in range(y0, y1 + 1):
                    index = y * columns + x
                    # Valhalla groups the decimal tile id into directories of three digits.
                    digits = f"{index:0{9 if level == 2 else 6}d}"
                    stem = "/".join(digits[i:i + 3] for i in range(0, len(digits), 3))
                    candidate = source / f"{level}/{stem}.gph"
                    if candidate.is_file():
                        files.add(candidate)
    return sorted(files)


def stable_info(info):
    info.mtime = 0
    info.uid = info.gid = 0
    info.uname = info.gname = ""
    info.mode = 0o644
    return info


def describe(path):
    with path.open("rb") as stream:
        return {"bytes": path.stat().st_size, "sha256": hashlib.file_digest(stream, "sha256").hexdigest()}


def endpoint(value):
    lon, lat = map(float, value.split(","))
    if not (24 <= lon <= 37.5 and 21.5 <= lat <= 33):
        raise argparse.ArgumentTypeError("Use lon,lat within the Egypt bounding rectangle")
    return lon, lat


def main():
    from valhalla import Actor, get_config
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vector", type=Path, required=True)
    parser.add_argument("--graph-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--start", type=endpoint, required=True)
    parser.add_argument("--end", type=endpoint, required=True)
    parser.add_argument("--coverage", choices=MARGINS_METERS, default="balanced")
    args = parser.parse_args()
    args.output.mkdir()
    full = Actor(get_config(tile_dir=args.graph_dir, tile_extract=""))
    baseline = route(full, args.start, args.end)
    points = [point for leg in baseline["legs"] for point in decode_polyline6(leg["shape"])]
    margin = MARGINS_METERS[args.coverage]
    boxes = list(extents(points, margin))
    vector = args.output / "map.mbtiles"
    tile_counts = copy_vector_tiles(args.vector, vector, boxes)
    graph = args.output / "routing.tar"
    graph_tiles = select_graph_files(args.graph_dir, boxes)
    if not graph_tiles:
        raise ValueError("No compatible routing tiles were found")
    with tarfile.open(graph, "w") as archive:
        for path in graph_tiles:
            archive.add(path, arcname=path.relative_to(args.graph_dir), filter=stable_info)
    packed = Actor(get_config(tile_dir="", tile_extract=graph))
    local_trip = route(packed, args.start, args.end)
    if [leg["shape"] for leg in local_trip["legs"]] != [leg["shape"] for leg in baseline["legs"]]:
        raise ValueError("The selected graph did not reproduce the route geometry")
    result = {
        "start": args.start, "destination": args.end, "marginMeters": margin,
        "distanceKm": local_trip["summary"]["length"], "seconds": local_trip["summary"]["time"],
        "routeSteps": sum(len(leg["maneuvers"]) for leg in local_trip["legs"]),
        "rendering": {"format": "Shortbread 1.0 MBTiles", "tilesByZoom": tile_counts, **describe(vector)},
        "routing": {"format": "Valhalla tile extract", "graphTiles": len(graph_tiles), **describe(graph)},
        "attribution": ATTRIBUTION, "license": "ODbL-1.0",
    }
    (args.output / "manifest.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
