import hashlib, json, pathlib
root=pathlib.Path(__file__).resolve().parent
m=json.loads((root/'manifest.json').read_text())
out=root/m['archive']
with out.open('wb') as f:
 for p in m['parts']:
  b=(root/p['name']).read_bytes()
  assert len(b)==p['bytes'] and hashlib.sha256(b).hexdigest()==p['sha256'], p['name']
  f.write(b)
assert out.stat().st_size==m['bytes'] and hashlib.sha256(out.read_bytes()).hexdigest()==m['sha256']
print(out)
