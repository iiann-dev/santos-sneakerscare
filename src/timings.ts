/**
 * Timeline. 923 frames at 30 fps = 30.7667 s, audio master is 30.750 s.
 *
 * 120 BPM: beat = 15 frames, bar = 60 frames. Every boundary sits on a beat, and the
 * music conform puts the drop exactly on the cut at frame 240 (8.000 s).
 *
 * Sequence lengths include the transition that follows them; TransitionSeries overlaps
 * adjacent scenes, so the total is 955 - 32 = 923 frames.
 */
export const FPS = 30;
export const TOTAL_FRAMES = 923;
export const BEAT = 15; // frames per beat at 120 BPM
export const BAR = 60;

export type SceneDef = {
  id: string;
  start: number;
  /** sequence length for TransitionSeries (nominal length + the transition after it) */
  length: number;
  transitionOutFrames: number;
  /** measured VO onset inside the scene, in frames from the composition start */
  cues: Record<string, number>;
};

export const SCENES: SceneDef[] = [
  {
    id: "B1",
    start: 0,
    length: 75,
    transitionOutFrames: 0,
    cues: { line1: 0, line2: 30, line3: 54, shoeLand: 9 },
  },
  {
    id: "B2",
    start: 75,
    length: 113,
    transitionOutFrames: 8,
    cues: { slap1: 3, slap2: 30, slap3: 57, sweep: 93 },
  },
  {
    id: "B3",
    start: 180,
    length: 60,
    transitionOutFrames: 0,
    cues: { logo: 9, silhouette: 45, flash: 60 },
  },
  {
    id: "B4",
    start: 240,
    length: 240,
    transitionOutFrames: 0,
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
      hitstop: 165,
      glint: 169,
      iris: 195,
      sticker: 123,
    },
  },
  {
    id: "B5",
    start: 480,
    length: 130,
    transitionOutFrames: 10,
    cues: { headline: 3, before: 6, after: 18, sticker: 36 },
  },
  {
    id: "B6",
    start: 600,
    length: 128,
    transitionOutFrames: 8,
    cues: { kicker: 10, countStart: 10, countEnd: 30, underline: 30, sticker: 66 },
  },
  {
    id: "B7",
    start: 720,
    length: 96,
    transitionOutFrames: 6,
    cues: { headline: 8, pin1: 12, pin2: 30, route: 14, routeEnd: 42 },
  },
  {
    id: "B8",
    start: 810,
    length: 113,
    transitionOutFrames: 0,
    cues: { logo: 6, buttons: 15, pulse: 10, staticFrom: 30 },
  },
];

/** Scene boundaries in seconds, for the docs and for QA cross-checks. */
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

/** Measured VO line onsets (silencedetect on the delivered take), in frames. */
export const VO = {
  sepatuKotor: 0,
  malesNyuci: voFrames(0.86),
  wajar: voFrames(1.75),
  kerja: voFrames(2.64),
  kuliah: voFrames(3.8),
  sepatumu: voFrames(4.22),
  terlantar: voFrames(5.0),
  serahin: voFrames(5.83),
  kotornya: voFrames(12.31),
  dudukManis: voFrames(14.5),
  bersihLagi: voFrames(16.11),
  siapDipakai: voFrames(18.0),
  mulai: voFrames(20.3),
  udahBalik: voFrames(21.4),
  blitar: voFrames(24.45),
  kediri: voFrames(25.6),
  chat: voFrames(27.72),
  sepatumuNunggu: voFrames(29.15),
};
