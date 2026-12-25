#!/usr/bin/env python3
"""Build the app icons, splash mark, header mark, and favicon from the source art.

Usage:
    python3 scripts/make-icons.py [path/to/icon-source.jpg]

The default source path is /tmp/pd-icon/source.jpg, which is where the asset
workflow downloads it. The output files are written into assets/.
"""

from pathlib import Path
import sys

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"


def circle_crop(image: Image.Image, size: int) -> Image.Image:
    """Return a square image with an anti-aliased circular alpha mask."""
    scale = 4
    mask = Image.new("L", (size * scale, size * scale), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * scale - 1, size * scale - 1), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = image.resize((size, size), Image.LANCZOS).convert("RGBA")
    out.putalpha(mask)
    return out


def main() -> None:
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/pd-icon/source.jpg")
    if not source.exists():
        raise SystemExit(f"Icon source not found: {source}")

    ASSETS.mkdir(exist_ok=True)
    (ASSETS / "brand").mkdir(exist_ok=True)

    art = Image.open(source).convert("RGB").resize((1024, 1024), Image.LANCZOS)

    # The generated art has white rounded corners outside a dark rounded square.
    # Crop inside that square so the Play icon is full-bleed.
    icon = art.crop((72, 72, 952, 952)).resize((1024, 1024), Image.LANCZOS)
    icon.save(ASSETS / "icon.png", optimize=True)

    # Full-bleed foreground: Android applies its own launcher mask.
    icon.save(ASSETS / "android-icon-foreground.png", optimize=True)

    # Solid background behind the adaptive foreground.
    Image.new("RGB", (1024, 1024), "#08070B").save(
        ASSETS / "android-icon-background.png", optimize=True
    )

    # Circular crops for the splash screen, header mark, and favicon.
    circle_crop(icon, 512).save(ASSETS / "splash-icon.png", optimize=True)
    circle_crop(icon, 160).save(ASSETS / "brand" / "mark.png", optimize=True)
    circle_crop(icon, 64).save(ASSETS / "favicon.png", optimize=True)

    unused = ASSETS / "android-icon-monochrome.png"
    if unused.exists():
        unused.unlink()

    for path in sorted(ASSETS.rglob("*.png")):
        with Image.open(path) as image:
            print(f"{path.relative_to(ROOT)}  {image.size}  {image.mode}")


if __name__ == "__main__":
    main()
