#!/usr/bin/env python3
"""Verified Android ZIP inventory. Archive entry bytes are not installed size."""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def group(name):
    p = Path(name)
    if name.startswith("lib/") and len(p.parts) >= 3:
        return "Native", p.parts[1], p.name
    if p.name.startswith("classes") and p.suffix == ".dex" and len(p.parts) == 1:
        return "DEX",
    if name.startswith("assets/public/"):
        return "WebView", p.suffix.lower() or "none"
    if name.startswith("res/") or name == "resources.arsc":
        return "Android resources",
    if name.startswith("assets/"):
        return "Other bundled assets", p.suffix.lower() or "none"
    return "Other entries",


def inspect(path, expect):
    fingerprint = sha256(path)
    if expect and fingerprint != expect.lower():
        raise ValueError("APK SHA-256 does not match the verified baseline")
    apk_bytes = path.stat().st_size
    totals = defaultdict(lambda: [0, 0, 0])
    abis = defaultdict(int)
    with ZipFile(path) as apk:
        entries = [entry for entry in apk.infolist() if not entry.is_dir()]
    for entry in entries:
        key = group(entry.filename)
        acc = totals[key]
        acc[0] += 1
        acc[1] += entry.compress_size
        acc[2] += entry.file_size
        if key[0] == "Native":
            abis[key[1]] += entry.compress_size
    size = sum(values[1] for values in totals.values())
    return {
        "archiveBytes": apk_bytes, "sha256": fingerprint,
        "zipSignatureAndAlignmentOverheadBytes": apk_bytes - size,
        "nativeCompressedBytesByAbi": dict(sorted(abis.items())),
        "groups": [
            {"key": key, "entries": n, "compressedBytes": packed, "rawEntryBytes": raw,
             "archivePercent": round(packed / apk_bytes * 100, 3)}
            for key, (n, packed, raw) in sorted(totals.items(), key=lambda kv: (-kv[1][1], kv[0]))
        ],
        "installedAppBytes": None,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    parser.add_argument("--sha256", default="")
    args = parser.parse_args()
    print(json.dumps(inspect(args.apk, args.sha256), indent=2, ensure_ascii=False))
