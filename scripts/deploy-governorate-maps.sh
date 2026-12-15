#!/usr/bin/env bash
# Deploy ONLY the recovered, existing 27 PMTiles; verify remote bytes BEFORE registering manifests.
# Run in Termux with authenticated gh and a Debian proot, or in Linux with Node >=22.
set -euo pipefail
REPO=drkarimelshenawy/3al-Tabloh
BRANCH=feat/altabloh-promax
VERSION=20261215
for x in gh git python3; do command -v "$x" >/dev/null || { echo "Missing $x"; exit 1; }; done
gh auth status
gh auth setup-git
SOURCE="${1:-}"
if [ -z "$SOURCE" ]; then
  echo "Searching for existing Shortbread exports (no map generation)."
  SOURCE="$(python3 - <<'PY'
import os,json
from pathlib import Path
roots=[Path.home(),Path('/sdcard/Download'),Path('/storage/emulated/0/Download')]
seen=set()
for root in roots:
    try: root=root.resolve(strict=True)
    except OSError: continue
    if root in seen: continue
    seen.add(root)
    for folder,dirs,files in os.walk(root,followlinks=False):
        dirs[:]=[d for d in dirs if d not in ('.git','node_modules','.cache','.gradle','proc','sys','dev')]
        if 'manifest.json' not in files: continue
        path=Path(folder)
        try:
            m=json.loads((path/'manifest.json').read_text())
            if m.get('schema')=='tabloh-shortbread-export/1' and len(m.get('maps',[]))==27 and all((path/r['file']).is_file() for r in m['maps']):
                print(path);raise SystemExit(0)
        except (OSError,ValueError,KeyError,TypeError): pass
PY
)"
fi
if [ -z "$SOURCE" ] || [ ! -f "$SOURCE/manifest.json" ]; then
  echo "BLOCKED: original 27-map export directory was not recovered. No maps regenerated; no deployment or GitHub changes."
  exit 2
fi
SOURCE="$(python3 -c 'from pathlib import Path; import sys; print(Path(sys.argv[1]).resolve(strict=True))' "$SOURCE")"
PROJECT="${TABLOH_PAGES_PROJECT:-tabloh-egypt-maps-20261215}"
[[ "$PROJECT" =~ ^[a-z0-9][a-z0-9-]{2,58}$ ]] || { echo "Invalid project name"; exit 2; }
WORK="$(mktemp -d "$HOME/.tabloh-map-release.XXXXXX")"
echo "Release workspace: $WORK"
git clone --single-branch --branch "$BRANCH" --depth 1 --filter=blob:none --no-checkout "https://github.com/$REPO.git" "$WORK/repo"
cd "$WORK/repo"
git sparse-checkout init --no-cone
git sparse-checkout set --no-cone '/scripts/publish-governorate-maps.py' '/scripts/configure-trip-native.cjs' '/offline-data/*/manifest.json'
git checkout "$BRANCH"
BASE="$(git rev-parse HEAD)"
mkdir "$WORK/site"
python3 scripts/publish-governorate-maps.py "$SOURCE" "$WORK/site/offline-data" --version "$VERSION"
printf '%s\n' '<!doctype html><meta charset=utf-8><title>Not found</title><p>Not found</p>' > "$WORK/site/404.html"
python3 - "$WORK/site" <<'PY'
import sys
from pathlib import Path
p=Path(sys.argv[1]); files=[f for f in p.rglob('*') if f.is_file()]
assert len(files)<=20000, 'Pages Free file count exceeded'
assert all(f.stat().st_size<=25*1024*1024 for f in files), 'Pages Free file size exceeded'
print('Validated static assets:',len(files),'bytes:',sum(f.stat().st_size for f in files))
PY
if [ -n "${PREFIX:-}" ] && [[ "$PREFIX" == *com.termux* ]]; then
  command -v proot-distro >/dev/null || { echo "Debian proot required for Wrangler on Android"; exit 3; }
  # Wrangler runs in Debian rather than native Android. No API token is printed.
  proot-distro login debian --bind "$WORK/site:/mnt/tabloh-site" -- bash -lc '
    set -e
    if ! node -e "if(+process.versions.node.split(\".\")[0]<22) process.exit(1)"; then
      command -v npm >/dev/null || { echo "Debian needs npm"; exit 3; }
      npm install --prefix "$HOME/.tabloh-publish-tools" --no-audit --no-fund node@22
      export PATH="$HOME/.tabloh-publish-tools/node_modules/.bin:$PATH"
    fi
    node -e "if(+process.versions.node.split(\".\")[0]<22) process.exit(1)"
    cd /tmp
    npx --yes wrangler@4 whoami || npx --yes wrangler@4 login
    npx --yes wrangler@4 pages project create "$1" --production-branch production
    npx --yes wrangler@4 pages deploy /mnt/tabloh-site --project-name "$1" --branch production
  ' bash "$PROJECT"
else
  node -e 'if(+process.versions.node.split(".")[0]<22) process.exit(1)' || { echo "Node 22+ required"; exit 3; }
  (cd "$WORK"; npx --yes wrangler@4 whoami || npx --yes wrangler@4 login
    npx --yes wrangler@4 pages project create "$PROJECT" --production-branch production
    npx --yes wrangler@4 pages deploy "$WORK/site" --project-name "$PROJECT" --branch production)
fi
ENDPOINT="https://$PROJECT.pages.dev/offline-data"
# Reject any alias/collision or redirected URL rather than register an unverified host.
python3 - "$WORK/site/offline-data" "$ENDPOINT" <<'PY'
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,sys,urllib.request
root=Path(sys.argv[1]); base=sys.argv[2]
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
def get(path,method):
    opener=urllib.request.build_opener(NoRedirect())
    req=urllib.request.Request(base+'/'+path,method=method,headers={'Accept-Encoding':'identity'})
    return opener.open(req,timeout=45)
def verify(item):
    rel, expected, sha=item
    with get(rel,'HEAD') as r:
        if r.status!=200 or int(r.headers.get('Content-Length','-1'))!=expected: raise ValueError('HEAD '+rel)
    with get(rel,'GET') as r:
        data=r.read(expected+1)
        if r.status!=200 or len(data)!=expected or hashlib.sha256(data).hexdigest()!=sha: raise ValueError('GET '+rel)
    return expected
jobs=[]
manifests=sorted(root.glob('*/manifest.json'))
if len(manifests)!=27: raise ValueError('Expected 27 manifests')
for m in manifests:
    obj=json.loads(m.read_text())
    raw=m.read_bytes(); jobs.append((str(m.relative_to(root)),len(raw),hashlib.sha256(raw).hexdigest()))
    for c in obj['chunks']:
        jobs.append((m.parent.name+'/'+c['file'],c['bytes'],c['sha256']))
catalog=root/'governorates-catalog.json'; raw=catalog.read_bytes()
jobs.append((catalog.name,len(raw),hashlib.sha256(raw).hexdigest()))
with ThreadPoolExecutor(max_workers=4) as pool:
    total=sum(pool.map(verify,jobs))
print('LIVE HEAD + GET + SHA256 verified:',len(jobs),'files;',total,'bytes')
PY
# Do not overwrite or rebase concurrent changes. A normal push fails safely if the branch moved.
git fetch origin "$BRANCH"
if [ "$(git rev-parse FETCH_HEAD)" != "$BASE" ]; then
  echo "BLOCKED: concurrent branch change. Verified deployment retained at $ENDPOINT. Review and rebase only the new manifests/config."
  exit 4
fi
for m in "$WORK/site/offline-data/"*/manifest.json; do
  id="$(basename "$(dirname "$m")")"
  dest="offline-data/$id/manifest.json"
  if [ -e "$dest" ]; then echo "Existing immutable ID: $id"; exit 4; fi
  mkdir -p "$(dirname "$dest")"
  cp "$m" "$dest"
  git add --sparse "$dest"
done
python3 - "$ENDPOINT" <<'PY'
from pathlib import Path
import sys
p=Path('scripts/configure-trip-native.cjs'); s=p.read_text()
anchor="const mapsEndpoint=process.env.TABLOH_MAP_PACK_ENDPOINT||'https://al-tabloh.web.app/offline-data';"
if s.count(anchor)!=1: raise ValueError('Unexpected endpoint config; no rewrite')
p.write_text(s.replace(anchor,"const mapsEndpoint=process.env.TABLOH_MAP_PACK_ENDPOINT||'"+sys.argv[1]+"';"))
PY
git add --sparse scripts/configure-trip-native.cjs
git diff --cached --stat
git commit -m 'data(navigation): register 27 verified hosted governorate maps [skip ci]'
git push origin "HEAD:refs/heads/$BRANCH"
printf '\nVerified map-only deployment: %s\nCommit: %s\n' "$ENDPOINT" "$(git rev-parse HEAD)"
echo "Map display packages only; routing/search graphs and Android acceptance are not certified by this deployment."
