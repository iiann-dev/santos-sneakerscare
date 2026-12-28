"""Ground plates, grain loop and shoe shadow/pool assets.

Why: the film's grounds were flat colour fills (a swatch), which is the one thing the
motionmaxxing doctrine forbids outright ("a ground is a surface, not a swatch"). A paper
ground is built here once, as pixels, instead of being faked with gradients at render time.

Outputs
  public/ground/ink-paper.jpg     dark world: toner black, fibre, halftone screen, lamp falloff
  public/ground/copy-paper.jpg    light world: photocopy paper, fibre, edge curl, toner specks
  public/texture/grain-1..8.png   512 px repeating grain tiles (the pack asks for 8 frames)
  public/shoe/<state>-shadow.png  soft contact shadow for the paper world
  public/shoe/<state>-pool.png    soft light pool for the ink world (a dark shadow cannot
                                  read on a #0A0A0A ground)

Run: python3 assets/ground/build_ground.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
PUB = ROOT / "public"
W, H = 1080, 1920
SEED = 7
rng = np.random.default_rng(SEED)

(PUB / "ground").mkdir(parents=True, exist_ok=True)
(PUB / "texture").mkdir(parents=True, exist_ok=True)


def fibre(shape, scale, amount, rng):
    """Low-frequency blotches, upsampled - paper is uneven at a scale bigger than a pixel."""
    small = rng.normal(0, 1, (max(2, shape[0] // scale), max(2, shape[1] // scale)))
    img = Image.fromarray(((small - small.min()) / (small.max() - small.min()) * 255).astype(np.uint8))
    img = img.resize((shape[1], shape[0]), Image.BICUBIC)
    return (np.asarray(img, dtype=np.float32) / 255.0 - 0.5) * amount


def fine_grain(shape, amount, rng):
    small = rng.normal(0, 1, (shape[0] // 2, shape[1] // 2))
    img = Image.fromarray((small * 40 + 128).clip(0, 255).astype(np.uint8)).resize(
        (shape[1], shape[0]), Image.BILINEAR
    )
    return (np.asarray(img, dtype=np.float32) / 255.0 - 0.5) * amount


def halftone(shape, pitch, amount):
    """A printed screen: a dot grid, slightly rotated so it does not read as a pixel grid."""
    yy, xx = np.mgrid[0 : shape[0], 0 : shape[1]].astype(np.float32)
    ang = np.deg2rad(15)
    xr = xx * np.cos(ang) - yy * np.sin(ang)
    yr = xx * np.sin(ang) + yy * np.cos(ang)
    dx = ((xr % pitch) / pitch - 0.5) ** 2
    dy = ((yr % pitch) / pitch - 0.5) ** 2
    d = np.sqrt(dx + dy) * pitch
    return np.clip(1.0 - d / (pitch * 0.42), 0, 1) * amount


def lamp(shape, cx, cy, radius, amount):
    yy, xx = np.mgrid[0 : shape[0], 0 : shape[1]].astype(np.float32)
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    return np.clip(1.0 - d / radius, 0, 1) ** 1.6 * amount


def specks(shape, count, rng, tone="dark"):
    layer = np.zeros(shape[:2], dtype=np.float32)
    ys = rng.integers(4, shape[0] - 4, count)
    xs = rng.integers(4, shape[1] - 4, count)
    for y, x in zip(ys, xs):
        r = rng.integers(1, 3)
        layer[max(0, y - r) : y + r, max(0, x - r) : x + r] = 1.0 if tone == "dark" else 0.7
    return layer


# ---------------------------------------------------------------- ink world (dark)
base = np.full((H, W), 10.0, dtype=np.float32)
a = base + fibre((H, W), 120, 6.0, rng) + fine_grain((H, W), 5.0, rng)
a += halftone((H, W), 14, 2.4)
a += lamp((H, W), W * 0.28, H * 0.24, 1500, 12.0)  # lamp from above-left
a += specks((H, W), 900, rng, tone="light") * 5.0
ink = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), mode="L").convert("RGB")
ink.save(PUB / "ground/ink-paper.jpg", quality=92)

# ---------------------------------------------------------------- paper world (light)
b = np.full((H, W), 237.0, dtype=np.float32)
b += fibre((H, W), 150, 5.0, rng) + fine_grain((H, W), 4.0, rng)
b += halftone((H, W), 16, 2.0)
b -= specks((H, W), 1400, rng, tone="dark") * 9.0
# edge curl: the sheet is not perfectly flat, the bottom-right corner falls into shade
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
curl = np.clip(((xx / W) * 0.55 + (yy / H) * 0.75 - 0.62), 0, 1) ** 2 * 26
b -= curl
b -= lamp((H, W), W * 0.32, H * 0.20, 1700, 7.0)
copy = Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), mode="L").convert("RGB")
copy.save(PUB / "ground/copy-paper.jpg", quality=92)

# ---------------------------------------------------------------- grain loop
for i in range(1, 9):
    g = rng.normal(0, 1, (512, 512))
    tile = np.clip(128 + g * 26, 0, 255).astype(np.uint8)
    Image.fromarray(tile, mode="L").convert("RGB").save(PUB / f"texture/grain-{i}.png")

# ---------------------------------------------------------------- shoe shadow + pool
report = {}
for state in ("kotor", "bersih"):
    src = Image.open(PUB / f"shoe/{state}-tone-dark.png").convert("RGBA")
    alpha = src.split()[3]
    w, h = src.size

    # contact shadow for the paper world: the silhouette, blurred and pushed down-right
    sh = Image.new("L", (w, h), 0)
    sh.paste(alpha, (0, 0))
    sh = sh.filter(ImageFilter.GaussianBlur(26))
    sh = sh.point(lambda v: int(v * 0.55))
    sh = sh.transform((w, h), Image.AFFINE, (1, 0, 16, 0, 1, 26), resample=Image.BICUBIC)
    shadow = Image.merge(
        "RGBA",
        (Image.new("L", (w, h), 12), Image.new("L", (w, h), 12), Image.new("L", (w, h), 12), sh),
    )
    shadow.save(PUB / f"shoe/{state}-shadow.png")

    # light pool for the ink world: the lamp catching the surface under the shoe
    pool = np.zeros((h, w), dtype=np.float32)
    pyy, pxx = np.mgrid[0:h, 0:w].astype(np.float32)
    mask = np.asarray(alpha, dtype=np.float32) / 255.0
    pool += np.clip(1.0 - np.sqrt((pxx - w * 0.5) ** 2 + (pyy - h * 0.62) ** 2) / (w * 0.62), 0, 1) ** 1.8
    pool *= 1.0 - 0.35 * mask  # the shoe occludes part of its own pool
    pa = Image.fromarray((np.clip(pool, 0, 1) * 90).astype(np.uint8), mode="L").filter(
        ImageFilter.GaussianBlur(40)
    )
    Image.merge(
        "RGBA",
        (Image.new("L", (w, h), 255), Image.new("L", (w, h), 255), Image.new("L", (w, h), 255), pa),
    ).save(PUB / f"shoe/{state}-pool.png")

    # sticker backing: the silhouette dilated and filled with the paper colour, so the photo can
    # sit ON TOP of type without the letters running into the shoe. This is what makes "text
    # behind the object" legible instead of muddy: it is how a real die-cut sticker behaves.
    halo_a = alpha.filter(ImageFilter.GaussianBlur(16)).point(lambda v: 255 if v > 96 else 0)
    Image.merge(
        "RGBA",
        (
            Image.new("L", (w, h), 232),
            Image.new("L", (w, h), 232),
            Image.new("L", (w, h), 232),
            halo_a,
        ),
    ).save(PUB / f"shoe/{state}-halo.png")

    report[state] = {
        "size": [w, h],
        "shadow_peak": int(np.asarray(sh).max()),
        "pool_peak": int(np.asarray(pa).max()),
        "halo_px": int((np.asarray(halo_a) > 0).sum()),
    }

plate_stats = {
    "ink": {"mean": round(float(np.asarray(ink.convert("L")).mean()), 1),
            "min": int(np.asarray(ink.convert("L")).min()),
            "max": int(np.asarray(ink.convert("L")).max())},
    "paper": {"mean": round(float(np.asarray(copy.convert("L")).mean()), 1),
              "min": int(np.asarray(copy.convert("L")).min()),
              "max": int(np.asarray(copy.convert("L")).max())},
}
out = {"plates": plate_stats, "shoe": report, "grain_frames": 8}
(ROOT / "out/ground-report.json").write_text(json.dumps(out, indent=1))
print(json.dumps(out, indent=1))
