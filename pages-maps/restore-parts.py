#!/usr/bin/env python3
"""Reassemble byte-identical PMTiles from transport parts during a Pages build."""
import hashlib
import json
import os
from pathlib import Path

root = Path(__file__).resolve().parent / "offline-data"

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()

for entry in json.loads((root / "parts.json").read_text())["maps"]:
    target = root / entry["file"]
    if target.exists() and target.stat().st_size == entry["bytes"] and digest(target) == entry["sha256"]:
        continue
    temporary = target.with_suffix(target.suffix + ".tmp")
    try:
        with temporary.open("wb") as out:
            for part in entry["parts"]:
                source = root / part["file"]
                if source.stat().st_size != part["bytes"] or digest(source) != part["sha256"]:
                    raise ValueError(f"Invalid part: {source.name}")
                with source.open("rb") as stream:
                    for block in iter(lambda: stream.read(1024 * 1024), b""):
                        out.write(block)
        if temporary.stat().st_size != entry["bytes"] or digest(temporary) != entry["sha256"]:
            raise ValueError(f"Invalid reconstructed file: {target.name}")
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)

for entry in json.loads((root / "manifest.json").read_text())["maps"]:
    path = root / entry["file"]
    if path.stat().st_size != entry["bytes"] or digest(path) != entry["sha256"]:
        raise ValueError(f"Invalid map: {path.name}")
print("All governorate PMTiles verified.")
