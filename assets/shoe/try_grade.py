#!/usr/bin/env python3
"""Diagnose + repair the dirty/clean read after B&W conversion.

Problem (measured, see qa/try-report.json):
  - 82.6% of the dirty shoe sits in a brown/olive hue band: the dirt is carried by HUE,
    not only by value.
  - 21.3% of the shoe area differs strongly in colour but less than 20/255 in luminance
    -> a straight B&W conversion deletes the dirt there. No curve can bring it back.
  - a per-image normalisation (my first bake) lifted the dirty photo's highlights just
    like the clean one's, flattening grime into flat grey.

Three honest repair routes, all derived from the real photo, none of them "painting dirt":
  A  anchor the single curve on the CLEAN photo only, so the dirty one stays darker,
     plus a light unsharp on grime texture and a mild de-fringe (2 px, not 6 px).
  B  A + halftone grime: density taken from the dirty photo's own chroma band, screened
     into the B&W as ink dots (on-brand: the film's art direction is halftone/sablon).
  C  A + keep 12% saturation, so the olive/brown survives as a barely-there tint.

Outputs: qa/try-{a,b,c}-pair.png and qa/try-{a,b,c}-sole.png (1:1, dirty | clean)
"""
import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("bs", HERE / "build_shoe.py")
bs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bs)
QA = HERE / "qa"
HICAP = 237


def luma(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def hue_sat(rgb):
    mx = rgb.max(-1); mn = rgb.min(-1); d = mx - mn
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.where(mx == r, ((g - b) / (d + 1e-6)) % 6,
                 np.where(mx == g, (b - r) / (d + 1e-6) + 2, (r - g) / (d + 1e-6) + 4)) * 60
    return np.where(d < 1e-5, 0, h), d / (mx + 1e-6)


def unsharp(v, sigma=1.2, amount=0.55):
    im = Image.fromarray(np.clip(v * 255, 0, 255).astype("uint8"))
    blur = np.asarray(im.filter(ImageFilter.GaussianBlur(sigma))).astype(np.float32) / 255.0
    return np.clip(v + amount * (v - blur), 0, 1)


def halftone(density, pitch=14):
    """Dot grid whose radius follows density (0..1) -> alpha coverage map."""
    h, w = density.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = (xx // pitch) * pitch + pitch / 2
    cy = (yy // pitch) * pitch + pitch / 2
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    r = (pitch / 2) * np.sqrt(np.clip(density, 0, 1)) * 1.42
    return np.clip(r - dist + 0.5, 0, 1)


def main():
    raw = {n: bs.load_rgba(n) for n in ("kotor", "bersih")}
    masks = {}
    for n, r in raw.items():
        m, _ = bs.keep_components(r[..., 3] > 0.35)
        masks[n] = m
    size = (masks["bersih"].shape[1], masks["bersih"].shape[0])
    iou, scale, dx, dy = bs.register(masks["bersih"], masks["kotor"], size)
    K = bs.warp_full(raw["kotor"], scale, dx, dy, size)
    B = raw["bersih"]
    mK, mB = K[..., 3] > 0.9, B[..., 3] > 0.9

    # --- gentle matte cleanup (2 px de-fringe, not 6) --------------------
    for tag, rgba, m in (("kotor", K, mK), ("bersih", B, mB)):
        rgb = bs.defringe(rgba[..., :3], m, push=2)
        rgba[..., :3] = rgb
    mK, mB = bs.feather(mK, 0.6), bs.feather(mB, 0.6)

    # --- ONE curve, anchored on the clean photo only ---------------------
    lb = luma(B[..., :3])
    anchor = float(np.percentile(lb[mB > 0.5], 92.0))     # clean midsole -> #EDEDED
    k = HICAP / 255.0 / max(anchor, 1e-6)
    print(f"anchor (clean p92) {anchor:.3f} -> gain {k:.3f}")

    def grade(rgb, mask, texture=False):
        v = np.clip(luma(rgb) * k, 0, 1)
        if texture:
            v = unsharp(v, 1.2, 0.55)
        return np.clip(v * 255.0, 0, HICAP) / 255.0

    gK = grade(K[..., :3], mK, texture=True)
    gB = grade(B[..., :3], mB)

    # --- grime density from the dirty photo's own chroma -----------------
    hK, sK = hue_sat(K[..., :3])
    hB, sB = hue_sat(B[..., :3])
    dirt_hue = (hK > 15) & (hK < 95) & (sK > 0.12)
    separable = (np.abs(hK - hB) > 18) | (np.abs(sK - sB) > 0.06)
    density = np.clip((sK - sB) * 1.8, 0, 1) * (dirt_hue & separable)
    density = np.asarray(Image.fromarray((density * 255).astype("uint8"))
                         .filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32) / 255.0
    dots = halftone(density, pitch=14) * np.clip(density * 1.6, 0, 1) * mK

    variants = {}
    # A: anchored B&W + texture
    variants["a"] = (np.dstack([gK] * 3), np.dstack([gB] * 3))
    # B: A + halftone grime dots in ink
    gKb = gK * (1 - dots * 0.85)
    variants["b"] = (np.dstack([gKb] * 3), np.dstack([gB] * 3))
    # C: A + 12% saturation kept
    keep = 0.12
    pureK = np.dstack([gK] * 3)
    kc = K[..., :3] / np.maximum(luma(K[..., :3])[..., None], 1e-6)
    variants["c"] = (np.clip(pureK * (1 - keep) + kc * pureK * keep, 0, 1),
                     np.dstack([gB] * 3))

    ground = np.array([10, 10, 10], np.float32) / 255.0
    report = {}
    for tag, (dk, cl) in variants.items():
        imgs = []
        for rgb, m in ((dk, mK), (cl, mB)):
            a = np.clip(rgb, 0, 1)
            comp = a * m[..., None] + ground * (1 - m[..., None])
            imgs.append(comp)
        h = min(i.shape[0] for i in imgs)
        pair = np.concatenate([i[:h] for i in imgs], axis=1)
        Image.fromarray((pair * 255).astype("uint8")).save(QA / f"try-{tag}-pair.png")
        # 1:1 sole crop: bottom-left of the shoe
        ys, xs = np.nonzero(mK > 0.5)
        y1, x0 = ys.max(), xs.min()
        sl = (slice(max(0, y1 - 360), y1), slice(x0 + 100, x0 + 700))
        strip = np.concatenate([imgs[0][sl], np.ones((imgs[0][sl].shape[0], 16, 3), np.float32) * 0.6,
                                imgs[1][sl]], axis=1)
        Image.fromarray((strip * 255).astype("uint8")).resize(
            (strip.shape[1] * 2, strip.shape[0] * 2), Image.NEAREST).save(QA / f"try-{tag}-sole.png")
        report[tag] = dict(mean_l_dirty=round(float(gK.mean()), 4),
                           mean_l_clean=round(float(gB.mean()), 4),
                           dots_coverage=round(float((dots > 0.5).mean()), 4))
        print(f"try-{tag}: wrote pair + sole crop")

    report["anchor"] = dict(clean_p92=round(anchor, 4), gain=round(k, 4), iou=round(iou, 4))
    json.dump(report, open(QA / "try-report.json", "w"), indent=1)
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
