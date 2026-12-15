#!/usr/bin/env python3
"""Stage validated regional subsets of the already published Egypt Valhalla archive.
No OSM download, graph regeneration, hosting or GitHub writes. Host tests are mandatory.
"""
import argparse
import gzip
import hashlib
import importlib.util
import json
import math
import shutil
import tarfile
import tempfile
from pathlib import Path

CHUNK = 2 * 1024 * 1024
MAX = 1000 * 1024 * 1024
LABELS = {'delta': 'الدلتا', 'canal-sinai': 'القناة وسيناء', 'upper-egypt': 'الصعيد',
          'red-sea': 'البحر الأحمر', 'western-desert': 'الصحراء الغربية'}


def load(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def describe(path):
    with path.open('rb') as stream:
        return {'bytes': path.stat().st_size, 'sha256': hashlib.file_digest(stream, 'sha256').hexdigest()}


def verify_source(path, manifest):
    found = describe(path)
    expected = manifest['graph']
    if found['bytes'] != expected['installedBytes'] or found['sha256'] != expected['installedSha256']:
        raise ValueError('Archive does not match the published Egypt graph')


def validate_cases(cases, region_codes, polygons):
    if not isinstance(cases, list) or not 3 <= len(cases) <= 100:
        raise ValueError('Each group needs 3-100 named real routing probes')
    from shapely.geometry import Point
    modes, names, cross = set(), set(), set()
    multi = False
    for case in cases:
        name, mode, points = case['name'], case['costing'], case['points']
        if not isinstance(name, str) or not name or name in names or mode not in ('auto', 'motorcycle') or not 2 <= len(points) <= 12:
            raise ValueError('Invalid route probe')
        names.add(name); modes.add(mode); multi |= len(points) > 2
        locations = []
        for p in points:
            if len(p) != 2 or not all(type(v) in (int, float) and math.isfinite(v) for v in p):
                raise ValueError('Invalid probe coordinates')
            matched = {code for code in region_codes if polygons[code].covers(Point(p))}
            if not matched:
                raise ValueError('Probe point outside the proposed governorates: ' + name)
            locations.append(matched)
        if any(a.isdisjoint(b) for a,b in zip(locations,locations[1:])):
            cross.add(mode)
    if modes != {'auto', 'motorcycle'} or not multi or cross != modes:
        raise ValueError('Require cross-governorate car and motorcycle probes and a multi-stop route')


def compare(baseline, candidate):
    if len(baseline) != len(candidate):
        raise ValueError('Missing regional probe results')
    for full, local in zip(baseline, candidate):
        if full['name'] != local['name'] or full['legs'] != local['legs'] or full['costing'] != local['costing']:
            raise ValueError('Regional route differs in stops or profile')
        for field, ratio in [('distanceKm', 1.10), ('seconds', 1.15)]:
            a,b = full[field],local[field]
            if not all(isinstance(x, (int,float)) and math.isfinite(x) and x > 0 for x in (a,b)) or b > a*ratio:
                raise ValueError('Regional route exceeds baseline tolerance: ' + full['name'] + ' / ' + field)


def check_actor(actor_factory, routecheck, archive, cases):
    actor = actor_factory(archive)
    try:
        return routecheck(actor, cases)
    finally:
        close = getattr(actor, 'close', None)
        if callable(close):
            close()


def build_group(archive, files, parent, label, codes, cases, baseline, out, actor_factory, routecheck):
    if not files:
        raise ValueError('Regional archive would be empty')
    with tempfile.TemporaryDirectory(prefix='.regional-', dir=out.parent) as tmp:
        root = Path(tmp); raw = root/'routing.tar'; compressed = root/'routing.tar.gz'
        with tarfile.open(raw,'w') as target:
            for member in sorted(files,key=lambda m:m.name):
                info = tarfile.TarInfo(member.name); info.size = member.size; info.mode = 0o644
                with archive.extractfile(member) as stream:
                    target.addfile(info,stream)
        if raw.stat().st_size > MAX:
            raise ValueError('Regional graph exceeds installed storage limit')
        checks = check_actor(actor_factory,routecheck,raw,cases)
        compare(baseline,checks)
        with raw.open('rb') as inp, compressed.open('wb') as dest, gzip.GzipFile(filename='',fileobj=dest,mode='wb',mtime=0,compresslevel=3) as zipped:
            shutil.copyfileobj(inp,zipped)
        if compressed.stat().st_size >= parent['graph']['bytes']:
            raise ValueError('Regional group does not reduce the download size')
        stage = root/'package'; stage.mkdir(); chunks=[]
        with compressed.open('rb') as stream:
            for i, data in enumerate(iter(lambda:stream.read(CHUNK),b'')):
                file = stage/('routing.tar.gz.%04d' % i); file.write_bytes(data)
                chunks.append({'file':file.name,'source':'routing.tar.gz',**describe(file)})
        installed = describe(raw)
        manifest = {'schema':'tabloh-routing-graph/1','id':out.name,'name':'طرق '+LABELS[label],
                    'updated':parent.get('updated','2026-12-15'),'license':parent['license'],'attribution':parent['attribution'],
                    'source':parent['source'],'sourceSha256':parent['sourceSha256'],'parentGraphSha256':parent['graph']['installedSha256'],
                    'governorates':sorted(codes),'graphTiles':len(files),'hostProbes':checks,'baselineProbes':baseline,
                    'graph':{'name':'routing.tar.gz',**describe(compressed),'installedBytes':installed['bytes'],'installedSha256':installed['sha256']},
                    'chunks':chunks,'coverage':'One connected candidate group; host probes passed, Android validation still required.'}
        (stage/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        stage.rename(out)
        return manifest


def run(repo, graph, probes, output, groups):
    if output.exists():
        raise FileExistsError(output)
    study = load(repo/'scripts/study-egypt-routing-groups.py')
    prep = load(repo/'scripts/prepare-egypt-routing.py'); trip = prep.load_helper()
    parent = json.loads((repo/'offline-routing-data/eg-egypt-routing-20261215/manifest.json').read_text())
    verify_source(graph,parent)
    boundaries = json.loads((repo/'offline-data/egypt-governorate-boundaries.json').read_text())
    if boundaries['schema'] != 'tabloh-governorate-boundaries/1' or len(boundaries['polygons']) != 27:
        raise ValueError('Exact governorate polygon catalog required')
    from shapely.geometry import shape
    polygons = {code:shape(g) for code,g in boundaries['polygons'].items()}
    if set(polygons) != set(parent['governorates']) or any(g.is_empty or not g.is_valid for g in polygons.values()):
        raise ValueError('Boundary catalog differs from published network')
    cases_by_group = json.loads(probes.read_text())
    from valhalla import Actor, get_config
    actor_factory = lambda path:Actor(get_config(tile_dir='',tile_extract=path))
    routecheck = lambda actor,cases:prep.verify_routes(actor,cases,trip)
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.regional-release-',dir=output.parent) as tmp:
        stage = Path(tmp)/'release'; stage.mkdir(); results=[]
        with tarfile.open(graph,'r:') as archive:
            files = [m for m in archive.getmembers() if m.isfile() and m.name != "index.bin"]
            if len(files)!=parent['graphTiles'] or len({m.name for m in files})!=len(files) or any(study.tile_bounds(m.name) is None for m in files):
                raise ValueError('Unexpected Valhalla tile archive')
            for label in groups:
                codes = {'eg-'+code for code in study.GROUPS[label].split()}
                cases = cases_by_group[label]; validate_cases(cases,codes,polygons)
                boxes = [polygons[c].bounds for c in codes]
                selected = [m for m in files if study.overlaps_any(study.tile_bounds(m.name),boxes)]
                baseline = check_actor(actor_factory,routecheck,graph,cases)
                m = build_group(archive,selected,parent,label,codes,cases,baseline,stage/('eg-'+label+'-routing-20261215'),actor_factory,routecheck)
                results.append({'id':m['id'],'tiles':m['graphTiles'],'compressedBytes':m['graph']['bytes'],'installedBytes':m['graph']['installedBytes'],'hostProbes':len(m['hostProbes'])})
        report = {'schema':'tabloh-regional-graph-report/1','parentGraphSha256':parent['graph']['installedSha256'],'groups':results,
                  'androidAccepted':False,'published':False}
        (stage/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        stage.rename(output)
        return report


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('graph',type=Path,help='Existing uncompressed routing.tar matching the published SHA-256')
    p.add_argument('probes',type=Path,help='JSON mapping group names to actual route probes')
    p.add_argument('output',type=Path,help='New staging directory; no automatic publishing')
    p.add_argument('--repo',type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument('--group',action='append',choices=LABELS,help='Repeat to select groups; default all five')
    a=p.parse_args(); groups=list(dict.fromkeys(a.group or LABELS))
    print(json.dumps(run(a.repo,a.graph,a.probes,a.output,groups),ensure_ascii=False,indent=2))

