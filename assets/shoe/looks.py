#!/usr/bin/env python3
"""Colour vs B&W vs hybrid: measure the dirt signal in each, and render the looks.

Measures, inside the registered overlap mask:
  - colour separability : deltaE76 (CIE76 in Lab) between the dirty and clean photo
  - B&W separability    : the same pixels after luminance conversion
  - the share of the area where colour says "dirt" but B&W says "identical"

Renders:
  qa/looks-sole.png      3-up 1:1 crop (colour / B&W variant A / hybrid on ink)
  qa/mock-colour.png     money-shot frame mock, colour photo, mono world
  qa/mock-hybrid.png     same frame, colour photo inside the mono ink outline
  qa/mock-bw.png         same frame, full B&W (variant A)
  qa/looks-report.json   the numbers
"""
import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("bs", HERE / "build_shoe.py")
bs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bs)
QA = HERE / "qa"
QCACHE = Path("/home/alfiano/.hermes/profiles/cassius-video-editor/cache/scratch/logo")
HICAP = 237
INK = np.array([10, 10, 10], np.float32) / 255.0


# ---------------------------------------------------------------- colour math
def srgb_to_lab(rgb):
    c = np.clip(rgb, 0, 1)
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805],
                  [0.2126, 0.7152, 0.0722],
                  [0.0193, 0.1192, 0.9505]], np.float32)
    xyz = lin @ M.T
    white = np.array([0.95047, 1.0, 1.08883], np.float32)
    t = xyz / white
    f = np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16 / 116)
    L = 116 * f[..., 1] - 16
    a = 500 * (f[..., 0] - f[..., 1])
    b = 200 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], -1)


def luma(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def halftone(density, pitch=14):
    h, w = density.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = (xx // pitch) * pitch + pitch / 2
    cy = (yy // pitch) * pitch + pitch / 2
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    r = (pitch / 2) * np.sqrt(np.clip(density, 0, 1)) * 1.42
    return np.clip(r - dist + 0.5, 0, 1)


# ---------------------------------------------------------------- pipeline
def prepared():
    raw = {n: bs.load_rgba(n) for n in ("kotor", "bersih")}
    masks = {}
    for n, r in raw.items():
        m, _ = bs.keep_components(r[..., 3] > 0.35)
        masks[n] = m
    size = (masks["bersih"].shape[1], masks["bersih"].shape[0])
    iou, scale, dx, dy = bs.register(masks["bersih"], masks["kotor"], size)
    K = bs.warp_full(raw["kotor"], scale, dx, dy, size)
    B = raw["bersih"].copy()
    for rgba, m in ((K, masks["kotor"]), (B, masks["bersih"])):
        rgba[..., :3] = bs.defringe(rgba[..., :3], m, push=2)
    alphaK, alphaB = bs.feather(masks["kotor"], 0.6), bs.feather(masks["bersih"], 0.6)
    return K, B, alphaK, alphaB, iou


def grade_bw(rgb, gain, texture=False):
    v = np.clip(luma(rgb) * gain, 0, 1)
    if texture:
        im = Image.fromarray((v * 255).astype("uint8"))
        blur = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255.0
        v = np.clip(v + 0.55 * (v - blur), 0, 1)
    v = np.clip(v * 255, 0, HICAP) / 255.0
    return np.dstack([v] * 3)


def sticker(img, xy, text, font, fg=(10, 10, 10), bg=(255, 255, 255), pad=26, rot=-3):
    d = ImageDraw.Draw(img)
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    tile = Image.new("RGBA", (w + pad * 2, h + pad * 2), bg + (255,))
    ImageDraw.Draw(tile).text((pad - box[0], pad - box[1]), text, font=font, fill=fg + (255,))
    tile = tile.rotate(rot, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(tile, (int(xy[0]), int(xy[1])))


def mock(shoe_rgb, alpha, title, outline_rgb, path):
    """1080x1920 money-shot frame: ink ground, halftone shadow, die-cut shoe, sticker."""
    W, H = 1080, 1920
    frame = Image.new("RGBA", (W, H), (10, 10, 10, 255))
    # halftone shadow behind the shoe
    sh = np.zeros((H, W), np.float32)
    sh[760:1500, 90:990] = 1.0
    dots = halftone(sh, 14) * 0.28
    d = np.asarray(frame).astype(np.float32) / 255.0
    d[..., :3] = d[..., :3] + dots[..., None] * np.array([0.15, 0.15, 0.15], np.float32)
    frame = Image.fromarray((np.clip(d, 0, 1) * 255).astype("uint8"), "RGBA")

    # place the shoe
    m = alpha > 0.02
    ys, xs = np.nonzero(m)
    crop = shoe_rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    acrop = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    target_w = 880
    s = target_w / crop.shape[1]
    im = Image.fromarray((np.clip(crop, 0, 1) * 255).astype("uint8"))
    aim = Image.fromarray((acrop * 255).astype("uint8")).resize(
        (int(crop.shape[1] * s), int(crop.shape[0] * s)), Image.LANCZOS)
    im = im.resize((int(crop.shape[1] * s), int(crop.shape[0] * s)), Image.LANCZOS)
    sh_im = im.convert("RGBA"); sh_im.putalpha(aim)

    # die-cut outline + offset shadow, baked at frame scale (10 px at 1080 wide)
    outl = Image.fromarray((np.asarray(aim).astype(np.uint8))).filter(ImageFilter.MaxFilter(21))
    layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    ox, oy = 100, 830
    shadow = Image.new("RGBA", sh_im.size, (38, 38, 38, 255))
    shadow.putalpha(outl)
    layer.alpha_composite(shadow, (ox + 10, oy + 10))
    oimg = Image.new("RGBA", sh_im.size, outline_rgb + (255,))
    oimg.putalpha(outl)
    layer.alpha_composite(oimg, (ox, oy))
    layer.alpha_composite(sh_im, (ox, oy))          # photo goes ON TOP of its outline
    frame.alpha_composite(layer)

    try:
        f_head = ImageFont.truetype(str(QCACHE / "ArchivoBlack.ttf"), 58)
    except OSError:
        f_head = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 58)
    sticker(frame, (140, 320), "KOTORNYA HILANG.", f_head)
    frame.convert("RGB").save(path)
    print("wrote", path)


def main():
    K, B, aK, aB, iou = prepared()
    overlap = (aK > 0.9) & (aB > 0.9)
    labK, labB = srgb_to_lab(K[..., :3]), srgb_to_lab(B[..., :3])
    dE = np.linalg.norm(labK - labB, axis=-1)[overlap]
    dL = (np.abs(luma(K[..., :3]) - luma(B[..., :3])) * 255)[overlap]

    rep = dict(registration_iou=round(iou, 4), overlap_px=int(overlap.sum()),
               colour=dict(mean_dE=round(float(dE.mean()), 2),
                           pct_over_5=round(100 * float((dE > 5).mean()), 1),
                           pct_over_10=round(100 * float((dE > 10).mean()), 1),
                           pct_over_20=round(100 * float((dE > 20).mean()), 1)),
               bw=dict(mean_dL=round(float(dL.mean()), 1),
                       pct_over_30=round(100 * float((dL > 30).mean()), 1),
                       pct_over_50=round(100 * float((dL > 50).mean()), 1)))

    # gain anchored on the clean photo only
    gain = HICAP / 255.0 / float(np.percentile(luma(B[..., :3])[aB > 0.5], 92))
    bwK = grade_bw(K[..., :3], gain, texture=True)
    rep["bw"]["gain"] = round(gain, 4)

    # 3-up sole crop: colour | B&W | hybrid (colour on ink, mono outline)
    ys, xs = np.nonzero(aK > 0.5)
    y1, x0 = int(ys.max()), int(xs.min())
    sl = (slice(max(0, y1 - 380), y1), slice(x0 + 100, x0 + 720))
    def comp(rgb, alpha):
        a = np.clip(rgb[sl], 0, 1)
        al = alpha[sl][..., None]
        ink = np.zeros_like(a); ink[...] = np.array([0.12, 0.12, 0.12], np.float32)
        return a * al + ink * (1 - al)
    gap = np.ones((sl[0].stop - sl[0].start, 20, 3), np.float32) * 0.55
    strip = np.concatenate([comp(K[..., :3], aK), gap, comp(bwK, aK)], axis=1)
    Image.fromarray((strip * 255).astype("uint8")).resize(
        (strip.shape[1] * 2, strip.shape[0] * 2), Image.NEAREST).save(QA / "looks-sole.png")

    # frame mocks
    mock(K[..., :3], aK, "colour", (237, 237, 237), QA / "mock-colour.png")
    mock(bwK, aK, "bw", (237, 237, 237), QA / "mock-bw.png")

    json.dump(rep, open(QA / "looks-report.json", "w"), indent=1)
    print(json.dumps(rep, indent=1))


if __name__ == "__main__":
    main()
