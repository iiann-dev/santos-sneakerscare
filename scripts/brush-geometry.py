"""Work out brush-stroke geometry that actually covers the whole shoe box.

The old strokes were hand-placed and only swept a diagonal corridor across the lower-left of the
box, so the top of the shoe stayed dirty. These are laid out as parallel bands on a fixed pitch,
perpendicular to the sweep direction, and the pitch is chosen so neighbouring bands overlap.
"""
import math

W, H = 940.0, 746.0  # the hero placement in B4
DIR = (0.74, -0.67)  # sweep direction (up and to the right), pixel space
PERP = (0.67, 0.74)  # perpendicular to it
N = 6
PITCH = 230.0  # px between band centre lines
HALF_LEN = 700.0  # half length of each band along the sweep direction
THICK = 0.30 * W  # band thickness

print(f"thickness {THICK:.0f}px, pitch {PITCH:.0f}px -> overlap {THICK - PITCH:.0f}px")
print(f"perpendicular span needed: {W * abs(PERP[0]) + H * abs(PERP[1]):.0f}px")
print(f"perpendicular span covered: {(N - 1) * PITCH + THICK:.0f}px")

cx, cy = W / 2, H * 0.54
rows = []
for i in range(N):
    k = i - (N - 1) / 2
    ox = cx + PERP[0] * k * PITCH
    oy = cy + PERP[1] * k * PITCH
    sx, sy = ox - DIR[0] * HALF_LEN, oy - DIR[1] * HALF_LEN
    ex, ey = ox + DIR[0] * HALF_LEN, oy + DIR[1] * HALF_LEN
    rows.append((sx / W, sy / H, ex / W, ey / H))

print("\nSTROKES (normalised to the box), in sweep order:")
for r in rows:
    print("  [%.2f, %.2f, %.2f, %.2f]," % r)

# how much of the box's corners each band reaches, as a sanity check
print("\ncorner coverage check (distance from each box corner to the nearest band centre line):")
corners = [(0, 0), (W, 0), (0, H), (W, H)]
for cxx, cyy in corners:
    best = None
    for i in range(N):
        k = i - (N - 1) / 2
        ox = cx + PERP[0] * k * PITCH
        oy = cy + PERP[1] * k * PITCH
        d = abs((cxx - ox) * PERP[0] + (cyy - oy) * PERP[1])
        best = d if best is None else min(best, d)
    print(f"  corner {cxx:4.0f},{cyy:4.0f} -> {best:5.0f}px from the nearest band centre "
          f"({'covered' if best <= THICK / 2 else 'NOT covered'})")
