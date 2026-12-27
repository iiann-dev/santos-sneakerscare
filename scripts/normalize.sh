#!/usr/bin/env bash
# Two-pass loudness normalisation for the delivered ad: measure, then apply, then QA.
# Falls back to a single-pass filter when loudnorm's measurement JSON is unavailable, and
# says why in the log instead of dying on a silent parse error.
# Usage: bash scripts/normalize.sh out/santos-raw.mp4 out/final.mp4
set -euo pipefail

IN="${1:-out/santos-raw.mp4}"
OUT="${2:-out/final.mp4}"
TARGET="I=-14:TP=-1.5:LRA=11"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FATAL: ffmpeg is not installed on this runner" >&2
  exit 127
fi

echo "ffmpeg: $(ffmpeg -version | head -1)"
echo "input : $IN ($(stat -c%s "$IN") bytes)"

set +e
ffmpeg -hide_banner -nostats -i "$IN" -af "loudnorm=${TARGET}:print_format=json" -f null - \
  2> loudness.json
echo "measurement exit code: $?"
set -e

FILTER=""
if [ -s loudness.json ]; then
  FILTER=$(python3 scripts/parse_loudness.py loudness.json 2>/dev/null || true)
fi
if [ -z "$FILTER" ]; then
  echo "--- measurement output not usable, falling back to single-pass loudnorm ---"
  tail -30 loudness.json 2>/dev/null || true
  FILTER="loudnorm=${TARGET}"
fi

echo "loudnorm filter: $FILTER"
ffmpeg -y -hide_banner -i "$IN" -af "$FILTER" \
  -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"

echo "--- QA: container ---"
ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,width,height,r_frame_rate,channels -of default=nw=1 "$OUT"
echo "--- QA: loudness (target -14 LUFS, true peak <= -1.5 dBTP) ---"
ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | tail -12
