#!/usr/bin/env python3
"""Reconstruct the public, sanitized source checkpoint without network access."""
import hashlib, json, pathlib, zipfile, sys
here=pathlib.Path(__file__).resolve().parent
info=json.loads((here/'manifest.json').read_text())
dest=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else here/'restored-1020420').resolve()
if dest.exists():raise SystemExit('Choose a new destination; this script never overwrites project files.')
dest.mkdir(parents=True)
archive=dest/info['archive']
with archive.open('xb') as out:
    for row in info['parts']:
        p=here/'parts'/row['file']
        b=p.read_bytes()
        if len(b)!=row['bytes'] or hashlib.sha256(b).hexdigest()!=row['sha256']:
            raise SystemExit(f'Invalid checkpoint part: {p.name}')
        out.write(b)
raw=archive.read_bytes()
assert len(raw)==info['bytes'] and hashlib.sha256(raw).hexdigest()==info['sha256']
with zipfile.ZipFile(archive) as z:
    if z.testzip() is not None:raise SystemExit('ZIP integrity failure')
    for file in z.infolist():
        p=(dest/file.filename).resolve()
        if dest not in p.parents:raise SystemExit('Unsafe archive path')
    z.extractall(dest)
print(f'Restored and verified source in {dest / "source"}')
