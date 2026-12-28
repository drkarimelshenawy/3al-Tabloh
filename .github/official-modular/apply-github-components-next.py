#!/usr/bin/env python3
"""Apply the verified source patch to an already-prepared future official build.
Never change existing official builds or the publication host.
"""
import pathlib, re, subprocess, sys, tempfile
if len(sys.argv) != 2:
    raise SystemExit("Usage: apply-github-components-next.py PREPARED_SOURCE_ROOT")
root = pathlib.Path(sys.argv[1]).resolve()
here = pathlib.Path(__file__).resolve().parent
identity = (root / "android/app/src/main/java/com/altabloh/app/ComponentPackage.java").read_text()
gradle = (root / "android/app/build.gradle").read_text()
version = re.search(r"static final long VERSION\s*=\s*(\d+)L", identity)
build = re.search(r"\bversionCode\s+(\d+)", gradle)
if not version or not build or int(version[1]) <= 1020800 or version[1] != build[1]:
    raise SystemExit("STOP: expected matching future official Android versionCode (>1020800).")
if not re.search(r'PACKAGE\s*=\s*"com\.altabloh\.app"', identity) or not re.search(r'applicationId\s+"com\.altabloh\.app"', gradle):
    raise SystemExit("STOP: not an official prepared source tree.")
patch = here / "github-components-next.patch"
# The restored source may be nested INSIDE the checkpoint Git checkout.
# An isolated temporary Git dir prevents git apply from silently skipping
# source paths relative to that surrounding repository.
with tempfile.TemporaryDirectory(prefix="tabloh-patch-") as tmp:
    subprocess.run(["git", "init", "--bare", "--quiet", tmp], check=True)
    git = ["git", "--git-dir=" + tmp, "--work-tree=" + str(root), "apply"]
    subprocess.run(git + ["--check", str(patch)], cwd=root, check=True)
    subprocess.run(git + [str(patch)], cwd=root, check=True)
if not (root / "android/app/src/main/java/com/altabloh/app/ComponentReleaseHost.java").is_file():
    raise SystemExit("STOP: patch did not materialize the release routing helper.")
print("GitHub component source patch applied for build", version[1])
