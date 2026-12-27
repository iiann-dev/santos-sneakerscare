#!/usr/bin/env python3
"""Bake the Santos shoe cutouts for Remotion.

Input : assets/shoe/cutout-source/{kotor,bersih}.png   (RGBA, transparent bg)
Output: assets/shoe/out/{kotor,bersih}-tone-{dark,light}.png
        assets/shoe/out/shoe-meta.json
        assets/shoe/qa/qa-shoe-dark.png, qa-shoe-light.png

Steps
 1. matte cleanup  : keep real components, de-fringe (push interior colour into the
                     edge band), re-feather 0.8 px so edges are not aliased.
 2. registration   : kotor is scaled/translated onto bersih by maximising mask IoU
                     (coarse-to-fine search), so the SEBELUM/SESUDAH stack lines up.
 3. grade          : one single B&W curve applied to BOTH photos (the dirty one must
                     read darker, so the curve is identical), highlights capped at
                     #EDEDED per the art direction.
 4. bake           : die-cut outline 10 px + offset shadow 10 px, one version per
                     world tone, premultiplied into RGBA, cropped with 80 px padding.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
SRC = HERE / "cutout-source"
OUT = HERE / "out"
QA = HERE / "qa"

OUTLINE_PX = 10
SHADOW_PX = 10
PAD = 80
HICAP = 237          # #EDEDED is the highlight ceiling of the whole film
TONE = {
    "dark": dict(outline=(237, 237, 237), shadow=(38, 38, 38), ground=(10, 10, 10)),
    "light": dict(outline=(10, 10, 10), shadow=(214, 214, 214), ground=(255, 255, 255)),
}


# ------------------------------------------------------------------ helpers
def load_rgba(name):
    im = Image.open(SRC / f"{name}.png").convert("RGBA")
    return np.asarray(im).astype(np.float32) / 255.0


def keep_components(mask, min_px=400):
    """Drop specks, keep real shoe parts."""
    lab = np.zeros(mask.shape, np.int32)
    comps = []
    h, w = mask.shape
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n = len(comps) + 1
        stack = [(y0, x0)]
        lab[y0, x0] = n
        pts = []
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n
                    stack.append((ny, nx))
        comps.append((len(pts), n))
    keep = np.zeros_like(mask)
    for size, n in comps:
        if size >= min_px:
            keep |= lab == n
    return keep, len(comps)


def dilate(mask, px):
    if px <= 0:
        return mask
    return np.asarray(Image.fromarray((mask * 255).astype("uint8"))
                      .filter(ImageFilter.MaxFilter(px * 2 + 1))) > 127


def erode(mask, px):
    if px <= 0:
        return mask
    return np.asarray(Image.fromarray((mask * 255).astype("uint8"))
                      .filter(ImageFilter.MinFilter(px * 2 + 1))) > 127


def defringe(rgb, mask, push=6):
    """Push interior colour outward so the cut edge does not halo the old background."""
    core = erode(mask, 3)
    out = rgb.copy()
    known = core.copy()
    for _ in range(push):
        grown = dilate(known, 1) & mask & ~known
        if not grown.any():
            break
        idx = np.nonzero(grown)
        # colour from the nearest known neighbour: shift the known colour map by 1 px
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            src = np.roll(np.roll(known, dy, 0), dx, 1)
            src_col = np.roll(np.roll(out, dy, 0), dx, 1)
            take = grown & src
            if take.any():
                out[take] = src_col[take]
        known |= grown
    return out


def feather(mask, sigma=0.8):
    im = Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(sigma))
    return np.asarray(im).astype(np.float32) / 255.0


def bbox_of(mask, thr=0.5):
    ys, xs = np.nonzero(mask > thr)
    return xs.min(), ys.min(), xs.max(), ys.max()


def mask_iou(a, b, thr=0.5):
    A, B = a > thr, b > thr
    return float((A & B).sum() / (A | B).sum())


def _place(scaled, size, dx, dy, chans):
    """Place a scaled image on a canvas anchored at (dx, dy), clipping both sides."""
    if scaled.ndim == 2:
        scaled = scaled[..., None]
    h, w = scaled.shape[:2]
    out = np.zeros((size[1], size[0], chans), scaled.dtype)
    x0, y0 = int(round(dx)), int(round(dy))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    aw = min(w - sx0, size[0] - dx0)
    ah = min(h - sy0, size[1] - dy0)
    if aw <= 0 or ah <= 0:
        return out
    out[dy0:dy0 + ah, dx0:dx0 + aw] = scaled[sy0:sy0 + ah, sx0:sx0 + aw]
    return out


def transform(mask, scale, dx, dy, size):
    im = Image.fromarray((mask * 255).astype("uint8")).resize(
        (max(1, int(round(size[0] * scale))), max(1, int(round(size[1] * scale)))),
        Image.BILINEAR)
    return _place(np.asarray(im).astype(np.float32) / 255.0, size, dx, dy, 1)[..., 0]


def register(ref_mask, mov_mask, size, factor=4):
    """Coarse-to-fine search for scale/offset maximising IoU (searched at 1/factor)."""
    f = factor
    hw = (int(round(size[0] / f)), int(round(size[1] / f)))

    def small(m):
        return transform(m, 1.0 / f, 0, 0, hw) > 0.5

    ref_s, mov_s = small(ref_mask), small(mov_mask)
    rx0, ry0, rx1, ry1 = bbox_of(ref_s)
    mx0, my0, mx1, my1 = bbox_of(mov_s)
    rw, rh = rx1 - rx0, ry1 - ry0
    mw, mh = mx1 - mx0, my1 - my0
    s0 = ((rw / mw) + (rh / mh)) / 2
    bx0 = rx0 + rw / 2 - (mx0 + mw / 2) * s0
    by0 = ry1 - my1 * s0
    best = (-1.0, s0, bx0, by0)
    for scale in np.linspace(s0 * 0.94, s0 * 1.06, 13):
        for dx in np.linspace(bx0 - 12, bx0 + 12, 13):
            for dy in np.linspace(by0 - 12, by0 + 12, 13):
                iou = mask_iou(ref_s, transform(mov_s, scale, dx, dy, hw))
                if iou > best[0]:
                    best = (iou, scale, dx, dy)
    for scale in np.linspace(best[1] * 0.99, best[1] * 1.01, 9):
        for dx in np.linspace(best[2] - 2, best[2] + 2, 9):
            for dy in np.linspace(best[3] - 2, best[3] + 2, 9):
                iou = mask_iou(ref_s, transform(mov_s, scale, dx, dy, hw))
                if iou > best[0]:
                    best = (iou, scale, dx, dy)
    iou, scale, dx, dy = best
    got = transform(mov_mask, scale, dx * f, dy * f, size)
    return mask_iou(ref_mask, got), scale, dx * f, dy * f


def warp_full(rgba, scale, dx, dy, size):
    im = Image.fromarray((rgba * 255).astype("uint8")).resize(
        (max(1, int(round(size[0] * scale))), max(1, int(round(size[1] * scale)))),
        Image.LANCZOS)
    return _place(np.asarray(im).astype(np.float32) / 255.0, size, dx, dy, 4)


def to_gray(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def bake(rgba, tone):
    """Die-cut outline (10 px) + offset shadow (10 px) under the photo, per tone."""
    alpha = rgba[..., 3]
    m = alpha > 0.35
    outl = dilate(m, OUTLINE_PX)
    shadow = np.roll(np.roll(outl, SHADOW_PX, 0), SHADOW_PX, 1)
    h, w = m.shape
    canvas = np.zeros((h, w, 4), np.float32)
    col = np.zeros((h, w, 3), np.float32)
    col[...] = np.array(TONE[tone]["shadow"], np.float32) / 255.0
    canvas[..., :3] = col
    canvas[..., 3] = shadow * 0.9
    # outline above shadow
    oc = np.zeros((h, w, 3), np.float32)
    oc[...] = np.array(TONE[tone]["outline"], np.float32) / 255.0
    canvas[..., :3] = np.where(outl[..., None], oc, canvas[..., :3])
    canvas[..., 3] = np.maximum(shadow * 0.9, outl * 0.98)
    # photo on top
    a = np.where(m, alpha, 0.0)
    src = rgba[..., :3]
    dst = canvas[..., :3]
    da = canvas[..., 3]
    oa = a + da * (1 - a)
    canvas[..., :3] = np.where(a[..., None] > 0,
                               (src * a[..., None] + dst * da[..., None] * (1 - a[..., None]))
                               / np.maximum(oa[..., None], 1e-6), dst)
    canvas[..., 3] = oa
    return canvas


def crop(canvas, bbox, pad=PAD):
    x0, y0, x1, y1 = bbox
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(canvas.shape[1], x1 + pad), min(canvas.shape[0], y1 + pad)
    return canvas[y0:y1, x0:x1], (x0, y0, x1, y1)


# ------------------------------------------------------------------ main
def main():
    OUT.mkdir(exist_ok=True)
    QA.mkdir(exist_ok=True)

    raw = {n: load_rgba(n) for n in ("kotor", "bersih")}
    report = {}
    masks = {}
    for n, rgba in raw.items():
        m, ncomp = keep_components(rgba[..., 3] > 0.35)
        masks[n] = m
        report[n] = dict(components=ncomp, mask_px=int(m.sum()))

    size = (masks["bersih"].shape[1], masks["bersih"].shape[0])
    iou, scale, dx, dy = register(masks["bersih"], masks["kotor"], size)
    report["registration"] = dict(iou=round(iou, 4), scale=round(scale, 5),
                                  dx=round(dx, 2), dy=round(dy, 2))

    rgba = {"bersih": raw["bersih"]}
    rgba["kotor"] = warp_full(raw["kotor"], scale, dx, dy, size)
    masks["kotor"] = transform(masks["kotor"], scale, dx, dy, size) > 0.5

    # matte cleanup after warp: de-fringe + feather
    for n in rgba:
        rgb = defringe(rgba[n][..., :3], masks[n], push=2)
        alpha = feather(rgba[n][..., 3], 0.6)
        rgba[n] = np.dstack([rgb, alpha])

    # SCOPE v2: the shoe stays the original colour photo. No B&W conversion, no curve,
    # no highlight cap - the audience must see the untouched evidence.
    report["grade"] = "none (scope v2: original colour file, no grade)"

    meta = dict(canvas=[size[0], size[1]], registration=report["registration"],
                grade=report["grade"], outline_px=OUTLINE_PX, shadow_px=SHADOW_PX, shoes={})

    # bare colour photo cutouts (no outline, no shadow) for scenes that need the raw file
    meta["photos"] = {}
    for n in ("kotor", "bersih"):
        bb = bbox_of(rgba[n][..., 3] > 0.02)
        cropped, box = crop(rgba[n], bb)
        img = Image.fromarray((np.clip(cropped, 0, 1) * 255).astype("uint8"), "RGBA")
        img.save(OUT / f"{n}-photo.png")
        meta["photos"][n] = dict(bbox_on_canvas=[int(v) for v in box],
                                 size=[int(img.size[0]), int(img.size[1])])
        print(f"{n}-photo.png: {img.size}")

    for tone in ("dark", "light"):
        baked = {n: bake(rgba[n], tone) for n in ("kotor", "bersih")}
        # SHARED crop box: both photos must share one frame, or the B4 reveal and the B5
        # stack would be off by the few pixels that differ between their bounding boxes.
        boxes = [bbox_of(baked[n][..., 3] > 0.02) for n in ("kotor", "bersih")]
        x0 = max(0, min(b[0] for b in boxes) - PAD)
        y0 = max(0, min(b[1] for b in boxes) - PAD)
        x1 = min(baked["kotor"].shape[1], max(b[2] for b in boxes) + PAD)
        y1 = min(baked["kotor"].shape[0], max(b[3] for b in boxes) + PAD)
        box = (x0, y0, x1, y1)
        for n in ("kotor", "bersih"):
            cropped = baked[n][y0:y1, x0:x1]
            img = Image.fromarray((np.clip(cropped, 0, 1) * 255).astype("uint8"), "RGBA")
            path = OUT / f"{n}-tone-{tone}.png"
            img.save(path)
            if tone == "dark":
                meta["shoes"][n] = dict(bbox_on_canvas=[int(v) for v in box],
                                        size=[int(img.size[0]), int(img.size[1])])
            print(f"{path.name}: {img.size}")

        # QA: both shoes side by side on the tone ground, 1:1
        ground = np.array(TONE[tone]["ground"], np.float32) / 255.0
        tiles = []
        for n in ("kotor", "bersih"):
            im = Image.open(OUT / f"{n}-tone-{tone}.png").convert("RGBA")
            a = np.asarray(im).astype(np.float32) / 255.0
            h, w = a.shape[:2]
            tile = np.zeros((h, w, 3), np.float32)
            tile[...] = ground
            al = a[..., 3:4]
            tile = a[..., :3] * al + tile * (1 - al)
            tiles.append(tile)
        h = max(t.shape[0] for t in tiles)
        canvas = np.zeros((h, sum(t.shape[1] for t in tiles) + 40, 3), np.float32)
        canvas[...] = ground
        x = 0
        for t in tiles:
            canvas[:t.shape[0], x:x + t.shape[1]] = t
            x += t.shape[1] + 40
        Image.fromarray((canvas * 255).astype("uint8")).save(QA / f"qa-shoe-{tone}.png")
        print(QA / f"qa-shoe-{tone}.png", canvas.shape)

    meta["report"] = report
    json.dump(meta, open(OUT / "shoe-meta.json", "w"), indent=1)
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
