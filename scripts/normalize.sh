#!/usr/bin/env bash
# Two-pass loudness normalisation for the delivered ad: measure, then apply, then QA.
# Usage: bash scripts/normalize.sh out/santos-raw.mp4 out/final.mp4
set -euo pipefail

IN="${1:-out/santos-raw.mp4}"
OUT="${2:-out/final.mp4}"

ffmpeg -hide_banner -nostats -i "$IN" \
  -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2> loudness.json || true

FILTER=$(python3 scripts/parse_loudness.py loudness.json)
echo "loudnorm filter: $FILTER"

ffmpeg -y -hide_banner -i "$IN" -af "$FILTER" \
  -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"

echo "--- QA: container ---"
ffprobe -v error -show_entries format=duration,size \
  -show_entries stream=codec_name,width,height,r_frame_rate,channels -of default=nw=1 "$OUT"
echo "--- QA: loudness (target -14 LUFS, true peak <= -1.5 dBTP) ---"
ffmpeg -hide_banner -nostats -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | tail -12
