#!/usr/bin/env python3
"""Measure candidate regional graph extracts from the existing Egypt routing.tar.
Does not extract source files to disk, generate new routing data, publish, or claim coverage.
The measured sizes describe deterministic candidate archives, not tested route releases.
"""
import argparse
import gzip
import hashlib
import json
import re
import tarfile
import tempfile
from pathlib import Path

GROUPS = {
    "delta": "alx bh mt kfs gh mnf dk dt shr kb c gz",
    "canal-sinai": "c kb shr is pts suz sin js",
    "upper-egypt": "c gz fym bns mn ast shg kn lx asn",
    "red-sea": "suz ba kn lx asn",
    "western-desert": "mt bh gz wad mn ast asn",
}
# Use padded bounds from the original map catalog. Actual polygons and routes
# must be checked before any group is called suitable for a trip.
MARGIN = .15
LEVELS = {0:4, 1:1, 2:.25}
def tile_bounds(name):
    match = re.fullmatch(r"([012])/([0-9]{3}(?:/[0-9]{3}){1,2})\.gph", name)
    if not match:
        return None
    level = int(match[1]); digits = match[2].replace("/", "")
    if len(digits) != (9 if level == 2 else 6):
        return None
    index = int(digits); size = LEVELS[level]; columns = round(360/size)
    y, x = divmod(index, columns)
    if y >= round(180/size):
        return None
    w, s = x*size-180, y*size-90
    return (w,s,w+size,s+size)

def overlaps(tile, box):
    return tile[0] <= box[2]+MARGIN and tile[2] >= box[0]-MARGIN and tile[1] <= box[3]+MARGIN and tile[3] >= box[1]-MARGIN

def measure(archive, selected):
    with tempfile.TemporaryFile() as packed:
        with gzip.GzipFile(filename="",fileobj=packed,mode="wb",compresslevel=3,mtime=0) as zipped:
            with tarfile.open(fileobj=zipped,mode="w|") as output:
                for member in selected:
                    stable = tarfile.TarInfo(member.name)
                    stable.size = member.size
                    stable.mode = 0o644
                    with archive.extractfile(member) as stream:
                        output.addfile(stable,stream)
                expanded = output.offset + 1024
                expanded = ((expanded+10239)//10240)*10240
        return {"tiles":len(selected),"compressedBytes":packed.tell(),"expandedBytes":expanded,
                "tilePayloadBytes":sum(m.size for m in selected)}

def run(graph, repo):
    manifest = json.loads((repo/"offline-routing-data/eg-egypt-routing-20261215/manifest.json").read_text())
    with graph.open("rb") as stream:
        if hashlib.file_digest(stream,"sha256").hexdigest()!=manifest["graph"]["installedSha256"] or graph.stat().st_size!=manifest["graph"]["installedBytes"]:
            raise ValueError("input graph is not the pinned published Egypt archive")
    maps = {}
    for p in repo.glob("offline-data/eg-*-map-*/manifest.json"):
        m=json.loads(p.read_text()); maps[m["id"].split("-map-")[0][3:]]=m["maps"]["balanced"]["bounds"]
    if len(maps)!=27 or set(maps)!=set(" ".join(GROUPS.values()).split()):
        raise ValueError("unexpected governorate set")
    result=[]
    with tarfile.open(graph,"r:") as archive:
        files=[m for m in archive.getmembers() if m.isfile() and m.name != "index.bin"]
        if len(files)!=manifest["graphTiles"] or len({m.name for m in files})!=len(files) or any(tile_bounds(m.name) is None for m in files):
            raise ValueError("unexpected Valhalla tile archive")
        membership={}
        for label,codes in GROUPS.items():
            boxes=[maps[c] for c in codes.split()]
            selected=[m for m in files if overlaps_any(tile_bounds(m.name),boxes)]
            for m in selected:membership[m.name]=membership.get(m.name,0)+1
            result.append({"group":label,"governorates":codes.split(),**measure(archive,selected)})
        return {"sourceGraph":manifest["graph"],"groups":result,
                "uniqueTiles":len(membership),"unassignedTiles":len(files)-len(membership),
                "duplicatedTileAssignments":sum(n-1 for n in membership.values()),
                "note":"Size study only. Every candidate needs real host and Android route tests; arbitrary groups cannot be merged by the current app."}

def overlaps_any(tile, boxes):
    return any(overlaps(tile,b) for b in boxes)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("graph",type=Path,help="existing verified uncompressed routing.tar")
    p.add_argument("--repo",type=Path,default=Path(__file__).resolve().parents[1])
    a=p.parse_args()
    print(json.dumps(run(a.graph,a.repo),indent=2))

