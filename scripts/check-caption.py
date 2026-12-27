"""Measure whether the caption renders in each caption mode.

Renders the same frame twice (captions=full, captions=off) and counts dark text pixels in
the caption band. Used to confirm the mode prop actually reaches the Cap component.
"""
import subprocess
from pathlib import Path

from PIL import Image
import numpy as np

FRAME = 500  # B4, where the caption is the only uncovered line
ROOT = Path(__file__).resolve().parent.parent


def render(mode: str) -> Path:
    out = ROOT / f"out/t-{mode}-{FRAME}.png"
    subprocess.run(
        [
            "npx", "remotion", "still", "src/index.ts", "Santos-30", str(out),
            f"--frame={FRAME}", "--scale=0.5", f'--props={{"captions":"{mode}"}}',
        ],
        cwd=ROOT, check=True, capture_output=True, timeout=300,
    )
    return out


for mode in ("full", "minimal", "off"):
    p = render(mode)
    a = np.asarray(Image.open(p).convert("L"))
    h, _ = a.shape
    band = a[int(h * 0.78):, :]  # caption sits at y 1420/1920
    dark = int((band < 120).sum())
    print(f"captions={mode:8s} dark pixels in the caption band: {dark}")
