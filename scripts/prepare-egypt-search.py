#!/usr/bin/env python3
"""Prepare separate Egypt offline search indexes from licensed OSM GeoJSONSeq.
Requires Shapely 2 and SQLite FTS4. Does not download or publish any data.
"""
import argparse
import gzip
import hashlib
import json
import math
import re
import shutil
import sqlite3
import tempfile
import unicodedata
from datetime import date
from pathlib import Path

from shapely import make_valid
from shapely.geometry import shape
from shapely.strtree import STRtree

CODES = set('sin js asn ba mt wad alx is suz gh fym bns mn ast shg kn lx gz mnf bh c kb dk dt kfs pts shr'.split())
ATTRIBUTION = '© OpenStreetMap contributors — https://www.openstreetmap.org/copyright'
BOUNDARIES = 'geoBoundaries EGY-ADM1-46179711, OpenStreetMap and Wambacher (ODbL-1.0)'
CHUNK = 2 * 1024 * 1024
CATEGORY_TERMS = {'amenity:pharmacy': 'صيدلية pharmacy', 'amenity:hospital': 'مستشفى hospital',
                  'amenity:clinic': 'عيادة clinic', 'amenity:fuel': 'بنزينة محطة وقود fuel petrol',
                  'amenity:parking': 'موقف جراج parking', 'amenity:police': 'شرطة police',
                  'amenity:restaurant': 'مطعم restaurant', 'amenity:cafe': 'مقهى كافيه cafe',
                  'shop:supermarket': 'سوبر ماركت supermarket', 'railway:station': 'محطة قطار railway station'}


def describe(path):
    with path.open('rb') as stream:
        return {'bytes': path.stat().st_size, 'sha256': hashlib.file_digest(stream, 'sha256').hexdigest()}


def normalized(value):
    value = unicodedata.normalize('NFKC', value).casefold().translate(str.maketrans('أإآٱىیكکة', 'ااااييككه'))
    return ' '.join(''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c if c.isalnum() else ' '
                            for c in value if unicodedata.category(c) != 'Mn' and c != 'ـ').split())


def clean(value):
    return ' '.join(value.split())[:240] if isinstance(value, str) else ''


def row(feature):
    properties = feature.get('properties') or {}
    if not isinstance(properties, dict):
        raise ValueError('Invalid OSM properties')
    get = lambda key: clean(properties.get(key))
    name = get('name:ar') or get('name') or get('name:en')
    en = get('name:en')
    address = ' '.join(filter(None, (get('addr:street'), get('addr:housenumber'), get('addr:suburb'), get('addr:district'), get('addr:city'))))
    category = next((k + ':' + get(k) for k in ('amenity', 'shop', 'healthcare', 'tourism', 'office', 'leisure', 'railway', 'place', 'highway') if get(k)), '')
    if not name and get('addr:street') and get('addr:housenumber'):
        name = get('addr:street') + ' ' + get('addr:housenumber')
    if not name or not (category or address):
        return None
    if not feature.get('geometry'):
        return None
    geom = make_valid(shape(feature['geometry']))
    if geom.is_empty:
        return None
    p = geom.representative_point()
    if not (math.isfinite(p.x) and math.isfinite(p.y) and 24 <= p.x <= 37.5 and 21.5 <= p.y <= 33):
        return None
    terms = normalized(' '.join(filter(None, (name, en, get('name'), get('alt_name'), get('official_name'), address, category, CATEGORY_TERMS.get(category, '')))))
    if not terms:
        return None
    return p, (name, en, address, category, p.x, p.y, terms)


def regions_from(path, expected=CODES):
    regions = {}
    for feature in json.loads(path.read_text(encoding='utf8'))['features']:
        props = feature['properties']
        iso = props['shapeISO'].lower()
        if not re.fullmatch(r'eg-[a-z0-9]{1,4}', iso) or iso in regions:
            raise ValueError('Invalid or duplicate governorate')
        polygon = make_valid(shape(feature['geometry']))
        if polygon.is_empty or polygon.area <= 0 or not polygon.is_valid:
            raise ValueError('Invalid governorate geometry')
        regions[iso] = (clean(props['shapeName']), polygon)
    if set(regions) != {'eg-' + code for code in expected}:
        raise ValueError('Governorate set does not match the expected catalog')
    return regions


def build(source, boundaries, output, source_url, updated, expected=CODES):
    if output.exists():
        raise FileExistsError(output)
    if not source_url.startswith('https://') or not date.fromisoformat(updated).isoformat() == updated:
        raise ValueError('HTTPS source URL and ISO snapshot date required')
    source_meta, boundary_meta = describe(source), describe(boundaries)
    regions = regions_from(boundaries, expected)
    ids = sorted(regions)
    tree = STRtree([regions[k][1] for k in ids])
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.search-', dir=output.parent) as tmp:
        work = Path(tmp); publish = work / 'publish'; publish.mkdir()
        dbs = {}
        try:
            for k in ids:
                db = sqlite3.connect(work / (k + '.sqlite')); dbs[k] = db
                db.executescript('''CREATE TABLE places(id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_en TEXT NOT NULL,
                    address TEXT NOT NULL, category TEXT NOT NULL, lon REAL NOT NULL, lat REAL NOT NULL, terms TEXT NOT NULL,
                    UNIQUE(name,name_en,address,category,lon,lat));
                    CREATE VIRTUAL TABLE search USING fts4(terms, tokenize=unicode61);''')
            with source.open(encoding='utf8') as stream:
                for line in stream:
                    if not line.strip():
                        continue
                    feature = json.loads(line.lstrip('\x1e'))
                    if feature.get('type') != 'Feature':
                        raise ValueError('Expected one GeoJSON Feature per line')
                    item = row(feature)
                    if item is None:
                        continue
                    point, values = item
                    # Preserve boundary matches in both adjacent regions; never assign by bounding box alone.
                    for i in tree.query(point, predicate='intersects'):
                        dbs[ids[int(i)]].execute('INSERT OR IGNORE INTO places(name,name_en,address,category,lon,lat,terms) VALUES (?,?,?,?,?,?,?)', values)
            catalog = []
            for k in ids:
                db = dbs[k]
                db.execute('INSERT INTO search(docid,terms) SELECT id,terms FROM places ORDER BY id')
                db.execute('INSERT INTO search(search) VALUES (\'optimize\')'); db.commit()
                count = db.execute('SELECT count(*) FROM places').fetchone()[0]
                if not count or db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok' or db.execute('SELECT count(*) FROM search').fetchone()[0] != count:
                    raise ValueError('Missing or invalid search data for ' + k)
                db.close()
                raw = work / (k + '.sqlite'); gz = work / (k + '.sqlite.gz')
                with raw.open('rb') as inp, gz.open('wb') as out, gzip.GzipFile(filename='', fileobj=out, mode='wb', mtime=0) as zipped:
                    shutil.copyfileobj(inp, zipped)
                pack = publish / (k + '-search-' + updated.replace('-', '')); pack.mkdir()
                parts = []
                with gz.open('rb') as inp:
                    for n, payload in enumerate(iter(lambda: inp.read(CHUNK), b'')):
                        part = pack / ('places.sqlite.gz.%04d' % n); part.write_bytes(payload)
                        parts.append({'file': part.name, **describe(part)})
                manifest = {'schema': 'tabloh-search-sqlite/1', 'id': pack.name, 'name': regions[k][0], 'governorate': k,
                            'updated': updated, 'records': count, 'bounds': list(regions[k][1].bounds),
                            'source': source_url, 'sourceExport': source_meta, 'boundarySource': BOUNDARIES, 'boundaryFile': boundary_meta,
                            'license': 'ODbL-1.0', 'attribution': ATTRIBUTION,
                            'database': {'name': 'places.sqlite', **describe(raw)},
                            'compressed': {'name': 'places.sqlite.gz', **describe(gz)}, 'chunks': parts}
                (pack / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
                catalog.append({'id': pack.name, 'governorate': k, 'records': count, 'bytes': gz.stat().st_size})
            (publish / 'catalog.json').write_text(json.dumps({'schema': 'tabloh-search-catalog/1', 'packages': catalog}, indent=2) + '\n')
            publish.rename(output)
            return catalog
        finally:
            for db in dbs.values():
                db.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='OSM GeoJSONSeq export (UTF-8)')
    parser.add_argument('boundaries', type=Path, help='Pinned Egypt ADM1 GeoJSON')
    parser.add_argument('output', type=Path, help='New immutable output directory')
    parser.add_argument('--source-url', required=True, help='Original licensed OSM extract URL')
    parser.add_argument('--updated', required=True, help='Actual source snapshot date YYYY-MM-DD')
    args = parser.parse_args()
    print(json.dumps(build(args.source, args.boundaries, args.output, args.source_url, args.updated), ensure_ascii=False))
