/**
 * Timeline, derived from the ACTUAL voice.
 *
 * src/vo-words.json holds the word-level timestamps of the delivered take (Whisper
 * large-v3 via the Whisper API). Every cue below is the frame of a spoken word minus one
 * frame, so the picture cannot drift from the read. It did drift when cues came from the
 * storyboard: that take is read at about 1.2 words/s, roughly half the pace the storyboard
 * assumed, so storyboard cues put the picture ahead of the voice by up to 6.3 s.
 *
 * Sequence length = nominal scene length + the transition that FOLLOWS the scene.
 * TransitionSeries overlaps adjacent scenes, so a scene after an N-frame transition starts
 * N frames early; padding the outgoing transition keeps the nominal starts exact.
 */
import words from "./vo-words.json";

export const FPS = 30;
export const TOTAL_FRAMES = 923; // 30.7667 s at 30 fps
export const BEAT = 15; // 120 BPM
export const BAR = 60;

type Word = { text: string; start: number; end: number };
const WORDS = words.words as Word[];
export const VO_DURATION = words.duration;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Frame of a spoken word, `lead` frames before it is heard. Throws when it is absent. */
export const wordFrame = (token: string, occurrence = 1, lead = 1): number => {
  const want = norm(token);
  let seen = 0;
  for (const w of WORDS) {
    if (norm(w.text) === want) {
      seen += 1;
      if (seen === occurrence) return Math.max(0, Math.round(w.start * FPS) - lead);
    }
  }
  throw new Error(`vo-words: "${token}" not found (occurrence ${occurrence})`);
};

/** Frame at which a spoken word ends. */
export const wordEnd = (token: string, occurrence = 1): number => {
  const want = norm(token);
  let seen = 0;
  for (const w of WORDS) {
    if (norm(w.text) === want) {
      seen += 1;
      if (seen === occurrence) return Math.round(w.end * FPS);
    }
  }
  throw new Error(`vo-words: "${token}" end not found`);
};

/** Speech blocks (words merged across short gaps), in seconds. Drives the music ducking. */
export const speechBlocks = (maxGapSec = 0.35): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  for (const w of WORDS) {
    const last = out[out.length - 1];
    if (last && w.start - last[1] <= maxGapSec) last[1] = w.end;
    else out.push([w.start, w.end]);
  }
  return out.map(([a, b]) => [+a.toFixed(3), +b.toFixed(3)]);
};

export const VO_BLOCKS = speechBlocks();

export type SceneDef = {
  id: string;
  /** nominal start */
  start: number;
  /** nominal length, before the outgoing transition padding */
  nominal: number;
  /** value handed to TransitionSeries: nominal + transitionOutFrames */
  length: number;
  transitionOutFrames: number;
  cues: Record<string, number>;
};

/** Local cue frame: global word frame minus the scene start, clamped at 0. */
const at = (globalFrame: number, sceneStart: number) => Math.max(0, globalFrame - sceneStart);

const B1 = 0; // 0.00 s
const B2 = 180; // 6.00 s, on "Kerja"
const B3 = 370; // 12.33 s, on "Udah"
const B4 = 435; // 14.50 s, the drop and "Kotornya"
const B5 = 567; // 18.90 s, white world, just before "Bersih"
const B6 = 630; // 21.00 s, on "Mulai"
const B7 = 740; // 24.67 s, on "Orang"
const B8 = 831; // 27.70 s, on "Chat"

export const SCENES: SceneDef[] = [
  {
    id: "B1",
    start: B1,
    nominal: 180,
    length: 180,
    transitionOutFrames: 0,
    cues: {
      shoeLand: 12,
      line1: at(wordFrame("Sepatu"), B1), // 0.10
      line2: at(wordFrame("males"), B1), // 2.74
      wajar: at(wordFrame("Wajar"), B1), // 4.50
    },
  },
  {
    id: "B2",
    start: B2,
    nominal: 190,
    length: 196, // + 6, slide into B3
    transitionOutFrames: 6,
    cues: {
      slap1: at(wordFrame("Kerja"), B2), // 6.40
      slap2: at(wordFrame("kuliah"), B2), // 8.56
      slap3: at(wordFrame("Sepatumu"), B2), // 10.14
      sweep: 112, // 9.73, the excuse pile clears before "Sepatumu?" arrives at 10.14
    },
  },
  {
    id: "B3",
    start: B3,
    nominal: 65,
    length: 65,
    transitionOutFrames: 0,
    cues: {
      logo: at(wordFrame("Udah"), B3), // 12.34
      silhouette: at(wordFrame("aja"), B3), // 13.28
      flash: 62,
    },
  },
  {
    id: "B4",
    start: B4,
    nominal: 132,
    length: 132,
    transitionOutFrames: 0,
    cues: {
      flash: 0,
      entry: 2,
      sticker: at(wordFrame("Kotornya"), B4), // 14.56
      // six scrub strokes under "Kotornya ilang," (14.56 - 16.10)
      stroke1: 5,
      stroke2: 13,
      stroke3: 21,
      stroke4: 29,
      stroke5: 37,
      stroke6: 45,
      foam: 64, // 16.63, after the sixth stroke finishes (local 63)
      rinse: 70, // 16.83
      hitstop: 96, // 17.70, on "manis."
      glint: 100, // 17.83
      iris: 98, // 17.77 -> the white front completes at local 118, well before the scene ends
    },
  },
  {
    id: "B5",
    start: B5,
    nominal: 63,
    length: 63,
    transitionOutFrames: 0,
    cues: {
      headline: at(wordFrame("Bersih"), B5), // 18.82
      before: at(wordFrame("Bersih"), B5) + 2, // 18.99
      after: at(wordFrame("siap"), B5), // 19.90
    },
  },
  {
    id: "B6",
    start: B6,
    nominal: 110,
    length: 110,
    // hard cut: a fade cannot be used between two full-text scenes, it double-exposes the
    // price block over the local block
    transitionOutFrames: 0,
    cues: {
      kicker: at(wordFrame("Mulai"), B6), // 21.02
      countStart: at(wordFrame("Mulai"), B6) + 1,
      // "aja" occurs twice ("serahin aja ke Santos" at 13.28, "rupiah aja" at 22.20):
      // take the second occurrence, or the count range collapses to a negative number.
      countEnd: at(wordFrame("aja", 2), B6) - 2, // 22.18
      underline: at(wordFrame("aja", 2), B6), // 22.20
      sticker: at(wordFrame("aja", 2), B6) + 2,
      udahBalik: at(wordFrame("udah", 2), B6), // 23.02, the second "udah"
    },
  },
  {
    id: "B7",
    start: B7,
    nominal: 91,
    length: 91,
    transitionOutFrames: 0,
    cues: {
      headline: at(wordFrame("Orang"), B7), // 24.52
      pin1: at(wordFrame("Orang"), B7),
      route: at(wordFrame("Orang"), B7) + 4,
      routeEnd: at(wordFrame("Orang"), B7) + 44,
      pin2: at(wordFrame("kediri"), B7), // 25.52
      sticker: at(wordFrame("sepatunya"), B7), // 26.32
    },
  },
  {
    id: "B8",
    start: B8,
    nominal: 92,
    length: 92,
    transitionOutFrames: 0,
    cues: {
      logo: at(wordFrame("Chat"), B8), // 27.70
      buttons: at(wordFrame("Chat"), B8) + 2, // 27.78
      secondPill: at(wordFrame("atau"), B8), // 27.92
      sticker: at(wordFrame("Sepatumu", 2), B8), // 29.24
      pulse: at(wordFrame("Sepatumu", 2), B8) + 8,
      staticFrom: at(wordFrame("Sepatumu", 2), B8) + 24,
    },
  },
];

/** Nominal scene boundaries in seconds, for docs and QA cross-checks. */
export const ONSETS_SEC = {
  b1: 0,
  b2: 6.0,
  b3: 12.333,
  b4: 14.5,
  b5: 18.9,
  b6: 21.0,
  b7: 24.667,
  b8: 27.7,
  end: 30.7667,
};

/**
 * Fail loudly instead of rendering a broken cue. A misspelled or wrongly-indexed word is
 * clamped at 0 by `at()`, which silently collapses a range: that is how B6's price counter
 * shipped an invalid [1, -2] interpolate range and killed the render.
 */
for (const scene of SCENES) {
  if (scene.length !== scene.nominal + scene.transitionOutFrames) {
    throw new Error(
      `${scene.id}: length ${scene.length} != nominal ${scene.nominal} + transition ${scene.transitionOutFrames}`,
    );
  }
  for (const [key, value] of Object.entries(scene.cues)) {
    if (!Number.isFinite(value) || value < 0 || value >= scene.nominal + scene.transitionOutFrames) {
      throw new Error(`${scene.id}.${key} = ${value} is outside its scene`);
    }
  }
}

const orderedCues: Array<[string, string, string]> = [
  ["B1", "line1", "line2"],
  ["B1", "line2", "wajar"],
  ["B2", "slap1", "slap2"],
  ["B2", "slap2", "slap3"],
  ["B4", "stroke1", "stroke2"],
  ["B4", "stroke6", "foam"],
  ["B4", "foam", "rinse"],
  ["B5", "before", "after"],
  ["B6", "countStart", "countEnd"],
];
for (const [id, a, b] of orderedCues) {
  const scene = SCENES.find((s) => s.id === id)!;
  if (!(scene.cues[a] < scene.cues[b])) {
    throw new Error(`${id}: ${a} (${scene.cues[a]}) must come before ${b} (${scene.cues[b]})`);
  }
}
