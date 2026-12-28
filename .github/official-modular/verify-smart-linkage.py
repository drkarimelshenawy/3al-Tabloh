#!/usr/bin/env python3
"""Reject missing app-owned DEX classes before signing/publishing Smart.
Android-only and third-party dependencies are intentionally not treated as
app-owned, and array references are normalized to their element descriptor.
Run against the EXACT base APK users already have when evaluating split-only
compatibility, not just the base built with the new Smart split.
"""
import pathlib
import re
import struct
import sys
import zipfile

PREFIXES = ('Lcom/altabloh/app/', 'Lch/deletescape/lawnchair/')
REQUIRED = {
    'Lcom/altabloh/app/SmartDrivePlugin;',
    'Lcom/altabloh/app/SmartModeActivity;',
    'Lch/deletescape/lawnchair/SmartDriveOwnerLease;',
    'Lch/deletescape/lawnchair/SmartDriveOwnerLease$Reading;',
    'Lch/deletescape/lawnchair/SmartStudioBoard;',
    'Lch/deletescape/lawnchair/SmartStudioBoard$Snapshot;',
    'Lch/deletescape/lawnchair/SmartStudioBoard$Tile;',
}

def dex_classes(apk):
    definitions, references = set(), set()
    with zipfile.ZipFile(apk) as z:
        for name in z.namelist():
            if not re.fullmatch(r'classes\d*\.dex', name):
                continue
            b = z.read(name)
            if not b.startswith(b'dex\n'):
                raise ValueError(f'Not DEX: {name}')
            def u(off):
                return struct.unpack_from('<I', b, off)[0]
            strings = []
            for i in range(u(56)):
                pos = u(u(60) + 4*i)
                while b[pos] & 128:
                    pos += 1
                pos += 1
                strings.append(b[pos:b.index(0,pos)].decode('utf-8','replace'))
            types = [strings[u(u(68)+4*i)] for i in range(u(64))]
            definitions.update(types[u(u(100)+32*i)] for i in range(u(96)))
            references.update(t.lstrip('[') for t in types)
    if not definitions:
        raise ValueError(f'No defined DEX classes in {apk.name}')
    return definitions, references

def verify(base, smart):
    bd, br = dex_classes(base)
    sd, sr = dex_classes(smart)
    actual = bd | sd
    unresolved = {t for t in br | sr if t.startswith(PREFIXES) and t not in actual}
    missing_required = REQUIRED - sd
    duplicates = bd & sd
    if unresolved or missing_required or duplicates:
        for name, values in [('Unresolved internal class',unresolved),('Missing Smart definition',missing_required),('Duplicate class',duplicates)]:
            for value in sorted(values):
                print(f'{name}: {value}', file=sys.stderr)
        raise SystemExit('STOP: Smart bytecode linkage failed')
    print(f'PASS: base {len(bd)} + Smart {len(sd)} class definitions; no unresolved internal classes or duplicate definitions.')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit('Usage: verify-smart-linkage.py BASE.apk SMART.apk')
    verify(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
