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

# Snapshot of diagnostics/obd-pid-core.js at 03c5b120. No new decoder/transport.
KNOWN = frozenset('05 0C 0D 0F 11 2F 42 06 07 08 09 0A 0E 14 04 0B 10 1F 46 5C 5E'.split())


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


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--carmate', required=True, type=Path)
    p.add_argument('--output', required=True, type=Path)
    a = p.parse_args()
    with zipfile.ZipFile(a.carmate) as outer:
        apks = [i for i in outer.infolist() if not i.is_dir() and i.filename.lower().endswith('.apk')]
        if len(apks) != 1 or apks[0].file_size > 150 * 1024 * 1024:
            raise ValueError('invalid APK archive')
        with zipfile.ZipFile(io.BytesIO(outer.read(apks[0]))) as apk:
            name = 'assets/vehicles_pids.db'
            if apk.namelist().count(name) != 1 or apk.getinfo(name).file_size > 150 * 1024 * 1024:
                raise ValueError('invalid database entry')
            result = review(apk.read(name))
    with a.output.open('x', encoding='utf-8') as f:
        json.dump(result, f, indent=2)
        f.write('\n')


if __name__ == '__main__':
    main()
