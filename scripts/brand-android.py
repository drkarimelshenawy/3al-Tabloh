#!/usr/bin/env python3
"""Rebuild Android launcher/adaptive branding from the EXISTING official PWA art.
No new logo is generated; never mutate web files or the user's databases.
Usage: python3 scripts/brand-android.py [--check]
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops
import sys

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android" / "app" / "src" / "main" / "res"
SOURCE = ROOT / "assets" / "icon-512.png"
LOGO = ROOT / "assets" / "logo-round.png"
DARK = (6, 29, 53, 255)
SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96,
         "xxhdpi": 144, "xxxhdpi": 192}


def png(path, picture, check):
    if check:
        if not path.is_file():
            raise RuntimeError(f"Android icon asset missing: {path}")
        with Image.open(path) as existing:
            if existing.convert("RGBA").tobytes() != picture.convert("RGBA").tobytes():
                raise RuntimeError(f"Android icon is out of sync with logo: {path}")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        picture.save(path, "PNG", optimize=True)


def text_file(path, body, check):
    if check:
        if not path.exists() or path.read_text() != body:
            raise RuntimeError(f"Android icon XML out of sync: {path}")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body)


def run(check=False):
    if not RES.is_dir():
        raise RuntimeError("Capacitor Android project has not been generated")
    if not SOURCE.is_file() or not LOGO.is_file():
        raise RuntimeError("Approved web logo source is missing")
    with Image.open(SOURCE) as image:
        if image.width < 512 or image.height < 512:
            raise RuntimeError("Existing app icon is too small for conversion")
        square = image.convert("RGBA")
    with Image.open(LOGO) as image:
        logo = image.convert("RGBA")

    for density, edge in SIZES.items():
        image = square.resize((edge, edge), Image.Resampling.LANCZOS)
        png(RES / f"mipmap-{density}" / "ic_launcher.png", image, check)
        round_icon = image.copy()
        mask = Image.new("L", (edge, edge), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, edge - 1, edge - 1), fill=255)
        round_icon.putalpha(mask)
        png(RES / f"mipmap-{density}" / "ic_launcher_round.png", round_icon, check)

    # Adaptive icon masks can crop outside the central safe area.
    # Use existing transparent logo, scaled to 66.7% of a 432px canvas.
    canvas = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
    centered = logo.resize((288, 288), Image.Resampling.LANCZOS)
    canvas.alpha_composite(centered, ((432 - 288) // 2, (432 - 288) // 2))
    png(RES / "drawable-nodpi" / "brand_launcher_foreground.png", canvas, check)

    bg = """<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android">
    <solid android:color="#061D35"/>
</shape>
"""
    text_file(RES / "drawable" / "brand_launcher_background.xml", bg, check)
    adaptive = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/brand_launcher_background"/>
    <foreground android:drawable="@drawable/brand_launcher_foreground"/>
</adaptive-icon>
"""
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        text_file(RES / "mipmap-anydpi-v26" / name, adaptive, check)
    print(("PASS" if check else "CREATED")
          + ": official ع التابلوه launcher icons and Android adaptive icons")


if __name__ == "__main__":
    run("--check" in sys.argv)
