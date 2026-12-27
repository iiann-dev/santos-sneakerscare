#!/usr/bin/env python3
"""Read ffmpeg loudnorm's measurement JSON and print a second-pass filter string.

Usage: ffmpeg ... -af loudnorm=...:print_format=json -f null - 2> loudness.json
       python3 scripts/parse_loudness.py loudness.json
"""
import json
import re
import sys
from pathlib import Path

raw = Path(sys.argv[1] if len(sys.argv) > 1 else "loudness.json").read_text()
# ffmpeg versions wrap the summary differently; take the object that actually carries input_i
m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", raw, re.S)
if not m:
    raise SystemExit("no loudnorm measurement object found in the output")
d = json.loads(m.group(0))
print(
    "loudnorm=I=-14:TP=-3:LRA=11"
    f":measured_I={d['input_i']}:measured_TP={d['input_tp']}"
    f":measured_LRA={d['input_lra']}:measured_thresh={d['input_thresh']}"
    f":offset={d['target_offset']}"
)
