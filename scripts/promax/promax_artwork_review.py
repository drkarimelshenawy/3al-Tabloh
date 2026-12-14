#!/usr/bin/env python3
"""Audit artwork from the supplied CarMate archive without installing or exporting it."""
import argparse
import io
import json
import re
import zipfile

from promax_inventory import digest, open_reference, read_member

_ROOT = 'assets/vehicle-art/'
_SCENERY = 'assets/launcher-scenery/'
_HASH = re.compile(r'[0-9a-f]{64}')
_ID = re.compile(r'[a-z0-9][a-z0-9-]{0,99}')
_IMAGE_LIMIT = 8 * 1024 * 1024


def fingerprint(archive, path):
    blob = read_member(archive, path, _IMAGE_LIMIT)
    if (len(blob) < 12 or blob[:4] != b'RIFF' or blob[8:12] != b'WEBP'
            or int.from_bytes(blob[4:8], 'little') + 8 != len(blob)):
        raise ValueError('invalid WebP container: ' + path)
    return {'bytes': len(blob), 'sha256': digest(blob)}


def review(archive):
    names = archive.namelist()
    if len(names) != len(set(names)):
        raise ValueError('duplicate archive paths')
    catalog = json.loads(read_member(archive, _ROOT + 'catalog.json', 256 * 1024))
    rows = catalog.get('vehicles') if isinstance(catalog, dict) else None
    if not isinstance(rows, list) or len(rows) > 100:
        raise ValueError('invalid artwork catalog')
    vehicle_art = []
    seen = set()
    for row in rows:
        name = row.get('id') if isinstance(row, dict) else None
        if not isinstance(name, str) or not _ID.fullmatch(name) or name in seen:
            raise ValueError('invalid or duplicated artwork ID')
        seen.add(name)
        role_reports = {}
        for role in ('base', 'mask'):
            reference = row.get(role)
            if not isinstance(reference, str) or not _HASH.fullmatch(reference):
                raise ValueError('invalid artwork object reference')
            found = fingerprint(archive, _ROOT + 'files/' + reference + '.webp')
            if found['sha256'] != reference:
                raise ValueError('artwork hash mismatch')
            role_reports[role] = found
        license_declared = isinstance(row.get('license'), str) and bool(row['license'].strip())
        vehicle_art.append({'id': name, 'containerVerified': True,
                            'licenseDeclared': license_declared, 'redistributionApproved': False,
                            'objects': role_reports})
    scenery_files = [name for name in names if name.startswith(_SCENERY) and name.endswith('.webp')]
    if len(scenery_files) > 100:
        raise ValueError('too many scenery candidates')
    scenery = []
    for path in sorted(scenery_files):
        name = path[len(_SCENERY):-len('.webp')]
        if not _ID.fullmatch(name):
            raise ValueError('invalid scenery path')
        scenery.append({'id': name, 'redistributionApproved': False, **fingerprint(archive, path)})
    return {'schema': 1, 'vehicleArt': vehicle_art, 'scenery': scenery,
            'policy': 'source fingerprints only; valid bytes or a license field are not approval'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference')
    args = parser.parse_args()
    with zipfile.ZipFile(io.BytesIO(open_reference(args.reference))) as archive:
        print(json.dumps(review(archive), ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
