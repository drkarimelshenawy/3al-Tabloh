"""Build the benchmark's local vector source from the existing licensed Cairo fixture."""
import gzip
import hashlib
import io
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
ASSETS = HERE / "build" / "benchmark-assets"
PACKAGES = HERE / "build" / "benchmark-packages"

def main():
    catalog = json.loads((PROJECT / "assets/offline-regions.json").read_text())
    row = next(region for region in catalog["regions"] if region["id"] == "cairo-centre-qa")
    road_pack = (PROJECT / row["url"].lstrip("/")).read_bytes()
    if len(road_pack) != row["bytes"] or hashlib.sha256(road_pack).hexdigest() != row["sha256"]:
        raise ValueError("The published Cairo graph failed its checksum")
    graph = json.loads(gzip.decompress(road_pack))
    if graph["bounds"] != row["bounds"] or graph["license"].split()[0] != row["license"]:
        raise ValueError("The graph coverage or license differs from the catalog")
    edges = {
        tuple(sorted((tuple(graph["nodes"][edge[0]]), tuple(graph["nodes"][edge[1]]))))
        for edge in graph["edges"]
    }
    data = {
        "type": "FeatureCollection",
        "bbox": graph["bounds"],
        "features": [{"type": "Feature", "properties": {}, "geometry": {
            "type": "MultiLineString", "coordinates": sorted(edges),
        }}],
    }
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    output = io.BytesIO()
    with gzip.GzipFile(filename="", fileobj=output, mode="wb", mtime=0) as compressed_stream:
        compressed_stream.write(raw)
    compressed = output.getvalue()
    ASSETS.mkdir(parents=True, exist_ok=True)
    (ASSETS / "cairo-roads.geojson").write_bytes(raw)
    PACKAGES.mkdir(parents=True, exist_ok=True)
    (PACKAGES / "cairo-roads.geojson.gz").write_bytes(compressed)
    info = {
        "coverage": "cairo-centre-qa",
        "bounds": graph["bounds"],
        "license": graph["license"],
        "source": graph["source"],
        "attribution": graph["attribution"],
        "updated": graph["updated"],
        "uniqueRoadSegments": len(edges),
        "vectorBytes": len(raw),
        "vectorGzipBytes": len(compressed),
        "vectorGzipSha256": hashlib.sha256(compressed).hexdigest(),
        "routingGzipBytes": row["bytes"],
        "routingGzipSha256": row["sha256"],
    }
    (PACKAGES / "cairo-package.json").write_text(json.dumps(info, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(info, ensure_ascii=False))

if __name__ == "__main__":
    main()
