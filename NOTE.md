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
| B1 hook | 0–180 | "this is about my dirty shoes, and it is not a lecture" | the real pair lands on the sheet and knocks three blank excuse cards across it; SEPATU KOTOR. / MALES NYUCI? then the handwritten Wajar. |
| B2 pain | 180–370 | "someone understands why it never happened" | the shoe steps aside and three sticker cards land with the words: kerja sampai malam / kuliah numpuk / sepatumu? terlantar |
| B3 turn | 370–435 | "there is a name for the fix" | the logo crashes in and settles, SERAHIN KE SANTOS. |
| B4 money shot | 435–567 | "it actually comes clean, and I did not have to do it" | five brush bands scrub the dirty photo into the clean one, foam, rinse, a four-frame hit-stop on the word "manis", a specular pass, then the world whitens in the same wipe |
| B5 result | 567–630 | "here is the proof, side by side" | before and after at the same scale, on paper, with soft contact shadows |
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

1. **Motion is quieter than a human-made film.** `look.py` measures a mean frame-to-frame luma
   change of 3.4/255 against a human band of 4.4–9.8 (median 6.8). The causes are known: B2
   holds one small shoe for 1.83 s with only grain and drift alive, and the paper beats are
   mostly type. Lifting it means animating the surface itself, not adding more elements.
2. **B2 is the emptiest beat.** 6.3 s of a small shoe in a corner with three stickers. It is
   readable but it is the one place where a viewer could get bored.
3. **The white flood is a deliberate hard-edged wipe.** Five broad clip-path bands; at 0.5× speed
   the band edges are visible as stripes. In motion it reads as one wipe; on a still it does not.
4. **Caption density is a client choice.** The build carries three modes (`full`, `minimal`,
   `off`); `minimal` is the default and the one delivered: a VO line only gets a caption when no
   sticker or headline already says it.

## How to rebuild

```bash
npm ci
npx remotion render src/index.ts Santos-30 out/santos-30.mp4        # picture + baked audio
scripts/normalize.sh out/santos-30.mp4 out/santos-30-final.mp4      # −14 LUFS, TP −3 dBTP
```

The GitHub Actions workflow (`.github/workflows/render.yml`) does both, plus the loudness
measurement and the QA stills, on a `workflow_dispatch`.
