#!/usr/bin/env python3
"""Measure an already aligned visual pair; no resizing, inferred alignment or visual approval."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageChops

THRESHOLD_PERCENT = 98
CHANNEL_TOLERANCE = 8
MAX_IGNORED_PERCENT = 10
MAX_PIXELS = 12_000_000


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def measure(reference, actual, mask=None):
    """Percent of covered pixels with each RGB channel within fixed 8/255 tolerance."""
    if (reference.size != actual.size or 0 in reference.size
            or reference.width * reference.height > MAX_PIXELS):
        raise ValueError('unaligned or oversized captures: supply same-size original captures')
    if (reference.mode != 'RGB' or actual.mode != 'RGB'):
        raise ValueError('captures must have opaque RGB pixels; use the same compositing background')
    total = reference.width * reference.height
    if mask is None:
        mask = Image.new('L', reference.size, 255)
    if mask.mode != 'L' or mask.size != reference.size:
        raise ValueError('mask must be same-sized, binary grayscale (white: score, black: ignore)')
    bins = mask.histogram()
    included = bins[255]
    if sum(bins[1:255]) or not included or (total - included) * 100 > total * MAX_IGNORED_PERCENT:
        raise ValueError('mask must be binary and exclude no more than 10% of pixels')
    r, g, b = ImageChops.difference(reference, actual).split()
    max_delta = ImageChops.lighter(ImageChops.lighter(r, g), b)
    counted_errors = ImageChops.multiply(max_delta.point(
        [0 if i <= CHANNEL_TOLERANCE else 255 for i in range(256)]), mask).histogram()[255]
    matched = included - counted_errors
    return dict(size=list(reference.size), matched=matched, compared=included, total=total,
                coveragePercent=round(100 * included / total, 5),
                similarityPercent=round(100 * matched / included, 5),
                thresholdPercent=THRESHOLD_PERCENT, channelTolerance=CHANNEL_TOLERANCE,
                pixelGatePassed=100 * matched >= THRESHOLD_PERCENT * included,
                visualApproval=False)


def load(path):
    with Image.open(path) as image:
        if image.width * image.height > MAX_PIXELS:
            raise ValueError('oversized capture')
        if image.mode == 'RGBA' and image.getchannel('A').getextrema() == (255, 255):
            return image.convert('RGB')
        return image.copy()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference', required=True, type=Path)
    parser.add_argument('--actual', required=True, type=Path)
    parser.add_argument('--mask', type=Path)
    parser.add_argument('--mask-reason')
    parser.add_argument('--case', required=True, help='theme / surface / orientation / language / fixture')
    args = parser.parse_args()
    if bool(args.mask) != bool(args.mask_reason and args.mask_reason.strip()):
        parser.error('supply a nonempty reason with a mask, or neither')
    try:
        result = measure(load(args.reference), load(args.actual), load(args.mask) if args.mask else None)
    except (OSError, ValueError) as e:
        print(json.dumps({'case': args.case, 'state': 'unscored', 'reason': str(e)}, ensure_ascii=False))
        return 2
    result.update(case=args.case, referenceSha256=digest(args.reference), actualSha256=digest(args.actual))
    if args.mask:
        result.update(maskReason=args.mask_reason.strip(), maskSha256=digest(args.mask))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result['pixelGatePassed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
