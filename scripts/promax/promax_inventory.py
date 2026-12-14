#!/usr/bin/env python3
"""Offline reference inventory; never installs assets or executes diagnostic commands."""
import argparse
import hashlib
import io
import json
import pathlib
import sqlite3
import tempfile
import unicodedata
import zipfile

MAX_APK = 150 * 1024 * 1024
MAX_MEMBER = 150 * 1024 * 1024
CAR_PREFIXES = ('assets/launcher-cars/', 'assets/launcher-scenery/',
                'assets/launcher-theme-previews/', 'assets/vehicle-art/',
                'assets/maps/', 'assets/launcher_routing/', 'assets/fonts/',
                'assets/licenses/')
CAR_FILES = {'assets/vehicles_pids.db', 'assets/launcher-popular-cars.json',
             'assets/launcher-body-catalog.json', 'assets/launcher-artwork-credits.txt',
             'assets/launcher-vehicle-attribution.txt', 'assets/radar-eg.csv',
             'assets/radar-roads.bin', 'assets/coding_definitions.json'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_member(z, name, limit=MAX_MEMBER):
    info = z.getinfo(name)
    if info.file_size > limit or info.is_dir():
        raise ValueError('invalid archive member size: ' + name)
    return z.read(info)


def open_reference(path):
    with zipfile.ZipFile(path) as outer:
        names = [i.filename for i in outer.infolist() if not i.is_dir() and i.filename.lower().endswith('.apk')]
        if len(names) != 1:
            raise ValueError('expected exactly one APK')
        return read_member(outer, names[0], MAX_APK)


def normal(value):
    return ''.join(c for c in unicodedata.normalize('NFKC', value).casefold() if c.isalnum())


def profile_index(database):
    with tempfile.TemporaryDirectory() as folder:
        path = pathlib.Path(folder) / 'profiles.db'
        path.write_bytes(database)
        with sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True) as db:
            if db.execute('PRAGMA quick_check').fetchall() != [('ok',)]:
                raise ValueError('invalid SQLite database')
            rows = []
            for pid, brand, name, init, raw in db.execute('SELECT id,brand,name,init_seq,pids_json FROM profiles ORDER BY id'):
                definitions = json.loads(raw) if raw and raw.strip() else []
                if not isinstance(definitions, list) or not isinstance(brand, str) or not brand.strip() or not isinstance(name, str) or not name.strip():
                    raise ValueError('invalid profile record')
                rows.append({'sourceId': pid, 'brand': brand, 'name': name,
                             'definitionCount': len(definitions), 'hasInit': bool(init and init.strip()),
                             'status': 'review-required'})
    return rows


def catalog_diff(makes, baseline):
    # Compare exact normalized labels, never guess vehicle identity or merge trims.
    existing = {(normal(b['english']), normal(m)) for b in baseline if b.get('kind') == 'car'
                for m in b.get('models', []) if isinstance(m, str)}
    candidates = {(normal(brand), normal(model)) for brand, models in makes.items() for model in models}
    return {'baselinePairs': len(existing), 'candidatePairs': len(candidates),
            'matchingLabels': len(existing & candidates), 'unmatchedLabels': len(candidates - existing)}


def inventory(carmate, horizon, baseline=None):
    result = {'schema': 1, 'policy': 'review-only; no runtime activation', 'sources': {}}
    profiles = []
    for source, path in [('CarMate', carmate), ('Horizon', horizon)]:
        apk = open_reference(path)
        with zipfile.ZipFile(io.BytesIO(apk)) as z:
            names = z.namelist()
            if len(names) != len(set(names)):
                raise ValueError('duplicate archive paths')
            selected = [n for n in names if not n.endswith('/') and ((n in CAR_FILES or n.startswith(CAR_PREFIXES)) if source == 'CarMate' else n.startswith('assets/models/') and n.endswith('.glb'))]
            items = [{'path': n, 'bytes': z.getinfo(n).file_size, 'sha256': digest(read_member(z, n)), 'status': 'review-required'} for n in sorted(selected)]
            result['sources'][source] = {'apkSha256': digest(apk), 'apkBytes': len(apk), 'entries': len(names), 'candidates': items}
            if source == 'CarMate':
                profiles = profile_index(read_member(z, 'assets/vehicles_pids.db'))
                makes = json.loads(read_member(z, 'assets/launcher-popular-cars.json'))['makes']
                result['profiles'] = {'count': len(profiles), 'brands': len({p['brand'] for p in profiles}),
                    'withDefinitions': sum(p['definitionCount'] > 0 for p in profiles), 'withInit': sum(p['hasInit'] for p in profiles),
                    'duplicateLabels': len(profiles) - len({(normal(p['brand']), normal(p['name'])) for p in profiles})}
                result['launcher'] = {'brands': len(makes), 'modelLabels': sum(len(v) for v in makes.values())}
                if baseline is not None:
                    result['catalogComparison'] = catalog_diff(makes, baseline)
    return result, profiles


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--carmate', required=True, type=pathlib.Path)
    parser.add_argument('--horizon', required=True, type=pathlib.Path)
    parser.add_argument('--baseline-brands', type=pathlib.Path)
    parser.add_argument('--output', required=True, type=pathlib.Path)
    args = parser.parse_args()
    baseline = json.loads(args.baseline_brands.read_text(encoding='utf-8')) if args.baseline_brands else None
    result, profiles = inventory(args.carmate, args.horizon, baseline)
    args.output.mkdir(parents=True, exist_ok=True)
    for name, data in [('inventory.json', result), ('profile-review-index.json', profiles)]:
        with (args.output / name).open('x', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write('\n')


if __name__ == '__main__':
    main()
