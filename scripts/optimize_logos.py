#!/usr/bin/env python3
"""Optimize only the three approved 3al-Tabloh PNG logos. Verify against their original artwork.

Preserves image names, dimensions, logo identity and all website references.
Quantization is visually checked on light, dark and brand backgrounds.
The untouched originals are preserved in Git history.
"""
import argparse
import io
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
LOGOS = ("logo-horizontal.png", "logo-round.png", "logo-dark.png")
BACKGROUNDS = ((255, 255, 255), (0, 0, 0), (7, 31, 69))
MAX_BYTES = 210_000
MIN_PSNR_DB = 33.0
MAX_ALPHA_MAE = 2.0


def baseline_bytes(name):
    # The owner supplied a new 512px round mark before its release optimization.
    revision = "678b284a6340a135ee7ef5821a2ad57e260582fd" if name == "logo-round.png" else "origin/main"
    return subprocess.check_output(["git", "show", revision + ":assets/" + name], cwd=ROOT)


def image_from_bytes(data):
    with Image.open(io.BytesIO(data)) as raw:
        raw.load()
        if raw.format != "PNG":
            raise ValueError("Brand image must be a PNG")
        return raw.convert("RGBA")


def composed_rgb(image, color):
    background = Image.new("RGBA", image.size, color + (255,))
    background.alpha_composite(image)
    return background.convert("RGB")


def psnr(left, right):
    difference = ImageChops.difference(left, right)
    rms = ImageStat.Stat(difference).rms
    mse = sum(v * v for v in rms) / 3
    return float("inf") if mse == 0 else 10 * math.log10(255**2 / mse)


def verify_one(name, original_data, current_data):
    reference = image_from_bytes(original_data)
    candidate = image_from_bytes(current_data)
    if reference.size != candidate.size:
        raise AssertionError(name + ": image dimensions changed")
    if len(current_data) >= len(original_data):
        raise AssertionError(name + ": file did not shrink")
    if len(current_data) > MAX_BYTES:
        raise AssertionError(name + ": size budget exceeded")
    if candidate.getchannel("A").getextrema()[0] != 0:
        raise AssertionError(name + ": transparent background was lost")
    alpha_mae = ImageStat.Stat(ImageChops.difference(
        reference.getchannel("A"), candidate.getchannel("A")
    )).mean[0]
    if alpha_mae > MAX_ALPHA_MAE:
        raise AssertionError(name + ": alpha edges changed too much")
    for color in BACKGROUNDS:
        score = psnr(composed_rgb(reference, color), composed_rgb(candidate, color))
        if score < MIN_PSNR_DB:
            raise AssertionError(
                f"{name}: visual quality PSNR {score:.2f} dB below {MIN_PSNR_DB} dB"
            )
    return len(original_data), len(current_data), alpha_mae


def optimize_one(original):
    image = image_from_bytes(original)
    palette = image.quantize(
        colors=256, method=Image.Quantize.FASTOCTREE,
        dither=Image.Dither.NONE,
    )
    buffer = io.BytesIO()
    palette.save(buffer, format="PNG", optimize=True, compress_level=9)
    return buffer.getvalue()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--optimize", action="store_true")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    if args.optimize == args.verify:
        parser.error("Specify exactly one: --optimize or --verify")
    total_before = total_after = 0
    for name in LOGOS:
        path = ROOT / "assets" / name
        baseline = baseline_bytes(name)
        current = optimize_one(baseline) if args.optimize else path.read_bytes()
        original_size, final_size, alpha_mae = verify_one(name, baseline, current)
        if args.optimize:
            path.write_bytes(current)
        total_before += original_size
        total_after += final_size
        print(f"PASS {name}: {original_size:,} -> {final_size:,} bytes; "
              f"alpha MAE {alpha_mae:.2f}")
    print(f"PASS: {total_before:,} -> {total_after:,} bytes "
          f"({100 * (1 - total_after / total_before):.1f}% smaller)")


if __name__ == "__main__":
    main()
