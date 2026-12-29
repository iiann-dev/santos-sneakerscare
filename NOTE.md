# Santos Sneakerscare — 30s ad, build note

## The one idea

A monochrome photocopy/print-shop world that goes white at the exact moment the customer's own
shoe comes clean. The shoe is the only colour in the film: it is the proof, so it is never
graded, never recoloured, never replaced by a drawing.

The film sells relief, not shine: the competitors for this business are a bar of soap and a
brush, so the ad buys back the viewer's evening.

## What each beat buys

| Beat | Frames | Buys | What is on screen |
|---|---|---|---|
| B1 hook | 0–180 | "this is about my dirty shoes, and it is not a lecture" | the real pair lands and throws a spreading cloud of dust (contact flash, two shockwave rings, 34 grains, falling fibres); SEPATU KOTOR. and MALES NYUCI? at the same weight, the shoe crossing only the lower third of the second line; then the stage clears and Wajar. lands alone, zooming in with a second ink pass snapping into registration |
| B2 pain | 180–370 | "someone understands why it never happened" | the sheet is clean - no shoe in a corner. Two excuses are written on torn slips and pile up (the second sheet's contact shadow falls along its own top edge, so the stack reads as two sheets); the pile sweeps away, SEPATUMU? lands alone, and the shoe those words meant comes out of them: it pulls out of the word's own box, falls under gravity, bounces twice and settles upside down |
| B3 turn | 370–435 | "there is a name for the fix" | the logo crashes in and settles, SERAHIN KE SANTOS. |
| B4 money shot | 435–567 | "it actually comes clean, and I did not have to do it" | six overlapping brush bands scrub the dirty photo into the clean one (230 px pitch, 282 px thick, so the bands overlap and the union covers the whole silhouette), foam, rinse, a four-frame hit-stop on the word "manis", a specular pass, then the world whitens in the same wipe |
| B5 result | 567–630 | "here is the proof, side by side" | two comparison prints side by side, both landing on the same beat, the clean one stepping forward on "siap" |
| B6 price | 630–740 | "it is affordable, and it is specific" | a paper price tag with a punched hole drops in; the number is swept on by a print bar: Rp30.000 |
| B7 local | 740–831 | "they are my neighbours, and pickup is possible" | a hand-drawn route between Blitar and Kediri, plus two notes: selesai ±3 hari, antar-jemput sesuai jarak |
| B8 CTA | 831–923 | "here is how to reach them" | a rubber stamp hits the sheet, then two stickers, the IG one peeking out from under the WA one |

## What is real, and what is made

- **Real:** the two shoe photographs (before and after, the same pair, supplied by the client);
  the voice-over take (delivered as a file, transcribed for timing, not re-paced); the music
  bed (licensed source, spliced to the cut points); the SFX pack delivered by the audio profile;
  the logo, redrawn as vectors from the only surviving reference; the price, hours, service
  radius, phone number and Instagram handle.
- **Made in code:** every ground, texture, sticker, stamp, card, tag, route and type animation.
  The ink and paper surfaces are generated pixel plates (`assets/ground/build_ground.py`), not
  photographs of paper. No 3D, no stock footage, no template.
- **Not on screen:** any claim that the photos are unretouched. The client asked for that
  annotation to be removed, and a caption asserting honesty is weaker than the photo itself.

## Gates (computed on the delivered file, `look.py`)

| Gate | Result |
|---|---|
| G0 render exists | **PASS** — 923 frames, 1080×1920, 30.80 s, audio present (matches `--expect 30.77`) |
| G2 no empty frame | **PASS** — no run of more than 3 flat frames |
| G3 end card hold | **PASS** — end hold 0.67 s (inside 0.6–1.4 s); final shot 3.10 s = 10 % of the film |
| G1 proof readable | by eye: the shoe is 0.87 W at the money shot, on a lit surface, in colour |
| G4 one hero per frame | by eye: at most two objects per frame, and the second is always ≥2× smaller |
| G5 no page chrome | no corner labels, no counters, no timecodes, no progress bar. One divider rule was removed from the ending in the visual pass because it read as footer chrome |

Audio: integrated −14.2 LUFS, LRA 3.9 LU, true peak −2.4 dBFS. Speech windows sit about 13 dB
above the music-only windows, measured on the delivered mix.

## Known weaknesses (not fixed)

1. **Motion is quieter than a human-made film, and no honest change this film can make moves it
   much.** `look.py` measures a mean frame-to-frame luma change of **2.53/255** against a human
   band of 4.4-9.8 (median 6.8), up from 2.32 after a living-frame pass. Two experiments, both
   measured on the delivered file:
   - A slow photocopier light bar crawling down every scene (large area, in world): the number did
     not move at all (holds stayed at 0.12-0.18). The metric is computed on a 96x54 analysis frame,
     so one analysis pixel averages 11 real pixels - a soft light pass averages away.
   - A slow push-in inside every scene, resetting at each cut (5% over the scene): holds rose from
     0.05-0.18 to 0.15-0.31 and the film mean from 2.32 to 2.53. Real, but small.
   The conclusion is that the measure rewards the whole picture moving fast; to reach 4.4 this film
   would need roughly ten times more movement, i.e. a constantly drifting frame, which fights the
   calm of a halftone print look. `look.py` prints its motion finding as a QUESTION, not a gate, and
   the honest reading of the per-second map is that this film spends its motion where the story is:
   0s landing 5.2, 11s the shoe falling 7.0, 14s the scrub 12.7, 18s the flood 8.2 - and holds
   between them. That is a design choice, not a defect.
2. **B2 is deliberately still, and that is the trade.** The client asked for a clean screen; a
   clean screen has less happening in it. If it reads slow on a phone, the cheapest change is to
   pull the two slip landings closer together, which shortens the hold.
3. **The white flood is a deliberate hard-edged wipe.** Five wedges widen out of the shoe with
   different slants, so the advancing front is ragged. At half speed the slant edges are visible;
   at speed it reads as one flood. Verified on the delivered file: mean luma climbs 34 → 84 → 165
   → **230** between 17.90 s and 18.20 s, i.e. the world is fully white 0.6 s before the line
   "Bersih lagi."
4. **The film now carries no captions at all.** The client asked for the small text out of B4, B5
   and B8, and those were the only three lines that had no sticker or headline already saying them
   (the other beats dropped their captions earlier for the same reason - the type already says it).
   `minimal` therefore renders nothing today; `full` still exists behind the `captions` prop if the
   lines are ever needed for sound-off viewers. The three lines are still spoken: "Kamu tinggal
   duduk manis.", "Siap dipakai.", "Chat atau DM sekarang." If they are ever needed on screen, the
   honest fix is to fold them into the design - a third line in the B5 headline block, a line above
   the B8 stamp - not to bring the caption row back.

## How to rebuild

```bash
npm ci
npx remotion render src/index.ts Santos-30 out/santos-30.mp4        # picture + baked audio
scripts/normalize.sh out/santos-30.mp4 out/santos-30-final.mp4      # −14 LUFS, TP −3 dBTP
```

The GitHub Actions workflow (`.github/workflows/render.yml`) does both, plus the loudness
measurement and the QA stills, on a `workflow_dispatch`.

## Local preview, loopback only

Remotion Studio has no host flag and `getPortConfig()` in `@remotion/renderer` hardcodes
`'0.0.0.0'`, so a plain `npx remotion studio` is reachable from the whole LAN and over
Tailscale. When the preview must stay on this machine, start it through the wrapper:

```bash
bash scripts/studio-local.sh --port=3100
```

It sets `NODE_OPTIONS=--require scripts/force-loopback.cjs`, which rewrites every
`server.listen()` host to `127.0.0.1`. Check it held, do not assume:

```bash
ss -ltn | grep 3100                                   # 127.0.0.1:3100, not *:3100
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3100/     # 200
curl -s -m 5 http://192.168.1.8:3100/                  # refused
```

CI never sets `NODE_OPTIONS`, so renders on the runner are unaffected.
