#!/usr/bin/env python3
"""Conform assets/music.mp3 into a 30.750 s master bed for the Santos 30s ad.

The source track (40.32 s, 120 BPM, stereo 48 kHz) is built as
  intro 0.0-8.0 (muffled) | build 8.5-16.0 | full groove 16.0-39.4 | final hit ~39.0 | tail
so its own drop sits at 16.0, which is 8 s too late for the storyboard.

Conform (all joints on the 120 BPM beat grid, beat = 0.5 s):
  ad 0.00- 8.00  <- track  0.00- 8.00   (muffled intro)
  ad 8.00-29.00  <- track 16.00-37.00   (full groove; drop lands exactly on 8.000)
  ad 29.00-30.32 <- track 39.00-40.32   (final hit + natural tail)
  ad 30.32-30.75 <- silence pad

Joints get an 8 ms equal-power crossfade and are scored for click and chroma
continuity, so the result is auditable instead of assumed.

Outputs (assets/audio/):
  music-30.wav        30.750 s, 48 kHz, 24-bit stereo
  conform-report.json detection times, joint scores, loudness
"""
import json
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "music.mp3"          # assets/music.mp3 (carries a cover-art video stream)
SR = 48000
OUT_S = 30.750
XFADE_MS = 8.0


def decode(path):
    """Decode the audio stream only (skips the embedded cover-art video stream)."""
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a", "-ac", "2",
         "-ar", str(SR), "-f", "f32le", "-"],
        check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2).astype(np.float64)


def env_db(x, win_ms=5.0):
    w = int(SR * win_ms / 1000)
    n = len(x) // w
    frames = x[:n * w].reshape(n, w, 2).mean(1)
    rms = np.sqrt((frames ** 2).mean(1)) + 1e-12
    return 20 * np.log10(rms), w


def find_onset(x, t0, t1, jump_db=6.0):
    """First window in [t0,t1] whose level jumps by jump_db over the previous window."""
    db, w = env_db(x)
    i0, i1 = int(t0 * SR / w), int(t1 * SR / w)
    for i in range(max(i0, 1), i1):
        if db[i] - db[i - 1] >= jump_db:
            return i * w / SR
    return None


def find_drop(x, t0=15.0, t1=17.0, win_ms=10.0, thresh_db=12.0):
    """Sustained level jump = the drop onset (10 ms windows, 2 s baseline)."""
    w = int(SR * win_ms / 1000)
    n = len(x) // w
    frames = x[:n * w].reshape(n, w, 2).mean(1)
    db = 20 * np.log10(np.sqrt((frames ** 2).mean(1)) + 1e-12)
    i0, i1 = int(t0 * 1000 / win_ms), int(t1 * 1000 / win_ms)
    for i in range(max(i0, 200), min(i1, n - 20)):
        base = np.median(db[i - 200:i])
        if db[i] - base >= thresh_db and db[i:i + 20].mean() - base >= thresh_db:
            j = i
            while j > 0 and db[j - 1] > base + 6.0:
                j -= 1
            return j * win_ms / 1000, float(db[i] - base)
    return None, 0.0


def snap_beat(t, grid=0.5, tol=0.04):
    """Snap to the 120 BPM beat grid when within tol seconds."""
    g = round(t / grid) * grid
    return g if abs(g - t) <= tol else t


def find_final_hit(x, t0=36.0, t1=None):
    """Last strong transient (>= 6 ms above the local 3 s median) and its onset."""
    db, w = env_db(x)
    t1 = t1 or len(x) / SR
    i0, i1 = int(t0 * SR / w), int(min(t1, len(x) / SR) * SR / w)
    seg = db[i0:i1]
    med = np.median(seg)
    loud = np.nonzero(seg > med + 6.0)[0]
    if not len(loud):
        return None
    last = i0 + int(loud[-1])
    # walk back to the start of the burst
    i = last
    while i > i0 and db[i - 1] > med + 2.0:
        i -= 1
    return i * w / SR


def chroma(x):
    """12-bin chroma vector from an FFT magnitude spectrum."""
    seg = x if x.ndim == 1 else x.mean(1)
    if len(seg) < 4096:
        seg = np.pad(seg, (0, 4096 - len(seg)))
    win = np.hanning(len(seg))
    mag = np.abs(np.fft.rfft(seg * win))
    freqs = np.fft.rfftfreq(len(seg), 1 / SR)
    keep = (freqs > 65) & (freqs < 2000)
    f, m = freqs[keep], mag[keep]
    if m.sum() <= 0:
        return np.zeros(12)
    midi = 69 + 12 * np.log2(f / 440.0)
    bins = np.round(midi).astype(int) % 12
    out = np.zeros(12)
    np.add.at(out, bins, m)
    return out / (np.linalg.norm(out) + 1e-12)


def cos(a, b):
    return float(a @ b / ((np.linalg.norm(a) * np.linalg.norm(b)) + 1e-12))


def xfade_join(a, b, ms=XFADE_MS):
    """Equal-power crossfade of the last ms of a with the first ms of b."""
    n = int(SR * ms / 1000)
    if n < 2:
        return np.vstack([a, b]), None
    t = np.linspace(0, np.pi / 2, n)
    ga, gb = np.cos(t)[:, None], np.sin(t)[:, None]
    mixed = a[-n:] * ga + b[:n] * gb
    out = np.vstack([a[:-n], mixed, b[n:]])
    return out, (a[-n:], b[:n], mixed)


def click_metric(before, after, mixed):
    """Compare the largest sample-to-sample step at the joint with the local norm."""
    joint = np.vstack([before, after])
    steps = np.abs(np.diff(joint[:, 0]))
    local = np.median(np.abs(np.diff(mixed[:, 0]))) + 1e-9
    return float(steps.max() / local), float(steps.max())


def main():
    x = decode(SRC)
    dur = len(x) / SR
    print(f"source: {dur:.3f} s, {x.shape[1]}ch @ {SR} Hz")

    drop, drop_db = find_drop(x)
    tail = find_final_hit(x)
    drop = snap_beat(drop or 16.0)
    tail = tail or 39.0
    print(f"detected drop onset  {drop:.3f} s (sustained jump {drop_db:.1f} dB)")
    print(f"detected final hit   {tail:.3f} s")

    drop = round(drop, 3)
    tail = round(tail, 3)

    s1_end = 8.000
    # Tail is end-aligned: the track's own ending lands on the ad's last frame,
    # so the bed keeps playing under the closing VO line instead of stopping early.
    tail_start = 38.500
    tail_len = dur - tail_start
    s2_len = OUT_S - s1_end - tail_len          # groove section, ad 8.000 -> 28.930

    a = x[: int(s1_end * SR)]
    drop_i = int(round(drop * SR))
    b = x[drop_i: drop_i + int(round(s2_len * SR))]
    tail_i = int(round(tail_start * SR))
    c = x[tail_i: tail_i + int(round(tail_len * SR))]

    seg1, j1 = xfade_join(a, b)
    seg2, j2 = xfade_join(seg1, c)
    total = np.vstack([seg2, np.zeros((int(OUT_S * SR) - len(seg2), 2))])

    report = dict(
        source_duration=round(dur, 3),
        detected_drop=drop, detected_final_hit=tail,
        map=[dict(ad=f"0.000-{s1_end:.3f}", track=f"0.000-{s1_end:.3f}"),
             dict(ad=f"{s1_end:.3f}-{s1_end + s2_len:.3f}",
                  track=f"{drop:.3f}-{drop + s2_len:.3f}"),
             dict(ad=f"{s1_end + s2_len:.3f}-{OUT_S:.3f}",
                  track=f"{tail_start:.3f}-{dur:.3f}")],
        output_duration=round(len(total) / SR, 3),
        joints=[], )

    # joint diagnostics: rebuild without the crossfade to score the raw splice
    for name, pre, post, at in (("ad 8.000", a, b, s1_end),
                                (f"ad {s1_end + s2_len:.3f}", b, c, s1_end + s2_len)):
        raw_click, raw_step = click_metric(pre[-int(0.05 * SR):], post[:int(0.05 * SR)],
                                           np.vstack([pre[-int(0.05 * SR):], post[:int(0.05 * SR)]]))
        report["joints"].append(dict(
            at_seconds=at,
            chroma_cosine=round(cos(chroma(pre[-int(0.5 * SR):]), chroma(post[:int(0.5 * SR)])), 3),
            raw_step_over_local_median=round(raw_click, 2),
            raw_step_amplitude=round(raw_step, 5),
        ))

    wav = HERE / "music-30.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2",
                    "-i", "-", "-c:a", "pcm_s24le", str(wav)],
                   input=total.astype("<f4").tobytes(), check=True)

    loud = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(wav),
                           "-af", "ebur128=peak=true", "-f", "null", "-"],
                          capture_output=True, text=True).stderr
    for line in loud.splitlines():
        s = line.strip()
        if s.startswith(("I:", "Peak:")) or "Integrated loudness" in s:
            print("  ", s)

    json.dump(report, open(HERE / "conform-report.json", "w"), indent=1)
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
