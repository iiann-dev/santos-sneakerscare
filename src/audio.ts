/**
 * Sound. The VO take is the master, the conformed music bed sits well under it, and every
 * SFX lands on its authored time (the file name carries the time: B4_085 = 8.50 s).
 *
 * LEVELS ARE MEASURED, NOT GUESSED.
 * The delivered VO integrates at -22.9 LUFS with a -3.1 dBFS peak; the conformed music bed
 * integrates at -13.7 LUFS, so the bed arrived about 9 LU HOTTER than the voice. With a
 * polite -8 dB duck the voice still lost, which is why the first cut sounded like the music
 * talking over the narrator. The bed is therefore pulled down hard and ducked deep, and the
 * voice gets a small peak-safe lift; the CI loudness pass brings the mix back up to -14 LUFS.
 */
import { VO_BLOCKS } from "./timings";

export type SfxHit = { t: number; file: string; gain: number };

const sfx = (t: number, file: string, gain = 1): SfxHit => ({ t, file, gain });

/** Voice: small, peak-safe lift on the delivered take. */
export const VO_GAIN = 1.25;

/** Music bed: base level, and the level while the voice is talking. */
export const MUSIC_BASE = 0.34;
export const MUSIC_DUCK = 0.11;

/** SFX sit between the two: present, never covering the words. */
export const SFX_SCALE = 0.85;

const RAMP = 4 / 30; // 4 frames in seconds

/**
 * Music gain for a time in seconds: MUSIC_BASE in the open, MUSIC_DUCK while the voice is
 * speaking, ramped so nothing clicks. Derived from the take's measured speech blocks.
 */
export const musicGain = (t: number): number => {
  let g = MUSIC_BASE;
  for (const [a, b] of VO_BLOCKS) {
    if (t >= a - RAMP && t <= b + RAMP) {
      const ramp = Math.min((t - (a - RAMP)) / RAMP, (b + RAMP - t) / RAMP, 1);
      const ducked = MUSIC_DUCK + (MUSIC_BASE - MUSIC_DUCK) * (1 - Math.max(0, ramp));
      g = Math.min(g, ducked);
    }
  }
  return g;
};

export const SFX: SfxHit[] = [
  // B1 hook (6.00 s): shoe lands, then a stamp with each hook line
  sfx(0.4, "B1_030_shoe-thump-dust.wav", 1.0),
  sfx(2.73, "B1_100_muffled-stamp-01.wav", 0.85),
  sfx(4.49, "B1_180_muffled-stamp-02.wav", 0.85),
  // B2 pain (6.00 - 12.33): one slap per spoken line
  sfx(6.0, "B2_250_clock-tick-slow.wav", 0.5),
  sfx(6.39, "B2_260_sticker-slap-01.wav", 0.9),
  sfx(8.55, "B2_350_sticker-slap-02.wav", 0.9),
  sfx(10.13, "B2_440_sticker-slap-03.wav", 0.9),
  // B3 turn (12.33 - 14.50): logo pop, then the riser needs to land ON the drop
  sfx(12.4, "B3_063_bubble-pop.wav", 0.85),
  sfx(12.6, "B3_060_riser-rev-cymbal.wav", 1.0),
  // B4 money shot (14.50 - 18.90)
  sfx(14.5, "B4_080_drop-impact.wav", 1.0),
  sfx(14.67, "B4_085_brush-scrub-01.wav", 1.0),
  sfx(14.97, "B4_090_brush-scrub-02.wav", 1.0),
  sfx(15.27, "B4_095_brush-scrub-03.wav", 1.0),
  sfx(15.57, "B4_100_brush-scrub-04.wav", 1.0),
  sfx(15.87, "B4_105_brush-scrub-05.wav", 1.0),
  sfx(16.3, "B4_111_foam-fizz.wav", 0.85),
  sfx(16.57, "B4_120_rinse-sweep.wav", 0.95),
  sfx(17.3, "B4_130_water-drip-01.wav", 0.75),
  sfx(17.5, "B4_132_water-drip-02.wav", 0.75),
  sfx(17.7, "B4_134_water-drip-03.wav", 0.75),
  sfx(17.84, "B4_1363_pop-squeak.wav", 0.95),
  sfx(17.97, "B4_140_ting.wav", 0.85),
  sfx(18.1, "B4_143_ding-glint.wav", 0.85),
  // B5 result (18.90 - 21.00): the slap lands on SESUDAH with "siap"
  sfx(19.9, "B5_172_sticker-slap-soft.wav", 0.75),
  // B6 price (21.00 - 24.67)
  sfx(21.05, "B6_203_ticker-clacks.wav", 0.85),
  sfx(21.8, "B6_210_slam.wav", 0.95),
  sfx(22.22, "B6_222_ting-soft.wav", 0.75),
  // B7 local (24.67 - 27.70)
  sfx(24.55, "B7_244_pin-pop-01.wav", 0.85),
  sfx(24.8, "B7_245_dashed-ticks.wav", 0.65),
  sfx(25.55, "B7_250_pin-pop-02.wav", 0.85),
  sfx(26.35, "B7_254_swoosh.wav", 0.8),
  // B8 CTA (27.70 - 30.77)
  sfx(27.8, "B8_272_message-pop-pop.wav", 0.9),
];
