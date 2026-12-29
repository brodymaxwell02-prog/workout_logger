"""Cuts the four Archivo styles the app uses out of the variable font in docs/mockup/font.

Run: python3 tools/fonts/build.py   (needs: pip install fonttools brotli)
Archivo is under the SIL Open Font License, which allows this. See docs/mockup/font/OFL.txt.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
STYLES = {"ArchivoRegular": (400, 100), "ArchivoSemi": (650, 100), "ArchivoBold": (700, 108), "ArchivoTitle": (750, 112)}

for name, (weight, width) in STYLES.items():
    font = instantiateVariableFont(TTFont(ROOT / "docs/mockup/font/archivo.woff2"), {"wght": weight, "wdth": width})
    font.flavor = None
    for record in font["name"].names:
        if record.nameID in (1, 4, 6, 16):
            record.string = name
    font.save(ROOT / f"assets/fonts/{name}.ttf")
