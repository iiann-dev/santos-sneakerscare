#!/usr/bin/env python3
"""Read ffmpeg loudnorm's measurement JSON and print a second-pass filter string.

Usage: ffmpeg ... -af loudnorm=...:print_format=json -f null - 2> loudness.json
       python3 scripts/parse_loudness.py loudness.json
"""
import json
import sys
from pathlib import Path

raw = Path(sys.argv[1] if len(sys.argv) > 1 else "loudness.json").read_text()
i = raw.rfind("{")
if i < 0:
    raise SystemExit("no JSON object found in loudnorm output")
d = json.loads(raw[i:])
print(
    "loudnorm=I=-14:TP=-1.5:LRA=11"
    f":measured_I={d['input_i']}:measured_TP={d['input_tp']}"
    f":measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}"
    f":offset={d['target_offset']}:linear=true"
)
