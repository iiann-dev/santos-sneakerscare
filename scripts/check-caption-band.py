"""Crop the caption band from each mode's still and stack them for a visual check."""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
bands = []
for mode in ("full", "minimal", "off"):
    p = ROOT / f"out/t-{mode}-500.png"
    im = Image.open(p).convert("RGB")
    w, h = im.size
    # caption sits at y 1420 of 1920 in the composition; this still is scale 0.5
    band = im.crop((0, int(h * 0.70), w, int(h * 0.80)))
    bands.append((mode, band))

w, bh = bands[0][1].size
sheet = Image.new("RGB", (w, (bh + 22) * len(bands)), (40, 40, 40))
d = ImageDraw.Draw(sheet)
for i, (mode, band) in enumerate(bands):
    y = i * (bh + 22)
    sheet.paste(band, (0, y))
    d.text((6, y + bh + 4), f"captions={mode}  (frame 500 = B4, the one line no sticker covers)",
           fill=(240, 240, 240))
out = ROOT / "out/caption-band-check.png"
sheet.save(out)
print(f"wrote {out} {sheet.size}")
