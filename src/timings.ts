/**
 * Timeline. 923 frames at 30 fps = 30.7667 s, audio master 30.750 s.
 *
 * 120 BPM: beat = 15 frames, bar = 60 frames. Scene boundaries sit on the beat grid AND on
 * the music (the conformed bed's drop is exactly on frame 240 = 8.000 s).
 *
 * Two hard-won rules live in this file:
 *
 * 1. SEQUENCE LENGTH = nominal scene length + the transition that FOLLOWS it.
 *    TransitionSeries overlaps adjacent scenes, so a scene placed after an N-frame
 *    transition starts N frames early. Without this padding the film drifted ahead of the
 *    voice (by frame 810 the picture led by 0.72 s, which reads as a race). Padding the
 *    outgoing transition restores the nominal starts 0 / 75 / 180 / 240 / 480 / 600 /
 *    720 / 810, and the total is still 923.
 *
 * 2. CUES COME FROM THE MEASURED VOICE, NOT FROM THE STORYBOARD.
 *    The onsets in the comments are real onsets of the delivered take (20 ms RMS blocks,
 *    -40 dB threshold, see VO_ACTIVITY). Every on-screen word lands 1-2 frames BEFORE it
 *    is heard.
 */
export const FPS = 30;
export const TOTAL_FRAMES = 923;
export const BEAT = 15; // frames per beat at 120 BPM
export const BAR = 60;

export type SceneDef = {
  id: string;
  /** nominal start on the beat grid */
  start: number;
  /** sequence length handed to TransitionSeries (nominal + the following transition) */
  length: number;
  transitionOutFrames: number;
  /** scene-local frame for each cue */
  cues: Record<string, number>;
};

export const SCENES: SceneDef[] = [
  {
    id: "B1",
    start: 0,
    length: 83, // 75 + 8 (slide into B2)
    transitionOutFrames: 8,
    // VO: "Sepatu kotor." 0.16 | "Males nyuci?" 0.86 | "Wajar." 1.46
    cues: { line1: 4, line2: 24, wajar: 42, shoeLand: 9 },
  },
  {
    id: "B2",
    start: 75,
    length: 105, // hard cut into B3
    transitionOutFrames: 0,
    // VO: "Kerja sampai malam." 2.64 | "Kuliah numpuk." 3.24 | "Sepatumu? Terlantar." 4.32
    cues: { slap1: 4, slap2: 21, slap3: 54, sweep: 93 },
  },
  {
    id: "B3",
    start: 180,
    length: 60,
    transitionOutFrames: 0,
    // VO: "Udah, serahin aja ke Santos!" 5.84 - cut stays on the beat and on the riser
    cues: { logo: 0, silhouette: 30, flash: 60 },
  },
  {
    id: "B4",
    start: 240,
    length: 250, // 240 + 10 (wipe into B5)
    transitionOutFrames: 10,
    // VO: "Kotornya hilang." 12.30 -> local 129 | "Kamu tinggal duduk manis." 14.50 -> local 195
    cues: {
      flash: 0,
      entry: 15,
      stroke1: 15,
      stroke2: 30,
      stroke3: 45,
      stroke4: 60,
      stroke5: 75,
      foam: 93,
      rinse: 120,
      sticker: 126,
      hitstop: 165,
      glint: 169,
      iris: 195,
    },
  },
  {
    id: "B5",
    start: 480,
    length: 128, // 120 + 8 (slide into B6)
    transitionOutFrames: 8,
    // VO: "Bersih lagi!" 16.11 -> local 3 | "Siap dipakai." 16.80 -> local 24
    cues: { headline: 2, before: 6, after: 24 },
  },
  {
    id: "B6",
    start: 600,
    length: 126, // 120 + 6 (fade into B7)
    transitionOutFrames: 6,
    // VO: "Mulai tiga puluh ribu rupiah aja." 19.84 - he is already talking when it opens
    cues: { kicker: 0, countStart: 2, countEnd: 24, underline: 26, udahBalik: 34, sticker: 66 },
  },
  {
    id: "B7",
    start: 720,
    length: 90,
    transitionOutFrames: 0,
    // VO: "Orang Blitar, orang Kediri, sepatunya kami urus." 24.44 -> local 13
    cues: { headline: 2, pin1: 12, route: 14, routeEnd: 42, pin2: 26, sticker: 58 },
  },
  {
    id: "B8",
    start: 810,
    length: 113,
    transitionOutFrames: 0,
    // VO: "Chat atau DM sekarang." 27.72 -> local 22 | "Sepatumu udah nunggu." 29.14 -> local 64
    cues: { logo: 4, buttons: 20, secondPill: 24, sticker: 32, pulse: 44, staticFrom: 48 },
  },
];

/** Scene boundaries in seconds, for docs and QA cross-checks. */
export const ONSETS_SEC = {
  b1: 0,
  b2: 2.5,
  b3: 6,
  b4: 8,
  b5: 16,
  b6: 20,
  b7: 24,
  b8: 27,
  end: 30.7667,
};

export const voFrames = (sec: number) => Math.round(sec * FPS);

/** Measured VO line onsets on the delivered take, in frames. */
export const VO = {
  sepatuKotor: voFrames(0.16),
  malesNyuci: voFrames(0.86),
  wajar: voFrames(1.46),
  kerja: voFrames(2.64),
  kuliah: voFrames(3.24),
  sepatumu: voFrames(4.32),
  terlantar: voFrames(4.58),
  serahin: voFrames(5.84),
  kotornya: voFrames(12.3),
  dudukManis: voFrames(14.5),
  bersihLagi: voFrames(16.11),
  siapDipakai: voFrames(16.8),
  mulai: voFrames(19.84),
  udahBalik: voFrames(21.0),
  blitar: voFrames(24.44),
  kediri: voFrames(25.6),
  chat: voFrames(27.72),
  sepatumuNunggu: voFrames(29.14),
};

/** Measured speech activity of the delivered take, in seconds. Drives the music ducking. */
export const VO_ACTIVITY: Array<[number, number]> = [
  [0.16, 0.6], [0.86, 1.18], [1.46, 2.28], [2.64, 3.52], [3.82, 3.98], [4.32, 5.4],
  [5.84, 7.86], [8.52, 9.4], [10.08, 10.6], [11.14, 11.92], [12.3, 14.12],
  [14.5, 15.66], [16.1, 18.42], [18.7, 19.52], [19.84, 20.6], [20.96, 22.74],
  [22.96, 24.14], [24.44, 26.02], [26.2, 27.48], [27.72, 28.9], [29.14, 30.6],
];
