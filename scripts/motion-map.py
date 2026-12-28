"""Reproduce the MOTION number frame by frame, so we can see where it comes from.

The metric (from the motionmaxxing look.py): for each pair of consecutive frames, take the mean
absolute luma difference on a 96x54 analysis frame, then average over the whole film. It measures
how much the picture changes per frame, nothing else.
"""
import subprocess
import sys

import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else "out/santos-30-final.mp4"
W, H, FPS = 96, 54, 30.0

raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", SRC, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"],
    check=True, capture_output=True,
).stdout
n = len(raw) // (W * H)
fr = np.frombuffer(raw[: n * W * H], dtype=np.uint8).reshape(n, H, W).astype(np.float32)
d = np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))  # per-frame change, 0..255

print(f"frames {n}, mean frame-to-frame change {d.mean():.2f}/255")
print("human-made launch films measured the same way: median 6.8, IQR 4.4-9.8\n")

# split into one-second buckets and print the mean per bucket
print("per-second mean (bar = change):")
for s in range(0, int(n / FPS)):
    seg = d[int(s * FPS): int((s + 1) * FPS)]
    bar = "#" * int(seg.mean() * 6)
    print(f"  {s:2d}s  {seg.mean():5.2f}  {bar}")

low = np.argsort(d)[:40]
# merge the lowest frames into stretches
low = np.sort(low)
runs = []
for i in low:
    if runs and i - runs[-1][1] <= 2:
        runs[-1][1] = i
    else:
        runs.append([i, i])
print("\nlowest-change stretches (this is what drags the average down):")
for a, b in runs:
    print(f"  {a/FPS:5.2f}-{b/FPS:5.2f}s  ({b-a+1:2d} frames, mean {d[a:b+1].mean():.2f})")
