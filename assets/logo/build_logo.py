#!/usr/bin/env python3
"""Santos Sneakers Care logo -- redraw the 640x640 reference as clean vector SVG.

Pipeline (deterministic; rsvg-convert only needed for the raster previews):
  grayscale reference -> 4x bicubic upscale + gaussian blur -> iso threshold (150)
  -> marching-squares contours (outer shapes AND holes) -> moving-average smooth
  -> arc-length resample -> RDP simplify -> Catmull-Rom to cubic beziers

Outputs, written next to this script:
  logo-mark.svg        mark only, paper fill on transparent (body, crescent,
                       both eyelet holes, right blob) + the two slot lines in ink
  logo-mark-light.svg  same mark inverted (ink fill, paper slots)
  logo-lockup.svg      mark + rule + traced wordmark, paper fill
  logo-lockup-light.svg
  preview-dark.png / preview-light.png   1024 px raster checks
  build-metrics.json   measured geometry + reproduction IoU
"""
import json
import subprocess
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
REF = HERE / "logo-reference-640.png"
SCALE = 4          # tracing upscale factor
THRESH = 150       # iso level, 0..255 grayscale
INK = "#0A0A0A"
PAPER = "#FFFFFF"
MIN_LOOP_AREA = 500.0     # at 4x scale: drops the traced slot notch, keeps eyelets

# The two hanging lace slots inside the bowl, measured on the reference (1x px).
# Reference profile at y=395..425: dips centred on x=295.5 (w~4.5) and x=305.5 (w~5),
# running from the crescent edge down to y=428.
SLOTS = [dict(x=293.4, y=390.0, w=4.6, h=38.6, rx=1.6),
         dict(x=302.6, y=390.0, w=5.2, h=38.6, rx=1.6)]


# ------------------------------------------------------------------ primitives
def load_gray():
    return np.asarray(Image.open(REF).convert("L")).astype(np.float32)


def upscale(g, scale=SCALE, blur=2.2):
    im = Image.fromarray(g.astype(np.uint8)).resize(
        (g.shape[1] * scale, g.shape[0] * scale), Image.BICUBIC)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32)


def label(mask):
    lab = np.zeros(mask.shape, np.int32)
    comps = []
    h, w = mask.shape
    for y0, x0 in zip(*np.nonzero(mask)):
        if lab[y0, x0]:
            continue
        n = len(comps) + 1
        q = deque([(y0, x0)])
        lab[y0, x0] = n
        pts = []
        while q:
            y, x = q.popleft()
            pts.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n
                    q.append((ny, nx))
        ys = np.array([p[0] for p in pts]); xs = np.array([p[1] for p in pts])
        comps.append(dict(n=n, area=len(pts), x0=int(xs.min()), x1=int(xs.max()),
                          y0=int(ys.min()), y1=int(ys.max())))
    return lab, comps


def boundary_loops(mask):
    """Marching-squares contours of a binary mask -> list of ordered (x, y) loops."""
    m = np.pad(mask, 1, constant_values=False).astype(np.uint8)
    h, w = m.shape
    segs = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            tl, tr, br, bl = m[y - 1, x - 1], m[y - 1, x], m[y, x], m[y, x - 1]
            c = (tl << 3) | (tr << 2) | (br << 1) | bl
            if c in (0, 15):
                continue
            top, bottom = ("h", y - 1, x), ("h", y, x)
            left, right = ("v", y, x - 1), ("v", y, x)
            pairs = {1: [(left, bottom)], 2: [(bottom, right)], 3: [(left, right)],
                     4: [(top, right)], 5: [(top, left), (bottom, right)],
                     6: [(top, bottom)], 7: [(top, left)], 8: [(top, left)],
                     9: [(top, bottom)], 10: [(top, right), (bottom, left)],
                     11: [(top, right)], 12: [(left, right)], 13: [(bottom, right)],
                     14: [(left, bottom)]}[c]
            segs.extend(pairs)
    adj = {}
    for a, b in segs:
        adj.setdefault(a, []).append(b)
        adj.setdefault(b, []).append(a)
    loops, visited = [], set()
    for start in adj:
        if start in visited:
            continue
        loop = [start]
        visited.add(start)
        prev, cur = None, start
        while True:
            nxt = [n for n in adj[cur] if n != prev and n not in visited]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
            visited.add(cur)
            loop.append(cur)
        if len(loop) > 12:
            pts = [((x + 0.5 - 1.0, y - 1.0) if k == "h" else (x - 1.0, y + 0.5 - 1.0))
                   for k, y, x in loop]
            loops.append(np.array(pts, dtype=np.float32))
    return loops


def loop_area(lp):
    x, y = lp[:, 0], lp[:, 1]
    return abs(float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))) / 2


def smooth_closed(pts, win):
    if win <= 1:
        return pts
    k = np.ones(win) / win
    out = np.empty_like(pts)
    for i in range(2):
        v = np.concatenate([pts[-win:, i], pts[:, i], pts[:win, i]])
        out[:, i] = np.convolve(v, k, mode="valid")[:len(pts)]
    return out


def resample(pts, step):
    d = np.linalg.norm(np.diff(np.vstack([pts, pts[:1]]), axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(d)])
    total = cum[-1]
    n = max(8, int(round(total / step)))
    t = np.linspace(0, total, n, endpoint=False)
    x = np.interp(t, cum, np.concatenate([pts[:, 0], pts[:1, 0]]))
    y = np.interp(t, cum, np.concatenate([pts[:, 1], pts[:1, 1]]))
    return np.stack([x, y], 1)


def rdp(points, eps):
    pts = np.asarray(points)
    if len(pts) < 3:
        return pts
    keep = np.zeros(len(pts), bool)
    keep[0] = keep[-1] = True

    def rec(a, b):
        if b <= a + 1:
            return
        p0, p1 = pts[a], pts[b]
        d = p1 - p0
        L = float(np.hypot(*d))
        seg = pts[a + 1:b]
        dist = (np.hypot(seg[:, 0] - p0[0], seg[:, 1] - p0[1]) if L == 0 else
                np.abs(d[0] * (seg[:, 1] - p0[1]) - d[1] * (seg[:, 0] - p0[0])) / L)
        i = int(np.argmax(dist))
        if dist[i] > eps:
            keep[a + 1 + i] = True
            rec(a, a + 1 + i)
            rec(a + 1 + i, b)

    rec(0, len(pts) - 1)
    return pts[keep]


def rdp_closed(pts, eps):
    pts = np.asarray(pts)
    i0 = int(np.argmax(np.hypot(pts[:, 0] - pts[0, 0], pts[:, 1] - pts[0, 1])))
    rot = np.vstack([pts[i0:], pts[:i0 + 1]])
    return rdp(rot, eps)[:-1]


def fmt(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return s if s else "0"


def catmull_path(pts):
    """Closed Catmull-Rom spline through pts as one SVG subpath."""
    n = len(pts)
    segs = []
    for i in range(n):
        p0, p1, p2, p3 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = p1 + (p2 - p0) / 6.0
        c2 = p2 - (p3 - p1) / 6.0
        segs.append(f"C{fmt(c1[0])},{fmt(c1[1])} {fmt(c2[0])},{fmt(c2[1])} "
                    f"{fmt(p2[0])},{fmt(p2[1])}")
    return f"M{fmt(pts[0][0])},{fmt(pts[0][1])} " + " ".join(segs) + " Z"


def loops_to_path(loops, offset=(0.0, 0.0), win=11, step=3.0, eps=1.1,
                  min_area=MIN_LOOP_AREA):
    parts = []
    for lp in loops:
        if loop_area(lp) < min_area:
            continue
        p = lp + np.array(offset, np.float32)
        p = smooth_closed(p, win)
        p = resample(p, step)
        p = rdp_closed(p, eps)
        parts.append(catmull_path(p / SCALE))
    return " ".join(parts)


# ------------------------------------------------------------------ main
def main():
    g = load_gray()
    up = upscale(g)
    mask = up > THRESH
    lab, comps = label(mask)
    big = sorted(comps, key=lambda c: -c["area"])
    body = big[0]
    blob = next(c for c in big[1:] if c["area"] > 3000 and c["y0"] < 1500)
    rule = next(c for c in big[1:] if c["area"] > 2000 and c["y0"] > 1500)

    pad = 8
    by0, bx0 = body["y0"] - pad, body["x0"] - pad
    body_loops = boundary_loops(lab[by0:body["y1"] + pad, bx0:body["x1"] + pad] == body["n"])
    body_loops.sort(key=loop_area, reverse=True)
    print("body loops (area @4x):", [int(loop_area(l)) for l in body_loops])
    mark_path = loops_to_path(body_loops, offset=(bx0, by0))

    blob_loops = boundary_loops(lab == blob["n"])
    blob_loops.sort(key=loop_area, reverse=True)
    mark_path += " " + loops_to_path(blob_loops[:1])

    band = np.zeros_like(mask)
    band[470 * SCALE:510 * SCALE, :] = mask[470 * SCALE:510 * SCALE, :]
    word_path = loops_to_path(boundary_loops(band), win=9, step=2.5, eps=0.9, min_area=25)

    rule_rect = (rule["x0"] / SCALE, rule["y0"] / SCALE,
                 (rule["x1"] - rule["x0"]) / SCALE, (rule["y1"] - rule["y0"]) / SCALE)

    def slots(fill):
        return "".join(
            f'<rect x="{fmt(s["x"])}" y="{fmt(s["y"])}" width="{fmt(s["w"])}" '
            f'height="{fmt(s["h"])}" rx="{fmt(s["rx"])}" fill="{fill}"/>' for s in SLOTS)

    def write(name, body_fill, slot_fill, with_lockup):
        shapes = f'<path d="{mark_path}" fill="{body_fill}" fill-rule="evenodd"/>{slots(slot_fill)}'
        if with_lockup:
            shapes += (f'<rect x="{fmt(rule_rect[0])}" y="{fmt(rule_rect[1])}" '
                       f'width="{fmt(rule_rect[2])}" height="{fmt(rule_rect[3])}" fill="{body_fill}"/>'
                       f'<path d="{word_path}" fill="{body_fill}" fill-rule="evenodd"/>')
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" '
               f'width="640" height="640">{shapes}</svg>')
        (HERE / name).write_text(svg)
        return svg

    write("logo-mark.svg", PAPER, INK, False)
    write("logo-mark-light.svg", INK, PAPER, False)
    write("logo-lockup.svg", PAPER, INK, True)
    write("logo-lockup-light.svg", INK, PAPER, True)

    # ---- reproduction check against the reference -------------------------
    out = HERE / "build"
    out.mkdir(exist_ok=True)

    def render(name, dest):
        subprocess.run(["rsvg-convert", "-w", "640", "-h", "640", str(HERE / name),
                        "-o", str(dest)], check=True)
        return np.asarray(Image.open(dest).convert("RGBA"))[:, :, 3] > 128

    ref1 = np.asarray(Image.open(REF).convert("L")) > THRESH
    ref_mark = ref1[160:445, :]
    got_mark = render("logo-mark.svg", out / "mark.png")[160:445, :]
    ref_word = np.zeros_like(ref1)
    ref_word[470:510, :] = ref1[470:510, :]
    got_word = np.zeros_like(ref1)
    got_word[470:510, :] = render("logo-lockup.svg", out / "lockup.png")[470:510, :]

    metrics = dict(
        body_bbox_1x=[body["x0"] / SCALE, body["y0"] / SCALE, body["x1"] / SCALE, body["y1"] / SCALE],
        blob_bbox_1x=[blob["x0"] / SCALE, blob["y0"] / SCALE, blob["x1"] / SCALE, blob["y1"] / SCALE],
        rule_rect_1x=[round(v, 2) for v in rule_rect],
        mark_iou=round(float((ref_mark & got_mark).sum() / (ref_mark | got_mark).sum()), 4),
        wordmark_iou=round(float((ref_word & got_word).sum() / (ref_word | got_word).sum()), 4),
        mark_nodes=mark_path.count("C"), wordmark_nodes=word_path.count("C"),
    )
    json.dump(metrics, open(HERE / "build-metrics.json", "w"), indent=1)
    print(json.dumps(metrics, indent=1))

    # ---- previews --------------------------------------------------------
    for name, lockup, bg in (("preview-dark.png", "logo-lockup.svg", INK),
                             ("preview-light.png", "logo-lockup-light.svg", PAPER)):
        txt = (HERE / lockup).read_text().replace(
            "<svg ", f'<svg style="background:{bg}" ', 1)
        tmp = out / f"{name}.svg"
        tmp.write_text(txt)
        subprocess.run(["rsvg-convert", "-w", "1024", "-h", "1024", str(tmp),
                        "-o", str(HERE / name)], check=True)


if __name__ == "__main__":
    main()
