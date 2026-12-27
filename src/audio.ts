/**
 * Sound: the VO take is the master, the conformed music bed ducks under it, and every SFX
 * lands on its authored time. File names carry their time (B4_085 = 8.50 s), so placement is
 * auditable against the sound design table in the brief.
 */
export type SfxHit = { t: number; file: string; gain: number };

const sfx = (t: number, file: string, gain = 1): SfxHit => ({ t, file, gain });

export const SFX: SfxHit[] = [
  sfx(0.3, "B1_030_shoe-thump-dust.wav", 0.9),
  sfx(1.0, "B1_100_muffled-stamp-01.wav", 0.8),
  sfx(1.8, "B1_180_muffled-stamp-02.wav", 0.8),
  sfx(2.5, "B2_250_clock-tick-slow.wav", 0.5),
  sfx(2.6, "B2_260_sticker-slap-01.wav", 0.85),
  sfx(3.5, "B2_350_sticker-slap-02.wav", 0.85),
  sfx(4.4, "B2_440_sticker-slap-03.wav", 0.85),
  sfx(6.0, "B3_060_riser-rev-cymbal.wav", 0.9),
  sfx(6.3, "B3_063_bubble-pop.wav", 0.8),
  sfx(8.0, "B4_080_drop-impact.wav", 1.0),
  sfx(8.5, "B4_085_brush-scrub-01.wav", 0.95),
  sfx(9.0, "B4_090_brush-scrub-02.wav", 0.95),
  sfx(9.5, "B4_095_brush-scrub-03.wav", 0.95),
  sfx(10.0, "B4_100_brush-scrub-04.wav", 0.95),
  sfx(10.5, "B4_105_brush-scrub-05.wav", 0.95),
  sfx(11.1, "B4_111_foam-fizz.wav", 0.8),
  sfx(12.0, "B4_120_rinse-sweep.wav", 0.9),
  sfx(13.0, "B4_130_water-drip-01.wav", 0.7),
  sfx(13.2, "B4_132_water-drip-02.wav", 0.7),
  sfx(13.4, "B4_134_water-drip-03.wav", 0.7),
  sfx(13.63, "B4_1363_pop-squeak.wav", 0.9),
  sfx(14.0, "B4_140_ting.wav", 0.8),
  sfx(14.3, "B4_143_ding-glint.wav", 0.8),
  sfx(17.2, "B5_172_sticker-slap-soft.wav", 0.7),
  sfx(20.3, "B6_203_ticker-clacks.wav", 0.8),
  sfx(21.0, "B6_210_slam.wav", 0.9),
  sfx(22.2, "B6_222_ting-soft.wav", 0.7),
  sfx(24.4, "B7_244_pin-pop-01.wav", 0.8),
  sfx(24.5, "B7_245_dashed-ticks.wav", 0.6),
  sfx(25.0, "B7_250_pin-pop-02.wav", 0.8),
  sfx(25.4, "B7_254_swoosh.wav", 0.75),
  sfx(27.2, "B8_272_message-pop-pop.wav", 0.85),
];

/**
 * Measured speech activity of the delivered VO take (20 ms RMS, threshold -40 dB).
 * Used to duck the music bed. Note: there is real vocal energy at 8.5-12 s that the
 * 50-word script does not account for - the take carries breath and effort sounds there,
 * so the bed ducks there too instead of staying open through the whole money shot.
 */
export const VO_ACTIVITY: Array<[number, number]> = [
  [0.16, 0.6], [0.86, 1.18], [1.46, 2.28], [2.64, 3.52], [3.82, 3.98], [4.32, 5.4],
  [5.84, 7.86], [8.52, 9.4], [10.08, 10.6], [11.14, 11.92], [12.3, 14.12],
  [14.5, 15.66], [16.1, 18.42], [18.7, 19.52], [19.84, 20.6], [20.96, 22.74],
  [22.96, 24.14], [24.44, 26.02], [26.2, 27.48], [27.72, 28.9], [29.14, 30.6],
];

const RAMP = 3 / 30; // 3 frames in seconds

/** Music gain for a given time: 1 open, 0.4 while the VO is speaking (about -8 dB). */
export const musicGain = (t: number): number => {
  let g = 1;
  for (const [a, b] of VO_ACTIVITY) {
    if (t >= a - RAMP && t <= b + RAMP) {
      // triangular ramp so nothing clicks
      const inRamp = Math.min((t - (a - RAMP)) / RAMP, ((b + RAMP) - t) / RAMP, 1);
      const ducked = 0.4 + 0.6 * (1 - Math.max(0, Math.min(1, inRamp)));
      g = Math.min(g, ducked);
    }
  }
  return g;
};
