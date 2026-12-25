#!/usr/bin/env python3
"""Make the Play Store icon, feature graphic, and screenshot sizes.

Run this after the screenshots exist in store/screenshots/:
    python3 scripts/make-store-art.py
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
STORE = ROOT / "store"


def tracked(draw: ImageDraw.ImageDraw, xy, text: str, font, fill, tracking: float = 0) -> None:
    """Draw text with extra space between letters."""
    x, y = xy
    for char in text:
        draw.text((x, y), char, font=font, fill=fill)
        x += draw.textlength(char, font=font) + tracking


def make_feature_graphic() -> None:
    width, height = 1024, 500
    background = Image.new("RGB", (width, height))
    pixels = background.load()
    for y in range(height):
        for x in range(width):
            t = x / (width - 1)
            pixels[x, y] = (int(8 + 10 * t), int(7 + 3 * t), int(11 + 3 * t))

    # Warm glow behind the emblem on the right.
    glow = Image.new("RGB", (width, height), (0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse((590, 20, 1090, 520), fill=(115, 28, 14))
    glow_draw.ellipse((700, 110, 990, 390), fill=(160, 55, 22))
    glow = glow.filter(ImageFilter.GaussianBlur(85))
    base = background.load()
    glow_pixels = glow.load()
    for y in range(height):
        for x in range(width):
            r, g, b = base[x, y]
            gr, gg, gb = glow_pixels[x, y]
            base[x, y] = (
                min(255, r + int(gr * 0.55)),
                min(255, g + int(gg * 0.5)),
                min(255, b + int(gb * 0.45)),
            )

    draw = ImageDraw.Draw(background)
    for index in range(18):
        x = 40 + index * 54
        draw.rectangle((x, 18, x + 18, 26), fill=(24, 21, 30))

    mark = Image.open(ROOT / "assets" / "brand" / "mark.png").convert("RGBA")
    mark = mark.resize((338, 338), Image.LANCZOS)
    background.paste(mark, (842 - 169, 256 - 169), mark)
    draw.ellipse((842 - 183, 256 - 183, 842 + 183, 256 + 183), outline=(246, 200, 95), width=1)

    font_dir = ROOT / "node_modules" / "@expo-google-fonts"
    title_font = ImageFont.truetype(str(font_dir / "oswald/700Bold/Oswald_700Bold.ttf"), 112)
    tag_font = ImageFont.truetype(str(font_dir / "oswald/600SemiBold/Oswald_600SemiBold.ttf"), 33)
    kicker_font = ImageFont.truetype(str(font_dir / "inter/600SemiBold/Inter_600SemiBold.ttf"), 18)
    small_font = ImageFont.truetype(str(font_dir / "inter/500Medium/Inter_500Medium.ttf"), 16)

    left = 56
    tracked(draw, (left, 70), "CINEMATIC MOTION SOUNDBOARD", kicker_font, (246, 200, 95), 2.6)
    draw.text((left - 3, 96), "POCKET", font=title_font, fill=(247, 242, 232))
    draw.text((left - 3, 190), "DRAMATIZER", font=title_font, fill=(255, 107, 69))
    draw.rectangle((left, 338, left + 48, 342), fill=(246, 200, 95))
    draw.text((left, 354), "YOUR PHONE. THE SCORE.", font=tag_font, fill=(216, 208, 224))
    tracked(
        draw,
        (left, 430),
        "10 CINEMATIC SOUNDS  ·  ALL OFFLINE  ·  NO ADS",
        small_font,
        (154, 146, 164),
        1.2,
    )

    # Clean film-frame edges.
    draw.rectangle((0, 0, width, 40), fill=(8, 7, 11))
    for index in range(9):
        x = 556 + index * 52
        draw.rectangle((x, 458, x + 20, 464), fill=(40, 31, 34))
    draw.rectangle((0, 486, width, 500), fill=(8, 7, 11))

    background.save(STORE / "feature-graphic-1024x500.png", optimize=True)


def main() -> None:
    STORE.mkdir(exist_ok=True)
    (STORE / "screenshots").mkdir(exist_ok=True)

    # 512 px Play Store icon.
    icon = Image.open(ROOT / "assets" / "icon.png").convert("RGB").resize((512, 512), Image.LANCZOS)
    icon.save(STORE / "play-icon-512.png", optimize=True)

    make_feature_graphic()

    # Screenshots must be 1080 x 1920 (9:16) for a clean phone listing.
    for name in ("01-main.png", "02-cue-sheet.png"):
        path = STORE / "screenshots" / name
        if not path.exists():
            print(f"Missing screenshot, skipping: {path}")
            continue
        image = Image.open(path).convert("RGB")
        if image.size != (1080, 1920):
            image = image.resize((1080, 1920), Image.LANCZOS)
            image.save(path, optimize=True)
        print(f"{path.relative_to(ROOT)}  {image.size}")

    for path in sorted(STORE.glob("*.png")):
        with Image.open(path) as image:
            print(f"{path.relative_to(ROOT)}  {image.size}")


if __name__ == "__main__":
    main()
