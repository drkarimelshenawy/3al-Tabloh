#!/usr/bin/env python3
"""Stage a separate connected Valhalla graph from ready licensed graph tiles.
The result is a provisioning artifact, not an Android package until runtime integration.
Requires the existing pack-trip.py and a matching host Valhalla engine for real probes.
"""
import argparse
import gzip
import importlib.util
import json
import math
import re
import shutil
import tarfile
import tempfile
from datetime import date
from pathlib import Path

MAX_EXPANDED = 1000 * 1024 * 1024
CHUNK = 2 * 1024 * 1024
CODES = {'eg-' + code for code in 'sin js asn ba mt wad alx is suz gh fym bns mn ast shg kn lx gz mnf bh c kb dk dt kfs pts shr'.split()}


def load_helper():
    path = Path(__file__).resolve().parents[1] / 'benchmarks/offline-egypt/pack-trip.py'
    spec = importlib.util.spec_from_file_location('pack_trip', path)
    trip = importlib.util.module_from_spec(spec); spec.loader.exec_module(trip)
    return trip


def probes_from(path):
    cases = json.loads(path.read_text(encoding='utf8'))
    if not isinstance(cases, list) or not cases or len(cases) > 1000:
        raise ValueError('Supply named real-world routing probes')
    modes = set(); multi = False; seen = set()
    for case in cases:
        name, costing, points = case['name'], case['costing'], case['points']
        if not isinstance(name, str) or not name or name in seen or costing not in ('auto', 'motorcycle') or not 2 <= len(points) <= 12:
            raise ValueError('Invalid route probe')
        for p in points:
            if len(p) != 2 or not all(type(v) in (int, float) and math.isfinite(v) for v in p) or not (24 <= p[0] <= 37.5 and 21.5 <= p[1] <= 33):
                raise ValueError('Invalid probe coordinate')
        seen.add(name); modes.add(costing); multi |= len(points) > 2
    if modes != {'auto', 'motorcycle'} or not multi:
        raise ValueError('Require both vehicle profiles and at least one multi-stop probe')
    return cases


def boxes_from(path, selected):
    from shapely import make_valid
    from shapely.geometry import shape
    regions = {}
    for feature in json.loads(path.read_text(encoding='utf8'))['features']:
        code = feature['properties']['shapeISO'].lower()
        polygon = make_valid(shape(feature['geometry']))
        if code in regions or polygon.is_empty or not polygon.is_valid or polygon.area <= 0:
            raise ValueError('Invalid governorate boundary')
        regions[code] = polygon
    if set(regions) != CODES or not selected or not selected <= CODES:
        raise ValueError('Expected the pinned 27 governorate boundary set')
    # Full graph tiles intersect each selected governorate bounding box, including a margin.
    return [(w - .03, s - .03, e + .03, n + .03) for w, s, e, n in (regions[k].bounds for k in sorted(selected))]


def verify_routes(actor, cases, trip):
    checks = []
    for case in cases:
        points = case['points']
        result = actor.route({'locations': [{'lon': p[0], 'lat': p[1]} for p in points],
                              'costing': case['costing'], 'units': 'kilometers'})['trip']
        legs = result['legs']
        if len(legs) != len(points) - 1:
            raise ValueError('Missing route leg: ' + case['name'])
        for leg, start, end in zip(legs, points, points[1:]):
            geometry = trip.decode_polyline6(leg['shape'])
            if any(math.hypot(p[0] - q[0], p[1] - q[1]) > .0025 for p, q in ((geometry[0], start), (geometry[-1], end))):
                raise ValueError('Route endpoint mismatch: ' + case['name'])
            if not leg.get('maneuvers'):
                raise ValueError('No turn instructions: ' + case['name'])
        km, seconds = result['summary']['length'], result['summary']['time']
        if not all(isinstance(v, (int, float)) and math.isfinite(v) and v > 0 for v in (km, seconds)):
            raise ValueError('Invalid route summary: ' + case['name'])
        checks.append({'name': case['name'], 'costing': case['costing'], 'points': points, 'legs': len(legs), 'distanceKm': km, 'seconds': seconds})
    return checks


def build(graph_dir, boundaries, probe_file, output, source_url, source_sha, updated, selected, actor_factory):
    if output.exists():
        raise FileExistsError(output)
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,63}', output.name) or not source_url.startswith('https://') or not re.fullmatch(r'[a-f0-9]{64}', source_sha) or date.fromisoformat(updated).isoformat() != updated:
        raise ValueError('Versioned package ID, source provenance and date required')
    trip = load_helper(); graph_dir = graph_dir.resolve()
    cases = probes_from(probe_file)
    files = trip.select_graph_files(graph_dir, boxes_from(boundaries, selected))
    if not files or any(not p.is_file() or p.is_symlink() or not p.resolve().is_relative_to(graph_dir) for p in files):
        raise ValueError('Missing or unsafe compatible graph tiles')
    if sum(p.stat().st_size for p in files) > MAX_EXPANDED:
        raise ValueError('Expanded graph exceeds current Android storage limit; select connected regional groups')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.routing-', dir=output.parent) as tmp:
        work = Path(tmp); publish = work / 'publish'; publish.mkdir()
        raw = work / 'routing.tar'
        with tarfile.open(raw, 'w') as archive:
            for p in files:
                archive.add(p, arcname=p.relative_to(graph_dir).as_posix(), recursive=False, filter=trip.stable_info)
        if raw.stat().st_size > MAX_EXPANDED:
            raise ValueError('Expanded graph exceeds current Android storage limit')
        actor = actor_factory(raw)
        try:
            checks = verify_routes(actor, cases, trip)
        finally:
            close = getattr(actor, 'close', None)
            if callable(close):
                close()
        gz = work / 'routing.tar.gz'
        with raw.open('rb') as inp, gz.open('wb') as out, gzip.GzipFile(filename='', fileobj=out, mode='wb', mtime=0, compresslevel=3) as zipped:
            shutil.copyfileobj(inp, zipped)
        chunks = []
        with gz.open('rb') as inp:
            for n, data in enumerate(iter(lambda: inp.read(CHUNK), b'')):
                path = publish / ('routing.tar.gz.%04d' % n); path.write_bytes(data)
                chunks.append({'file': path.name, 'source': 'routing.tar.gz', **trip.describe(path)})
        manifest = {'schema': 'tabloh-routing-graph/1', 'id': output.name, 'updated': updated,
                    'governorates': sorted(selected), 'source': source_url, 'sourceSha256': source_sha,
                    'boundaryFile': trip.describe(boundaries), 'license': 'ODbL-1.0', 'attribution': trip.ATTRIBUTION,
                    'graphTiles': len(files), 'graph': {'name': 'routing.tar.gz', **trip.describe(gz),
                    'installedBytes': raw.stat().st_size, 'installedSha256': trip.describe(raw)['sha256']},
                    'chunks': chunks, 'hostProbes': checks, 'coverage': 'Probed routes only; Android engine and actual cross-region coverage require acceptance tests.'}
        (publish / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
        publish.rename(output)
        return manifest


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('graph_dir', type=Path, help='Ready compatible Valhalla tile tree, not PMTiles')
    p.add_argument('boundaries', type=Path)
    p.add_argument('probes', type=Path, help='JSON list of {name,costing,points:[[lon,lat],...]}')
    p.add_argument('output', type=Path)
    p.add_argument('--source-url', required=True)
    p.add_argument('--source-sha256', required=True, help='Verified original source archive digest')
    p.add_argument('--updated', required=True)
    p.add_argument('--region', action='append', help='Governorate ISO code, repeat; defaults to all 27')
    args = p.parse_args()
    from valhalla import Actor, get_config
    print(json.dumps(build(args.graph_dir, args.boundaries, args.probes, args.output, args.source_url,
          args.source_sha256, args.updated, {r.lower() for r in args.region} if args.region else CODES,
          lambda graph: Actor(get_config(tile_dir='', tile_extract=graph))), ensure_ascii=False))
