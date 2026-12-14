#!/usr/bin/env python3
"""Compare reference labels without changing the Garage or certifying fitment."""
import argparse
import json
import pathlib
import unicodedata
import zipfile
import io


def label(value):
    if not isinstance(value, str):
        raise ValueError('non-text label')
    key = ''.join(c for c in unicodedata.normalize('NFKC', value).lower() if c.isalnum())
    if not key:
        raise ValueError('empty label')
    return key


def compare(reference, car, garage, market):
    sources = {}
    def add(make, model, source, kind):
        key = (label(make), label(model))
        sources.setdefault(key, set()).add((source, kind))
    for brand in car:
        for model in brand['models']:
            add(brand['en'], model['n'], 'car-catalog', 'car')
    for brand in garage:
        for model in brand['models']:
            add(brand['english'], model, 'garage-catalog', brand['kind'])
    for model in market['models']:
        add(model['make'], model['model'], 'market-research', 'unverified')
    alias_targets = {}
    for alias, canonical in reference.get('aliases', {}).items():
        a, c = label(alias), label(canonical)
        if a != c:
            alias_targets.setdefault(a, set()).add(c)
    rows = []
    seen = set()
    for make, models in reference['makes'].items():
        for model in models:
            key = (label(make), label(model))
            if key in seen:
                continue
            seen.add(key)
            evidence = sorted(sources.get(key, ()))
            # Only a current passenger-car catalog source establishes car-label overlap.
            # Market research and motorcycle/truck labels remain separate review evidence.
            scope = ('car-catalog-label' if any(k == 'car' for _, k in evidence)
                     else 'non-car-or-market-label' if evidence else 'unmatched-label')
            names = alias_targets.get(key[0], set())
            alternate = next(iter(names)) if len(names) == 1 else None
            alias_evidence = (sorted(sources.get((alternate, key[1]), ()))
                              if scope != 'car-catalog-label' and alternate else [])
            rows.append({'make': make, 'model': model, 'scope': scope,
                         'aliasCandidates': [{'source': source, 'kind': kind}
                                             for source, kind in alias_evidence if kind == 'car'],
                         'status': 'existing-label' if evidence else 'unmatched-label',
                         'matches': [{'source': s, 'kind': k} for s, k in evidence],
                         'fitmentVerified': False, 'autoMerge': False})
    # Aliases are retained as review suggestions, never used to silently merge identities.
    aliases = [{'alias': a, 'canonical': b, 'status': 'review-required'}
               for a, b in reference.get('aliases', {}).items()]
    return {'schema': 1, 'policy': 'review-only', 'baselineUniqueLabels': len(sources),
            'counts': {'referenceUniqueLabels': len(rows),
                       'existingLabels': sum(r['status'] == 'existing-label' for r in rows),
                       'unmatchedLabels': sum(r['status'] == 'unmatched-label' for r in rows),
                       'carCatalogLabels': sum(r['scope'] == 'car-catalog-label' for r in rows),
                       'nonCarOrMarketLabels': sum(r['scope'] == 'non-car-or-market-label' for r in rows),
                       'possibleCarAliases': sum(bool(r['aliasCandidates']) for r in rows)},
            'aliases': aliases, 'rows': rows}


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def load_reference(path):
    with zipfile.ZipFile(path) as outer:
        entries = [i for i in outer.infolist() if i.filename.lower().endswith('.apk') and not i.is_dir()]
        if len(entries) != 1 or entries[0].file_size > 150 * 1024 * 1024:
            raise ValueError('invalid APK archive')
        with zipfile.ZipFile(io.BytesIO(outer.read(entries[0]))) as apk:
            name = 'assets/launcher-popular-cars.json'
            if apk.namelist().count(name) != 1 or apk.getinfo(name).file_size > 2 * 1024 * 1024:
                raise ValueError('invalid catalog entry')
            return json.loads(apk.read(name))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ('carmate', 'car', 'garage', 'market', 'output'):
        p.add_argument('--' + name, type=pathlib.Path, required=True)
    a = p.parse_args()
    report = compare(load_reference(a.carmate), load(a.car), load(a.garage), load(a.market))
    with a.output.open('x', encoding='utf-8') as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
        f.write('\n')


if __name__ == '__main__':
    main()
