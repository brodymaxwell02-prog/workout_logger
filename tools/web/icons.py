"""Draws the home screen icons from the app's own barbell render.

Run: python3 tools/web/icons.py   (needs: pip install pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
art = Image.open(ROOT / "docs/mockup/img/barbell.webp").convert("RGBA")
art = art.crop(art.getbbox())


def icon(size: int, fill: float) -> Image.Image:
    shade = Image.linear_gradient("L").resize((size, size))
    out = Image.composite(Image.new("RGB", (size, size), "#1a0f10"), Image.new("RGB", (size, size), "#7d1a1b"), shade)
    w = round(size * fill)
    bar = art.resize((w, round(w * art.height / art.width)), Image.LANCZOS)
    out.paste(bar, ((size - bar.width) // 2, (size - bar.height) // 2), bar)
    return out


icon(180, 0.92).save(ROOT / "public/icons/apple-touch-icon.png", optimize=True)
icon(192, 0.92).save(ROOT / "public/icons/icon-192.png", optimize=True)
icon(512, 0.92).save(ROOT / "public/icons/icon-512.png", optimize=True)
icon(512, 0.72).save(ROOT / "public/icons/maskable-512.png", optimize=True)
icon(1024, 0.92).save(ROOT / "assets/icon.png", optimize=True)
