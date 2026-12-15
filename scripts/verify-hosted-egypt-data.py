#!/usr/bin/env python3
"""Read-only audit of published Egypt data against trusted local Git manifests.
No source data download, regeneration, repository changes or persistent binary copies.
"""
import argparse
import gzip
import hashlib
import json
import re
import shutil
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

BASE = "https://3al-tabloh-egypt-maps.pages.dev/offline-data"
BLOCK = 64 * 1024
MAX = 1000 * 1024 * 1024

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def open_url(url):
    request = urllib.request.Request(url, headers={"Accept-Encoding": "identity", "Cache-Control": "no-cache"})
    response = urllib.request.build_opener(NoRedirect()).open(request, timeout=25)
    if response.status != 200 or response.headers.get("Content-Encoding", "identity").lower() != "identity":
        response.close()
        raise ValueError("unexpected HTTP status or content encoding")
    return response

def descriptor(item):
    size, sha = item["bytes"], item["sha256"]
    if type(size) is not int or not 0 < size <= MAX or not re.fullmatch("[a-f0-9]{64}", sha):
        raise ValueError("invalid trusted descriptor")
    return size, sha

def consume(stream, size, sha, output=None):
    digest = hashlib.sha256()
    count = 0
    while True:
        data = stream.read(BLOCK)
        if not data:
            break
        count += len(data)
        if count > size:
            raise ValueError("oversized payload")
        digest.update(data)
        if output is not None:
            output.write(data)
    if count != size or digest.hexdigest() != sha:
        raise ValueError("size or SHA-256 mismatch")
    return count

def fetch(url, item, output=None):
    size, sha = descriptor(item)
    with open_url(url) as stream:
        return consume(stream, size, sha, output)

def audit(base, path):
    manifest = json.loads(path.read_text(encoding="utf8"))
    id = manifest["id"]
    if not re.fullmatch("[a-z0-9][a-z0-9-]{0,63}", id) or id != path.parent.name:
        raise ValueError("invalid trusted package id")
    if manifest.get("mapOnly") is True:
        m = manifest["maps"]["balanced"]
        name = m["directFile"]
        if not re.fullmatch(r"eg-[a-z0-9]{1,4}\.pmtiles", name):
            raise ValueError("invalid map filename")
        return {"id": id, "mapFiles": 1, "bytes": fetch(base + "/" + name, m)}
    url = base + "/" + id
    with open_url(url + "/manifest.json") as stream:
        hosted = json.loads(stream.read(1024 * 1024 + 1))
    if hosted != manifest:
        raise ValueError("hosted manifest differs from Git")
    if manifest["schema"] == "tabloh-search-sqlite/1":
        compressed, installed = manifest["compressed"], manifest["database"]
    elif manifest["schema"] == "tabloh-routing-graph/1":
        compressed = manifest["graph"]
        installed = {"bytes": compressed["installedBytes"], "sha256": compressed["installedSha256"]}
    else:
        raise ValueError("unknown package schema")
    size, sha = descriptor(compressed)
    expanded, expanded_sha = descriptor(installed)
    chunks = manifest["chunks"]
    if not chunks or len(chunks) > 2048 or sum(descriptor(p)[0] for p in chunks) != size:
        raise ValueError("invalid chunk list")
    with tempfile.TemporaryFile() as joined:
        for index, part in enumerate(chunks):
            name = compressed["name"] + ".%04d" % index
            if part["file"] != name or part["bytes"] > 2 * 1024 * 1024:
                raise ValueError("invalid chunk order")
            fetch(url + "/" + name, part, joined)
        joined.seek(0)
        consume(joined, size, sha)
        joined.seek(0)
        with gzip.GzipFile(fileobj=joined) as raw:
            consume(raw, expanded, expanded_sha)
    return {"id": id, "manifestFiles": 1, "chunkFiles": len(chunks), "bytes": size, "expandedBytes": expanded}

def run(repo, base, workers, maps):
    u = urlparse(base)
    if u.scheme != "https" and not (u.scheme == "http" and u.hostname == "127.0.0.1"):
        raise ValueError("HTTPS required")
    if u.username or u.password or u.query or u.fragment or not u.path.endswith("/offline-data"):
        raise ValueError("invalid base URL")
    search = sorted(repo.glob("offline-search-data/*/manifest.json"))
    graph = sorted(repo.glob("offline-routing-data/*/manifest.json"))
    if len(search) != 27 or not graph:
        raise ValueError("expected 27 search manifests and at least one routing manifest")
    paths = search + graph
    if maps:
        map_paths = sorted(repo.glob("offline-data/eg-*-map-*/manifest.json"))
        if len(map_paths) != 27:
            raise ValueError("expected 27 direct map manifests")
        paths += map_paths
    def check(path):
        try:
            return {"ok": True, **audit(base, path)}
        except Exception as error:
            return {"ok": False, "id": path.parent.name, "error": str(error)}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        rows = list(pool.map(check, paths))
    return {"base": base, "ok": all(r["ok"] for r in rows), "packages": rows,
            "passed": sum(r["ok"] for r in rows), "failed": sum(not r["ok"] for r in rows),
            "verifiedFiles": sum(r.get("manifestFiles", 0) + r.get("chunkFiles", 0) + r.get("mapFiles", 0) for r in rows),
            "verifiedPayloadBytes": sum(r.get("bytes", 0) for r in rows)}

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo", type=Path, default=Path(__file__).resolve().parents[1])
    p.add_argument("--base", default=BASE)
    p.add_argument("--workers", type=int, choices=range(1, 9), default=4)
    p.add_argument("--maps", action="store_true", help="also verify the original 27 PMTiles files")
    args = p.parse_args()
    report = run(args.repo, args.base.rstrip("/"), args.workers, args.maps)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(0 if report["ok"] else 1)
