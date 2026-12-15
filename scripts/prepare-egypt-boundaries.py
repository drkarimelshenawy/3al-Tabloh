#!/usr/bin/env python3
"""Prepare exact pinned ADM1 geometry for offline governorate map selection.
Uses only the preserved input GeoJSON; does not regenerate any map or graph.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

from shapely import make_valid
from shapely.geometry import mapping, shape

SOURCE = 'geoBoundaries EGY-ADM1-46179711, OpenStreetMap and Wambacher (ODbL-1.0)'
MAX_BYTES = 12 * 1024 * 1024


def prepare(source, repo, expected_sha):
    raw = source.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != expected_sha.lower():
        raise ValueError('Boundary source SHA-256 differs from the preserved input')
    manifests = {}
    for path in sorted(repo.glob('offline-data/eg-*-map-*/manifest.json')):
        m = json.loads(path.read_text(encoding='utf8'))
        code = m['id'].split('-map-')[0]
        if code in manifests or m.get('boundarySource') != SOURCE:
            raise ValueError('Unexpected map boundary provenance')
        manifests[code] = m['maps']['balanced']['bounds']
    if len(manifests) != 27:
        raise ValueError('Expected 27 original map manifests')
    polygons = {}
    for feature in json.loads(raw)['features']:
        code = feature['properties']['shapeISO'].lower()
        geometry = make_valid(shape(feature['geometry']))
        if code not in manifests or code in polygons or geometry.geom_type not in ('Polygon', 'MultiPolygon') or geometry.is_empty or not geometry.is_valid:
            raise ValueError('Invalid or unexpected polygon: ' + code)
        if not all(math.isfinite(v) for v in geometry.bounds) or any(abs(a-b) > 1e-6 for a,b in zip(geometry.bounds, manifests[code])):
            raise ValueError('Boundary extent differs from the original map: ' + code)
        polygons[code] = mapping(geometry)
    if set(polygons) != set(manifests):
        raise ValueError('Boundary catalog does not cover all 27 governorates')
    data = {'schema': 'tabloh-governorate-boundaries/1', 'source': SOURCE, 'sourceSha256': actual,
            'license': 'ODbL-1.0', 'polygons': dict(sorted(polygons.items()))}
    result = (json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf8')
    if len(result) > MAX_BYTES:
        raise ValueError('Exact boundary catalog exceeds bridge limit; do not simplify silently')
    return result


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source', type=Path, help='Preserved original EGY ADM1 GeoJSON')
    p.add_argument('--expected-sha256', required=True, help='Recorded digest of the preserved source')
    p.add_argument('--repo', type=Path, default=Path(__file__).resolve().parents[1])
    p.add_argument('--output', type=Path, required=True)
    a = p.parse_args()
    result = prepare(a.source, a.repo, a.expected_sha256)
    with a.output.open('xb') as stream:
        stream.write(result)
    print(json.dumps({'bytes': len(result), 'sha256': hashlib.sha256(result).hexdigest(), 'governorates': 27}))
