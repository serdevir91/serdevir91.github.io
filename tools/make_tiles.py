#!/usr/bin/env python3
"""Light copies of the app icons for the falling tiles: icons/<id>.png -> icons/tiles/<id>.webp.

Run after an icon changes: uv run --with pillow python3 tools/make_tiles.py
"""
from pathlib import Path

from PIL import Image

ICONS = Path(__file__).resolve().parent.parent / 'icons'
(ICONS / 'tiles').mkdir(exist_ok=True)
for f in sorted(ICONS.glob('*.png')):
    if f.stem == 'cover':
        continue
    im = Image.open(f).convert('RGBA')
    im.thumbnail((288, 288), Image.LANCZOS)
    im.save(ICONS / 'tiles' / f'{f.stem}.webp', quality=86, method=6)
    a = im.getchannel('A')
    print(f.stem, im.size, 'corner alpha', a.getpixel((1, 1)))
