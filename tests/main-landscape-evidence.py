"""Compare Chromium PNGs and write native-resolution before/after review sheets."""
import argparse
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw


def compare(before, after, out):
    names = {p.name for p in before.glob("*.png")}
    if not names or names != {p.name for p in after.glob("*.png")}:
        raise ValueError("Both capture directories must contain the same screen captures")
    sizes = ["640x240", "844x390", "1024x350", "1024x768", "1366x768", "320x568", "390x844"]
    if any(f"home-{size}-{mode}.png" not in names for size in sizes for mode in ("ar-light", "en-dark")):
        raise ValueError("A requested home viewport or language capture is missing")
    out.mkdir(parents=True, exist_ok=True)
    groups = defaultdict(list)
    portrait = 0
    for name in sorted(names):
        screen, tag = name[:-4].split("-", 1)
        with Image.open(before / name) as base, Image.open(after / name) as current:
            if base.size != current.size:
                raise ValueError(f"Viewport changed for {name}")
            if base.width < base.height:
                if ImageChops.difference(base.convert("RGB"), current.convert("RGB")).getbbox():
                    raise ValueError(f"Portrait pixels changed in {name}")
                portrait += 1
        group = "home" if screen == "home" else "pages"
        groups[f"{group}-{tag}"].append(name)
    for tag, files in groups.items():
        with Image.open(before / files[0]) as base:
            width, height = base.size
        sheet = Image.new("RGB", (2 * width, len(files) * (height + 24)), "#182837")
        draw = ImageDraw.Draw(sheet)
        for i, name in enumerate(files):
            screen = name.split("-")[0]
            y = i * (height + 24)
            for x, label, source in [(0, "BEFORE", before), (width, "AFTER", after)]:
                draw.text((x + 8, y + 5), f"{label}    {screen}    {width} x {height}", fill="white")
                with Image.open(source / name) as image:
                    sheet.paste(image, (x, y + 24))
        sheet.save(out / f"{tag}.webp", lossless=True, method=3)
    print(f"{len(names)} pairs, {portrait} pixel-identical portrait pairs, {len(groups)} review sheets")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("before", "after", "out"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    compare(args.before, args.after, args.out)
