#!/usr/bin/env python3
"""Export *already signed and verified* official split files for a GitHub release.
No signing keys, source, installer data or configuration is copied.
"""
import argparse, hashlib, json, pathlib, shutil
p = argparse.ArgumentParser()
p.add_argument("components_root", type=pathlib.Path, help="Directory containing release/v<build>/...")
p.add_argument("version_code", type=int)
p.add_argument("output", type=pathlib.Path)
args = p.parse_args()
if args.version_code < 1020800:
    raise SystemExit("Expected official versionCode >= 1020800")
if args.output.exists() and any(args.output.iterdir()):
    raise SystemExit("STOP: output is not empty")
root = args.components_root / "release" / ("v" + str(args.version_code))
items = [("tabloh_smart", "", 48), ("receipt_ocr", "", 12)] + [
    ("navigation", abi, 64) for abi in ("arm64-v8a", "armeabi-v7a", "x86", "x86_64")
]
def digest(path):
    with path.open("rb") as f: return hashlib.file_digest(f, "sha256").hexdigest()
planned = []
for module, abi, max_mb in items:
    current = root / module / abi if abi else root / module
    prefix = module + ("-" + abi if abi else "")
    names = (("catalog.json", ".catalog.json"), ("catalog.sig", ".catalog.sig"), (module + ".apk", ".apk"))
    cat = current / "catalog.json"
    sig = current / "catalog.sig"
    apk = current / (module + ".apk")
    assert 0 < cat.stat().st_size <= 8192 and 0 < sig.stat().st_size <= 1024, module
    data = json.loads(cat.read_text())
    assert data["schema"] == 1 and data["package"] == "com.altabloh.app" and data["versionCode"] == args.version_code, module
    assert data["module"] == module and data["file"] == apk.name and data.get("abi", "") == abi, module
    assert 0 < data["bytes"] <= max_mb * 1024 * 1024 and apk.stat().st_size == data["bytes"] and digest(apk) == data["sha256"], module
    for name, suffix in names:
        source = current / name
        assert source.is_file() and not source.is_symlink(), name
        planned.append((source, prefix + suffix, digest(source)))
args.output.mkdir(parents=True, exist_ok=True)
for source, name, sha in planned:
    dest = args.output / name
    shutil.copyfile(source, dest)
    assert digest(dest) == sha
    print(sha, dest.stat().st_size, name)
assert len(list(args.output.iterdir())) == 18
print("Release tag v" + str(args.version_code) + ": six verified payloads and twelve original signed catalog files.")
