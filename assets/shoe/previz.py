#!/usr/bin/env python3
"""Previz board: 10 key frames of the 30.75 s Santos ad, built from the real assets.

Colour shoe photo inside the monochrome fotokopi/sablon world (scope v2).
Not the Remotion render - a real-asset still board so the look can be approved
before the build, and a check that a colour photo survives both grounds.

Outputs: qa/previz-board.png (5x2 contact sheet), qa/still-money-shot.png (1080x1920)
"""
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("lk", HERE / "looks.py")
lk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lk)
bs = lk.bs
QA = HERE / "qa"
FC = Path("/home/alfiano/.hermes/profiles/cassius-video-editor/cache/scratch/logo")

INK = (10, 10, 10)
PAPER = (255, 255, 255)
V5 = (237, 237, 237)
V1 = (38, 38, 38)
V3 = (143, 143, 143)
W, H = 1080, 1920


def font(px, name="ArchivoBlack.ttf"):
    try:
        return ImageFont.truetype(str(FC / name), px)
    except OSError:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", px)


def halftone_bg(img, box, pitch=14, strength=0.34, colour=(0.1, 0.1, 0.1)):
    x0, y0, x1, y1 = box
    d = np.zeros((H, W), np.float32)
    d[y0:y1, x0:x1] = 1.0
    dots = bs_halftone(d, pitch) * strength
    a = np.asarray(img.convert("RGBA")).astype(np.float32) / 255.0
    a[..., :3] = a[..., :3] + dots[..., None] * np.array(colour, np.float32)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"), "RGBA")


def bs_halftone(density, pitch):
    h, w = density.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx = (xx // pitch) * pitch + pitch / 2
    cy = (yy // pitch) * pitch + pitch / 2
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    r = (pitch / 2) * np.sqrt(np.clip(density, 0, 1)) * 1.42
    return np.clip(r - dist + 0.5, 0, 1)


def ground(colour, dots=None):
    im = Image.new("RGBA", (W, H), colour + (255,))
    if dots:
        im = halftone_bg(im, dots)
    return im


def text(img, xy, s, size, colour, anchor="la", tracking=0, fontname="ArchivoBlack.ttf"):
    d = ImageDraw.Draw(img)
    if not tracking:
        d.text(xy, s, font=font(size, fontname), fill=colour + (255,), anchor=anchor)
        return
    x, y = xy
    f = font(size, fontname)
    for ch in s:
        d.text((x, y), ch, font=f, fill=colour + (255,), anchor=anchor)
        x += d.textlength(ch, font=f) + tracking


def sticker(img, xy, s, size=64, rot=-3, fg=INK, bg=PAPER, pad=26):
    d = ImageDraw.Draw(img)
    box = d.textbbox((0, 0), s, font=font(size))
    w, h = box[2] - box[0], box[3] - box[1]
    tile = Image.new("RGBA", (w + pad * 2, h + pad * 2), bg + (255,))
    ImageDraw.Draw(tile).text((pad - box[0], pad - box[1]), s, font=font(size), fill=fg + (255,))
    tile = tile.rotate(rot, expand=True, resample=Image.BICUBIC)
    img.alpha_composite(tile, (int(xy[0]), int(xy[1])))


def place_shoe(frame, photo_rgb, alpha, target_w, xy, outline=V5, shadow=V1,
               shadow_off=10, outline_px=10):
    m = alpha > 0.02
    ys, xs = np.nonzero(m)
    crop = np.clip(photo_rgb[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 0, 1)
    acrop = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    s = target_w / crop.shape[1]
    size = (int(crop.shape[1] * s), int(crop.shape[0] * s))
    rgb_im = Image.fromarray((crop * 255).astype("uint8")).resize(size, Image.LANCZOS)
    a_im = Image.fromarray((acrop * 255).astype("uint8")).resize(size, Image.LANCZOS)
    shoe = rgb_im.convert("RGBA"); shoe.putalpha(a_im)
    k = outline_px * 2 + 1
    outl = a_im.filter(ImageFilter.MaxFilter(k))
    layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    sh = Image.new("RGBA", size, shadow + (255,)); sh.putalpha(outl)
    layer.alpha_composite(sh, (int(xy[0]) + shadow_off, int(xy[1]) + shadow_off))
    ol = Image.new("RGBA", size, outline + (255,)); ol.putalpha(outl)
    layer.alpha_composite(ol, (int(xy[0]), int(xy[1])))
    layer.alpha_composite(shoe, (int(xy[0]), int(xy[1])))
    frame.alpha_composite(layer)


def brush_strokes(frame, strokes, w=260):
    """White hand-swipes that read as the scrub moving across the shoe."""
    layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for (x0, y0, x1, y1) in strokes:
        d.line([(x0, y0), (x1, y1)], fill=(255, 255, 255, 255), width=w, joint="curve")
        d.ellipse([x0 - w // 2, y0 - w // 2, x0 + w // 2, y0 + w // 2], fill=(255, 255, 255, 255))
        d.ellipse([x1 - w // 2, y1 - w // 2, x1 + w // 2, y1 + w // 2], fill=(255, 255, 255, 255))
    layer = layer.resize(frame.size)
    frame.alpha_composite(layer)


def logo_lockup(frame, cx, cy, width, colour=PAPER):
    svg_mark = Image.open(QA.parent / "logo" / "preview-dark.png")
    im = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    m = svg_mark.crop((264, 165, 500, 512))          # the mark + rule + wordmark area
    s = width / m.width
    m = m.resize((int(m.width * s), int(m.height * s)), Image.LANCZOS)
    if colour == INK:
        a = np.asarray(m).astype(np.float32)
        a[..., :3] = 10
        m = Image.fromarray(a.astype("uint8"), "RGBA")
    im.alpha_composite(m, (int(cx - m.width / 2), int(cy - m.height / 2)))
    frame.alpha_composite(im)


def frame_hook(shoe, alpha, stage):
    f = ground(INK)
    place_shoe(f, shoe, alpha, 780, (150, 760))
    if stage == 0:
        text(f, (W / 2, 380), "SEPATU", 150, V5, anchor="ma")
        text(f, (W / 2, 520), "KOTOR.", 150, V5, anchor="ma")
    else:
        text(f, (W / 2, 360), "MALES", 160, V5, anchor="ma")
        text(f, (W / 2, 500), "NYUCI?", 160, V5, anchor="ma")
        sticker(f, (330, 250), "Wajar.", size=76, rot=-4)
    return f


def frame_pain(shoe, alpha):
    f = ground(INK)
    place_shoe(f, shoe, alpha, 520, (60, 1180))
    for i, (s, rot) in enumerate((("KERJA SAMPAI MALAM.", -3), ("KULIAH NUMPUK.", 2), ("SEPATUMU? TERLANTAR.", -2))):
        sticker(f, (110, 300 + i * 160), s, size=54, rot=rot)
    return f


def frame_turn():
    f = ground(INK)
    logo_lockup(f, 540, 880, 620)
    text(f, (W / 2, 1180), "SERAHIN KE SANTOS.", 92, V5, anchor="ma")
    text(f, (W / 2, 1290), "Santos Sneakerscare - Jasa Cuci Sepatu", 46, V3, anchor="ma")
    return f


def frame_money(shoe_k, a_k, shoe_b, a_b, phase):
    f = ground(INK)
    if phase == "scrub":
        place_shoe(f, shoe_k, a_k, 900, (90, 780))
        place_shoe(f, shoe_b, a_b, 900, (90, 780))
        brush_strokes(f, [(150, 1150, 520, 980), (520, 980, 880, 1180), (300, 1320, 800, 1300)])
        sticker(f, (150, 620), "KOTORNYA HILANG.", size=58, rot=-3)
    else:
        place_shoe(f, shoe_b, a_b, 900, (90, 780))
        st = np.zeros((H, W), np.float32)
        st[980:1120, 150:900] = 1
        dots = bs_halftone(st, 16)
        a = np.asarray(f.convert("RGBA")).astype(np.float32) / 255.0
        a[..., :3] = np.clip(a[..., :3] + dots[..., None] * 0.9, 0, 1)
        f = Image.fromarray((a * 255).astype("uint8"), "RGBA")
        text(f, (W / 2, 1420), "GLINT -> IRIS KE PUTIH (14.5)", 40, V3, anchor="ma")
    return f


def frame_result(shoe_k, a_k, shoe_b, a_b):
    f = ground(PAPER, dots=(1200, 250, 1000, 1500))
    place_shoe(f, shoe_k, a_k, 420, (110, 640), outline=INK, shadow=V3)
    place_shoe(f, shoe_b, a_b, 420, (560, 780), outline=INK, shadow=V3)
    text(f, (W / 2, 330), "BERSIH LAGI.", 130, INK, anchor="ma")
    sticker(f, (170, 400), "SEBELUM", size=48, rot=-4)
    sticker(f, (600, 540), "SESUDAH", size=48, rot=3)
    sticker(f, (180, 1290), "Foto asli.", size=52, rot=-2)
    text(f, (W / 2, 1600), "SEBELUM / SESUDAH, FOTO ASLI", 40, V3, anchor="ma")
    return f


def frame_price():
    f = ground(PAPER, dots=(1150, 200, 1050, 1400))
    text(f, (W / 2, 480), "MULAI DARI", 64, INK, anchor="ma")
    text(f, (W / 2, 600), "Rp30.000", 235, INK, anchor="ma")
    d = ImageDraw.Draw(f)
    d.line([(180, 900), (900, 900)], fill=INK + (255,), width=14)
    sticker(f, (200, 990), "Harga sekali makan siang.", size=50, rot=-3)
    text(f, (W / 2, 1300), "*Deep clean standar, selesai +-3 hari.", 44, V3, anchor="ma")
    text(f, (W / 2, 1360), "Antar-jemput: biaya sesuai jarak.", 44, V3, anchor="ma")
    return f


def frame_local():
    f = ground(PAPER, dots=(1050, 250, 1150, 1500))
    d = ImageDraw.Draw(f)
    # dotted route + pins (stylised)
    for i in range(0, 26):
        x = 210 + i * 26
        y = 900 - int(90 * np.sin(i / 26 * np.pi))
        d.ellipse([x, y, x + 10, y + 10], fill=INK + (255,))
    for x, name in ((190, "BLITAR"), (770, "KEDIRI")):
        d.ellipse([x, 820, x + 34, 854], fill=INK + (255,))
        text(f, (x + 17, 880), name, 52, INK, anchor="ma")
    text(f, (W / 2, 420), "MELAYANI BLITAR & KEDIRI.", 82, INK, anchor="ma")
    sticker(f, (250, 1060), "Orang sini, buat orang sini.", size=50, rot=-3)
    text(f, (W / 2, 1300), "Antar-jemput tersedia, biaya sesuai jarak.", 44, V3, anchor="ma")
    return f


def frame_cta():
    f = ground(PAPER)
    logo_lockup(f, 540, 430, 540, colour=INK)
    d = ImageDraw.Draw(f)
    for y, glyph, value in ((700, "WA", "0895-3364-44449"), (990, "IG", "@santos.sneakerscare")):
        d.rounded_rectangle([120, y, 960, y + 210], radius=26, fill=INK + (255,))
        text(f, (230, y + 105), value, 58, PAPER, anchor="lm")
        text(f, (170, y + 105), glyph, 58, PAPER, anchor="lm")
    sticker(f, (250, 1320), "Serahin ke Santos.", size=64, rot=-2)
    text(f, (W / 2, 1520), "CHAT ATAU DM SEKARANG", 48, INK, anchor="ma")
    return f


def main():
    K, B, aK, aB, iou = lk.prepared()
    Kc, Bc = K[..., :3], B[..., :3]
    frames = [
        ("B1 0.4s HOOK", frame_hook(Kc, aK, 0)),
        ("B1 1.9s WAJAR", frame_hook(Kc, aK, 1)),
        ("B2 3.7s PAIN", frame_pain(Kc, aK)),
        ("B3 6.7s TURN", frame_turn()),
        ("B4 10.0s SCRUB", frame_money(Kc, aK, Bc, aB, "scrub")),
        ("B4 13.3s EXPOSE", frame_money(Kc, aK, Bc, aB, "clean")),
        ("B5 17.3s RESULT", frame_result(Kc, aK, Bc, aB)),
        ("B6 22.0s PRICE", frame_price()),
        ("B7 25.3s LOCAL", frame_local()),
        ("B8 28.3s CTA", frame_cta()),
    ]
    scandir = QA / "previz"
    scandir.mkdir(exist_ok=True)
    tiles = []
    for name, im in frames:
        p = scandir / (name.split()[0] + "-" + name.split()[-1].lower() + ".png")
        im.convert("RGB").save(p)
        tiles.append((name, im.convert("RGB")))
    tw, th = 432, 768
    cols, rows = 5, 2
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * 16, rows * (th + 34) + 16), (60, 60, 60))
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(tiles):
        c, r = i % cols, i // cols
        x = 16 + c * (tw + 16)
        y = 16 + r * (th + 34)
        sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
        d.text((x, y + th + 6), name, font=font(20, "Nunito.ttf"), fill=(240, 240, 240))
    sheet.save(QA / "previz-board.png")
    print("wrote", QA / "previz-board.png", sheet.size)
    # the money-shot still, for approval
    still = frame_money(Kc, aK, Bc, aB, "scrub")
    still.convert("RGB").save(QA / "still-money-shot.png")
    print("wrote", QA / "still-money-shot.png")


if __name__ == "__main__":
    main()
