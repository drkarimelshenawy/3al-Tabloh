#!/usr/bin/env python3
"""Compare supplied CarMate preview pairs to original-size AutoHome browser captures."""
import argparse
import io
import json
import re
import zipfile
from pathlib import Path

from PIL import Image

from promax_inventory import digest, open_reference, read_member
from promax_visual_pair import MAX_PIXELS, load, measure

_PREVIEW = re.compile(r'assets/launcher-theme-previews/(?:(portrait)/)?([a-z0-9-]{1,64})\.webp')


def compare(archive, captures):
    rows = {}
    for path in sorted(archive.namelist()):
        parsed = _PREVIEW.fullmatch(path)
        if not parsed:
            continue
        portrait, theme = parsed.groups()
        orientation = 'portrait' if portrait else 'landscape'
        key = (theme, orientation)
        if key in rows or len(rows) >= 128:
            raise ValueError('duplicate or excessive reference previews')
        row = rows[key] = {'theme': theme, 'orientation': orientation, 'visualApproval': False}
        expected_size = (531, 800) if portrait else (800, 296)
        viewport = '541-902' if portrait else '810-398'
        actual_path = captures / f'{theme}-{viewport}-ar-stage.png'
        try:
            raw = read_member(archive, path, 4 * 1024 * 1024)
            with Image.open(io.BytesIO(raw)) as reference:
                if reference.width * reference.height > MAX_PIXELS or reference.size != expected_size:
                    raise ValueError('unexpected source preview dimensions')
                # WEBP preview modes may be RGBA; accept only fully opaque data.
                if reference.mode == 'RGBA' and reference.getchannel('A').getextrema() == (255, 255):
                    reference = reference.convert('RGB')
                stats = measure(reference, load(actual_path))
            row.update(state='raw-diagnostic', referenceSha256=digest(raw), actualSha256=digest(actual_path.read_bytes()), **stats)
        except (KeyError, OSError, ValueError) as error:
            row.update(state='unscored', reason=type(error).__name__)
    return {'policy': 'same-size, fixed tolerance, no masking; live content is not an acceptance fixture',
            'cases': list(rows.values()), 'scored': sum(r['state']=='raw-diagnostic' for r in rows.values()),
            'pixelGatePassed': sum(r.get('pixelGatePassed', False) for r in rows.values()),
            'visualApproval': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference')
    parser.add_argument('capture_directory', type=Path)
    args = parser.parse_args()
    if not args.capture_directory.is_dir():
        parser.error('capture directory does not exist')
    with zipfile.ZipFile(io.BytesIO(open_reference(args.reference))) as archive:
        print(json.dumps(compare(archive, args.capture_directory), indent=2))


if __name__ == '__main__':
    main()
