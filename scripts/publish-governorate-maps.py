#!/usr/bin/env python3
"""Stage existing, verified governorate PMTiles for the immutable Tabloh catalog."""
import argparse
import hashlib
import json
import math
import re
import tempfile
from pathlib import Path

CHUNK_BYTES = 2 * 1024 * 1024
ISO = re.compile(r"eg-[a-z0-9]{1,4}")
SHA = re.compile(r"[0-9a-f]{64}")
ATTRIBUTION = '© OpenStreetMap contributors — https://www.openstreetmap.org/copyright'

def fail(message):
    raise ValueError(message)

def stage(source: Path, destination: Path, version: str, expected_count=27):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,30}", version):
        fail('Invalid immutable snapshot version')
    source = source.resolve(strict=True)
    destination = destination.resolve()
    if destination.exists():
        raise FileExistsError(destination)
    if source == destination or source in destination.parents:
        fail('Destination must be separate from source exports')
    manifest = json.loads((source / 'manifest.json').read_text(encoding='utf-8'))
    rows = manifest.get('maps')
    if manifest.get('schema') != 'tabloh-shortbread-export/1' or not isinstance(rows, list) or len(rows) != expected_count:
        fail(f'Expected {expected_count} existing governorate exports')
    if not manifest.get('attribution') or not manifest.get('boundarySource'):
        fail('Missing source attribution')
    checked, seen, hashes = [], set(), set()
    for row in rows:
        name = row.get('file', '')
        if not isinstance(name, str) or not name.endswith('.pmtiles') or not ISO.fullmatch(name[:-8]):
            fail('Expected governorate PMTiles filename')
        identifier = name[:-8]
        if identifier in seen:
            fail('Duplicate governorate')
        seen.add(identifier)
        p = source / name
        if p.is_symlink() or not p.is_file():
            fail(f'Missing or unsafe source: {name}')
        if row.get('license') != 'ODbL-1.0' or not isinstance(row.get('source'), str) or not row['source'].startswith('https://download.geofabrik.de/africa/egypt/') or not SHA.fullmatch(str(row.get('sourceSha256',''))):
            fail('Missing or invalid source provenance')
        hashes.add(row['sourceSha256'])
        size = row.get('bytes'); digest = row.get('sha256'); bounds = row.get('bounds')
        if type(size) is not int or size < 127 or size > 1_000_000_000 or not SHA.fullmatch(str(digest)):
            fail('Invalid size or digest')
        if p.stat().st_size != size:
            fail(f'Size mismatch: {name}')
        if not isinstance(bounds, list) or len(bounds) != 4 or not all(type(x) in (int,float) and math.isfinite(x) for x in bounds):
            fail('Invalid bounds')
        w,s,e,n = bounds
        if not (24 <= w < e <= 37 and 20 <= s < n <= 34):
            fail('Bounds outside Egypt envelope')
        z0,z1,tile_count = row.get('minZoom'),row.get('maxZoom'),row.get('tiles')
        if type(z0) is not int or type(z1) is not int or not 0 <= z0 <= z1 <= 18 or type(tile_count) is not int or tile_count <= 0:
            fail('Invalid tile metadata')
        if not isinstance(row.get('name'),str) or not row['name'].strip():
            fail('Missing governorate label')
        checked.append((identifier,p,row))
    if len(hashes) != 1:
        fail('Mixed source snapshots')
    destination.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.tabloh-map-publish-', dir=destination.parent) as tmp:
        output=Path(tmp)/'offline-data'; output.mkdir()
        catalog=[]
        for identifier,p,row in sorted(checked):
            package_id=f'{identifier}-map-{version}'
            folder=output/package_id; folder.mkdir()
            chunks=[]; whole=hashlib.sha256(); total=0
            with p.open('rb') as stream:
                header=stream.read(8)
                if header != b'PMTiles\x03':
                    fail(f'Not a PMTiles v3 file: {p.name}')
                stream.seek(0)
                for index, data in enumerate(iter(lambda:stream.read(CHUNK_BYTES),b'')):
                    filename=f'map.pmtiles.{index:03d}'
                    (folder/filename).write_bytes(data)
                    whole.update(data); total+=len(data)
                    chunks.append(dict(file=filename,source='map.pmtiles',bytes=len(data),sha256=hashlib.sha256(data).hexdigest()))
            if total != row['bytes'] or whole.hexdigest() != row['sha256']:
                fail(f'Checksum mismatch: {p.name}')
            profile=dict(name='map.pmtiles',bytes=total,sha256=whole.hexdigest(),bounds=row['bounds'],coverageRows={},minZoom=row['minZoom'],maxZoom=row['maxZoom'],tiles=row['tiles'])
            record=dict(schema=1,id=package_id,name=row['name'],mapOnly=True,maps={'balanced':profile},chunks=chunks,license=row['license'],attribution=ATTRIBUTION,boundarySource=manifest['boundarySource'],source=row['source'],sourceSha256=row['sourceSha256'])
            (folder/'manifest.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
            (folder/'ATTRIBUTION.txt').write_text(f"{ATTRIBUTION}\nODbL-1.0 — https://opendatacommons.org/licenses/odbl/1-0/\n{row['source']}\n{manifest['boundarySource']}\n",encoding='utf-8')
            catalog.append(dict(id=package_id,name=row['name'],mapOnly=True,bytes=total))
        (output/'governorates-catalog.json').write_text(json.dumps({'schema':1,'maps':catalog},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        if destination.exists():
            raise FileExistsError(destination)
        output.rename(destination)
    return catalog

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('destination',type=Path)
    parser.add_argument('--version',required=True)
    args=parser.parse_args()
    rows=stage(args.source,args.destination,args.version)
    print(f'Verified {len(rows)} existing files; staged {sum(r["bytes"] for r in rows)} map bytes. No deployment performed.')
if __name__=='__main__':main()
