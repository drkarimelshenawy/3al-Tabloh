#!/usr/bin/env python3
"""Review reference definitions offline; never export or execute diagnostic instructions."""
import argparse
from collections import Counter
import hashlib
import io
import json
from pathlib import Path
import re
import sqlite3
import tempfile
import zipfile

# Canonical label overlap with the application decoder. No transport or CarMate activation.
KNOWN = frozenset('05 0C 0D 0F 11 2F 42 06 07 08 09 0A 0E 14 04 0B 10 1F 46 5C 33 45 49 5E'.split())


def category(definition):
    if not isinstance(definition, dict):
        return 'malformed'
    command = definition.get('CMD')
    if not isinstance(command, str):
        return 'noncanonical'
    command = command.strip().upper()
    if not re.fullmatch(r'(?:[0-9A-F]{2})+', command):
        return 'noncanonical'
    if len(command) == 4 and command.startswith('01'):
        return 'known-standard-label' if command[2:] in KNOWN else 'other-standard-label'
    return 'other-service-review'



def overlap_metadata(entries, has_init):
    """Count review barriers without exporting identifiers, values or code."""
    counts = Counter()
    overlaps = [row for row in entries if category(row) == 'known-standard-label']
    for row in overlaps:
        counts['rows'] += 1
        counts['rowsInProfilesWithInit'] += has_init
        counts['rowsWithHeaderField'] += bool(str(row.get('HDR') or '').strip())
        counts['rowsWithFormulaField'] += bool(str(row.get('FR') or '').strip())
        counts['rowsWithDecodingMetadata'] += any(
            key in row and row[key] is not None and row[key] != ''
            for key in ('SBI', 'DL', 'MUL', 'DIV', 'OFS', 'SIG', 'TP', 'BIT', 'ORD')
        )
    return counts

def review(database):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'reference.db'
        path.write_bytes(database)
        totals = Counter()
        overlaps = Counter()
        profiles = 0
        with sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True) as db:
            if db.execute('PRAGMA quick_check').fetchall() != [('ok',)]:
                raise ValueError('invalid database')
            for init, raw in db.execute('SELECT init_seq,pids_json FROM profiles'):
                profiles += 1
                has_init = bool(init and init.strip())
                totals['profilesWithInit'] += has_init
                entries = json.loads(raw) if raw and raw.strip() else []
                if not isinstance(entries, list):
                    raise ValueError('invalid definitions')
                totals['profilesWithDefinitions'] += bool(entries)
                counts = Counter(category(d) for d in entries)
                totals.update(counts)
                overlaps.update(overlap_metadata(entries, has_init))
                totals['definitions'] += len(entries)
                totals['profilesWithKnownLabel'] += counts['known-standard-label'] > 0
                totals['profilesWithOtherService'] += counts['other-service-review'] > 0
    return {'schema': 2, 'policy': 'review-only; zero commands approved',
            'databaseSha256': hashlib.sha256(database).hexdigest(),
            'profiles': profiles, 'counts': dict(sorted(totals.items())),
            'standardOverlapReview': {key: overlaps[key] for key in (
                'rows', 'rowsInProfilesWithInit', 'rowsWithHeaderField',
                'rowsWithFormulaField', 'rowsWithDecodingMetadata')},
            'approvedProfiles': 0}


# Compare displayed labels only. Never ship free-form sensor strings or decode metadata.
SENSOR_NAMES = {
    'engine-rpm': {'engine rpm', 'engine speed', 'engine revolutions'},
    'vehicle-speed': {'vehicle speed'},
    'coolant-temp': {'engine coolant temperature', 'coolant temperature'},
    'oil-temp': {'engine oil temperature', 'oil temperature'},
    'intake-temp': {'intake air temperature'},
    'fuel-level': {'fuel level', 'fuel tank level'},
    'fuel-temp': {'fuel temperature'},
    'battery-voltage': {'battery voltage', 'control module voltage'},
    'odometer': {'odometer'},
    'transmission-temp': {'transmission fluid temperature'},
    'throttle-position': {'throttle position', 'absolute throttle position'},
}


def read_database(archive):
    with zipfile.ZipFile(archive) as outer:
        apks = [i for i in outer.infolist() if not i.is_dir() and i.filename.lower().endswith('.apk')]
        if len(apks) != 1 or apks[0].file_size > 150 * 1024 * 1024:
            raise ValueError('invalid APK archive')
        with zipfile.ZipFile(io.BytesIO(outer.read(apks[0]))) as apk:
            name = 'assets/vehicles_pids.db'
            if apk.namelist().count(name) != 1 or apk.getinfo(name).file_size > 150 * 1024 * 1024:
                raise ValueError('invalid database entry')
            return apk.read(name)


def label(value, limit):
    if not isinstance(value, str) or re.search(
        r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]', value
    ):
        raise ValueError('invalid profile label')
    clean = ' '.join(value.split())
    if not clean or len(clean.encode('utf-16-le')) // 2 > limit:
        raise ValueError('invalid profile label length')
    return clean


def reference_index(database):
    rows = []
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'reference.db'
        path.write_bytes(database)
        with sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True) as db:
            if db.execute('PRAGMA quick_check').fetchall() != [('ok',)]:
                raise ValueError('invalid database')
            for identity, brand, model, has_init, raw in db.execute(
                'SELECT id,brand,name,length(trim(coalesce(init_seq, char(32))))>0,pids_json '
                'FROM profiles ORDER BY id'
            ):
                entries = json.loads(raw) if raw and raw.strip() else []
                if not isinstance(entries, list) or not 0 < identity < 2**53 or len(entries) > 100000:
                    raise ValueError('invalid profile')
                names = {' '.join(row['NM'].lower().split()) for row in entries
                         if isinstance(row, dict) and isinstance(row.get('NM'), str)}
                rows.append({'sourceId': identity, 'brand': label(brand, 100), 'name': label(model, 1024),
                             'definitionCount': len(entries), 'hasInit': bool(has_init),
                             'status': 'review-required',
                             'sensorLabels': sorted(key for key, aliases in SENSOR_NAMES.items() if names & aliases)})
    if not 0 < len(rows) <= 5000:
        raise ValueError('invalid index size')
    return rows


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--carmate', required=True, type=Path)
    p.add_argument('--output', required=True, type=Path)
    p.add_argument('--reference-index', action='store_true')
    a = p.parse_args()
    database = read_database(a.carmate)
    result = reference_index(database) if a.reference_index else review(database)
    with a.output.open('x', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=None if a.reference_index else 2,
                  separators=(',', ':') if a.reference_index else None)
        f.write('\n')


if __name__ == '__main__':
    main()
