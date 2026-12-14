"""Pack existing, local display-ready Garage previews. Requires Pillow and numpy."""
import hashlib
from io import BytesIO
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

if len(sys.argv) != 3:
    raise SystemExit("Usage: python scripts/garage-preview/pack.py CAPTURE_DIR EMPTY_OUTPUT_DIR")
captures, output = map(Path, sys.argv[1:])
root = Path(__file__).resolve().parents[2]
source = root / "assets/garaj/previews"
reference = json.loads((root / "src/native/garage-preview-data/manifest.json").read_text())
output.mkdir(parents=True, exist_ok=True)
if any(output.iterdir()):
    raise SystemExit("Use an empty output folder")
if sorted(p.name for p in source.iterdir()) != sorted(reference):
    raise SystemExit("Source palette changed; update the eight shape groups and browser test first")
if sorted(p.name for p in captures.iterdir()) != sorted(n + ".png" for n in reference):
    raise SystemExit("Capture set does not match the source palette")


def pixels(name):
    with Image.open(captures / (name + ".png")) as im:
        if im.size != (600, 336):
            raise ValueError(name + ": unexpected dimensions")
        return np.array(im.convert("RGBA"))


def webp(arr):
    stream = BytesIO()
    Image.fromarray(arr, "RGB").save(stream, "WEBP", lossless=True, quality=80, method=5, exact=True)
    body = stream.getvalue()
    if not np.array_equal(np.array(Image.open(BytesIO(body)).convert("RGB")), arr):
        raise ValueError("WebP round-trip mismatch")
    return body


manifest = {}
for name in sorted(reference):
    anchor = reference[name]["anchor"]
    rgba = pixels(name)
    if anchor is None:
        mode = "anchor"
        encoded = np.zeros((448, 600, 3), dtype=np.uint8)
        encoded[:336] = rgba[:, :, :3]
        encoded[336:] = rgba[:, :, 3].reshape(112, 600, 3)
        data = webp(encoded)
    else:
        base = pixels(anchor)
        if not np.array_equal(rgba[:, :, 3], base[:, :, 3]):
            raise ValueError(name + ": palette no longer shares anchor alpha")
        operation = {
            "sub": rgba[:, :, :3] - base[:, :, :3],
            "xor": rgba[:, :, :3] ^ base[:, :, :3],
        }
        data, mode = min(((webp(value), kind) for kind, value in operation.items()), key=lambda pair: len(pair[0]))
    sha = lambda body: hashlib.sha256(body).hexdigest()
    (output / name).write_bytes(data)
    manifest[name] = dict(op=mode, bytes=len(data), sha=sha(rgba.tobytes()), anchor=anchor,
                          sourceSha=sha((source / name).read_bytes()), encodedSha=sha(data))
(output / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
