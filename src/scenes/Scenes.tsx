import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Dust, Flash, Logo, World } from "../components/World";
import { Caption, Headline, PriceCounter, Sticker, Underline } from "../components/Type";
import {
  BrushReveal,
  GlintStar,
  GrimeFlecks,
  IrisReveal,
  ShoeHalo,
  ShoePhoto,
  ShoeShadow,
  SpecularSweep,
  Wash,
  useEntrySpring,
} from "../components/Shoe";
import { EASE, FONT_STACK, INK, PAPER, SPRING, TYPE, V2, V3, V4, V5 } from "../theme";
import { SCENES } from "../timings";
import { captionVisible, useCaptionMode } from "../captions";

const cue = (id: string, key: string) => SCENES.find((s) => s.id === id)!.cues[key];

/** Everything that talks must stay above the TikTok bottom UI: caption line sits at 1420. */
const CAP_Y = 1420;

/**
 * A VO caption. `carried` means the same line is already on screen as a sticker or a
 * headline, in which case the caption is dropped unless the mode is "full".
 */
const Cap: React.FC<{ tone: "dark" | "light"; carried?: boolean; children: React.ReactNode }> = ({
  tone,
  carried = true,
  children,
}) => {
  const mode = useCaptionMode();
  if (!captionVisible(mode, carried)) return null;
  return (
    <Caption x={110} y={CAP_Y} colour={tone === "dark" ? V4 : V2} size={46} width={860}>
      {children}
    </Caption>
  );
};

/** An operational fact, kept as a real note on the sheet instead of an asterisked footnote. */
const Note: React.FC<{ x: number; y: number; rotate?: number; children: React.ReactNode }> = ({
  x,
  y,
  rotate = -2,
  children,
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      transform: `rotate(${rotate}deg)`,
      backgroundColor: V5,
      border: `6px solid ${INK}`,
      borderRadius: 4,
      padding: "10px 18px 12px",
      fontFamily: FONT_STACK.text,
      fontWeight: 700,
      fontSize: 42,
      color: INK,
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </div>
);

/* ------------------------------------------------------------------ B1 hook */

const HOOKS: Record<string, { lines: string[]; vo: string }> = {
  A: { lines: ["SEPATU KOTOR.", "MALES NYUCI?"], vo: "Sepatu kotor. Males nyuci? Wajar." },
  B: { lines: ["WEEKEND AKU CUCI.", "- KAMU, 3 MINGGU LALU."], vo: "Weekend aku cuci. Kamu, tiga minggu lalu." },
  C: { lines: ["MALES NYUCI SEPATU?", "Rp30.000. BERES."], vo: "Males nyuci sepatu? Tiga puluh ribu. Beres." },
};

/**
 * The landing, designed.
 *
 * A contact flash, two shockwave rings and a spreading cloud of dust: grains spray out and arc
 * over, fibres keep falling after the grains have gone. An earlier version threw torn paper
 * scraps, which read as flung cards no matter how they were drawn - dust is what heavy shoes
 * actually knock off a dry sheet.
 */
/**
 * A torn paper edge, as an SVG path.
 *
 * Paper does not tear in straight segments, and it does not tear evenly either: the depth of the
 * tear changes point by point, with the occasional deeper rip and the odd bite where the sheet
 * gave way. This walks each edge, gives every point its own depth, and lets ~1 in 5 points tear
 * further - that irregularity is the whole read. No ink outline is drawn on top: the edge itself
 * has to carry it.
 */
const hash01 = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
};

const tornPath = (w: number, h: number, seed: string, step = 9, amp = 5): string => {
  const rnd = (salt: string, k: number) => hash01(`${seed}-${salt}-${k}`);
  const walk = (len: number, salt: string): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    const n = Math.ceil(len / step);
    const phase = rnd(`ph-${salt}`, 0) * Math.PI * 2;
    for (let k = 0; k <= n; k++) {
      // the sampling itself is jittered: evenly spaced points produce evenly spaced teeth, which
      // reads as a saw blade however much noise is added on top of it
      const i = Math.min(len, k * step + (rnd(`sp-${salt}`, k) - 0.5) * step * 0.9);
      const t = i / len;
      // three ingredients, because one of them alone never reads as paper:
      // a slow wave (a torn edge is never straight), fine fibre jitter (the rag), and the
      // occasional sharp V where the sheet actually gave way
      const wave = Math.sin(t * Math.PI * 2.4 + phase) * amp * 1.7;
      const fine = (rnd(`jit-${salt}`, k) - 0.5) * 2 * amp;
      const notch =
        rnd(`notch-${salt}`, k) > 0.93
          ? (rnd(`notchdir-${salt}`, k) > 0.5 ? 1 : -1) * (10 + rnd(`notchd-${salt}`, k) * 26)
          : 0;
      out.push([i, wave + fine + notch]);
    }
    return out;
  };
  const top = walk(w, "t").map(([i, off]) => [i, off] as [number, number]);
  const right = walk(h, "r").map(([i, off]) => [w + off, i] as [number, number]);
  const bottom = walk(w, "b").map(([i, off]) => [w - i, h + off] as [number, number]);
  const left = walk(h, "l").map(([i, off]) => [off, h - i] as [number, number]);
  const pts = [...top, ...right.slice(1), ...bottom.slice(1), ...left.slice(1)];
  return `path("M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z")`;
};

/** The dust grains: position, reach, size, arc height and delay, all deterministic. */
const GRAINS = new Array(34).fill(0).map((_, i) => ({
  a: (i / 34) * Math.PI * 2 + (i % 5) * 0.13,
  dist: 130 + ((i * 47) % 320),
  r: 6 + ((i * 17) % 20),
  rise: 40 + ((i * 29) % 150),
  delay: (i % 6) * 1.3,
}));

const Impact: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {[0, 3].map((d) => {
        const p = interpolate(frame, [at + d, at + d + 16], [0, 1], {
          easing: EASE.move,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const r = 90 + p * 520;
        return (
          <div
            key={`ring-${d}`}
            style={{
              position: "absolute",
              left: 540 - r,
              top: 1258 - r * 0.34,
              width: r * 2,
              height: r * 0.68,
              borderRadius: "50%",
              border: `${Math.max(4, 16 - p * 12)}px solid ${V5}`,
              opacity: (1 - p) * 0.55,
            }}
          />
        );
      })}
      {new Array(10).fill(0).map((_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.4;
        const p = interpolate(frame, [at, at + 18], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const dist = 120 + (i % 3) * 120;
        return (
          <div
            key={`toner-${i}`}
            style={{
              position: "absolute",
              left: 540 + Math.cos(a) * dist * p - 5,
              top: 1258 + Math.sin(a) * dist * p * 0.35 - 5,
              width: 7 + (i % 3) * 4,
              height: 7 + (i % 3) * 4,
              backgroundColor: V5,
              opacity: (1 - p) * 0.8,
            }}
          />
        );
      })}
      {/* the dust: it is what a heavy pair of shoes knocks off a dry sheet. Grains spray out
          and arc over, a cloud blooms and thins, and a few fibres keep falling after the grains
          have gone - no paper scraps, which read as flung cards no matter how they are drawn. */}
      {[0, 4].map((d) => {
        const p = interpolate(frame, [at + d, at + d + 28], [0, 1], {
          easing: EASE.move,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const r = 110 + p * (d === 0 ? 560 : 400);
        return (
          <div
            key={`cloud-${d}`}
            style={{
              position: "absolute",
              left: 540 - r,
              top: 1258 - r * 0.34,
              width: r * 2,
              height: r * 0.7,
              borderRadius: "50%",
              background:
                "radial-gradient(closest-side, rgba(214,214,214,0.5), rgba(214,214,214,0))",
              opacity: (1 - p) * 0.95,
            }}
          />
        );
      })}
      {/* the contact flash: three frames of ground answering the weight */}
      <div
        style={{
          position: "absolute",
          left: 540 - 300,
          top: 1258 - 60,
          width: 600,
          height: 120,
          borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(237,237,237,0.55), rgba(237,237,237,0))",
          opacity: interpolate(frame, [at, at + 7], [0.9, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
      {GRAINS.map((g, i) => {
        const p = interpolate(frame, [at + g.delay, at + g.delay + 34], [0, 1], {
          easing: EASE.move,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const x = 540 + Math.cos(g.a) * g.dist * p;
        // they arc up, then settle back toward the sheet
        const y = 1258 - g.rise * Math.sin(Math.min(p * 1.1, 1) * Math.PI) + 18 * p;
        return (
          <div
            key={`grain-${i}`}
            style={{
              position: "absolute",
              left: x - g.r / 2,
              top: y - g.r / 2,
              width: g.r,
              height: g.r * (0.7 + (i % 3) * 0.2),
              borderRadius: g.r * 0.3,
              backgroundColor: i % 4 === 0 ? V5 : V4,
              opacity: (1 - p) * (0.5 + (i % 3) * 0.16),
              transform: `rotate(${g.a * 40 * p}deg) scale(${0.7 + p * 0.7})`,
            }}
          />
        );
      })}
      {new Array(9).fill(0).map((_, i) => {
        const p = interpolate(frame, [at + 7 + i, at + 7 + i + 44], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const x = 540 + (i - 4) * 96 * (0.35 + p * 0.65);
        return (
          <div
            key={`lint-${i}`}
            style={{
              position: "absolute",
              left: x,
              top: 1258 - 30 + p * (40 + (i % 3) * 34),
              width: 14 + (i % 4) * 8,
              height: 2.6,
              backgroundColor: V4,
              opacity: (1 - p) * 0.45,
              transform: `rotate(${(i % 2 ? 1 : -1) * (18 + p * 96)}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const B1Hook: React.FC<{ hook?: "A" | "B" | "C" }> = ({ hook = "A" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const land = cue("B1", "shoeLand");
  const line1 = cue("B1", "line1");
  const line2 = cue("B1", "line2");
  const wajarAt = cue("B1", "wajar");
  const drop = spring({ frame, fps, config: SPRING.shoe });
  const y = interpolate(drop, [0, 1], [-900, 0]);
  const shake =
    frame >= land && frame < land + 6 ? (frame % 2 === 0 ? -12 : 12) * (1 - (frame - land) / 6) : 0;
  const copy = HOOKS[hook] ?? HOOKS.A;
  // the stage clears so "Wajar." can arrive alone
  const clear = interpolate(frame, [wajarAt - 12, wajarAt + 3], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pw = interpolate(frame, [wajarAt, wajarAt + 16], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ghost = 1 - Math.min(1, pw * 1.7); // the second ink pass catches up into registration
  const SHOE = { x: 70, y: 660, width: 880 };

  return (
    <World tone="dark">
      {/* Type hierarchy: line one is 150 px and completely clear of the shoe; line two is 96 px
          and the shoe crosses only its lowest third. The sticker backing (halo) holds the letters
          apart from the photo, so "text behind the object" stays readable instead of muddy. */}
      <div
        style={{
          opacity: 1 - clear,
          transform: `translateY(${-40 * clear}px)`,
        }}
      >
        <Headline lines={[copy.lines[0]]} at={[line1]} size={150} x={100} y={200} width={880} />
        <Headline lines={[copy.lines[1]]} at={[line2]} size={150} x={100} y={478} width={880} />
      </div>
      <div
        style={{
          transform: `translateY(${y + clear * 260}px) translateX(${shake}px)`,
          opacity: 1 - clear,
        }}
      >
        <ShoeHalo state="dirty" place={SHOE} />
        <ShoeShadow state="dirty" tone="dark" place={SHOE} />
        <ShoePhoto state="dirty" tone="dark" place={SHOE} />
      </div>
      <Impact at={land} />
      <Dust local={frame} at={land} x={540} y={1258} colour={V5} />
      {/* "Wajar." alone: it zooms out from oversize with a slight tilt, the way a hand-stamped
          word settles onto paper, with a second ink pass catching up into registration */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 770,
          width: 1080,
          textAlign: "center",
          opacity: pw > 0 ? 1 : 0,
          transform: `scale(${interpolate(pw, [0, 0.72, 1], [0.58, 1.05, 1])}) rotate(${interpolate(
            pw,
            [0, 1],
            [-9, -2.5],
          )}deg)`,
          transformOrigin: "center center",
          fontFamily: FONT_STACK.hand,
          fontSize: 208,
          color: V5,
        }}
      >
        <span
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            opacity: ghost * 0.5,
            transform: `translate(${-10 * ghost}px, ${8 * ghost}px)`,
          }}
        >
          Wajar.
        </span>
        <span style={{ position: "relative" }}>Wajar.</span>
      </div>
      <Cap tone="dark">{copy.vo}</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B2 pain */

const PAIN = ["KERJA SAMPAI MALAM.", "KULIAH NUMPUK."];

/** The two excuses arrive written on torn slips, not as clean stickers: they are excuses, and
 *  excuses are scrawled on whatever paper is at hand. Cards are large on purpose - this beat has
 *  nothing else on screen except paper, so the paper has to hold the frame. */
const EXCUSES = [
  // both texts sit dead centre in their own sheet. The pile overlaps only in the band below the
  // first sheet's text, and together the two slips fill the usable area (y 290-1440).
  //
  // The stack reads through three things, not one: the upper sheet is a touch brighter (the
  // sheet underneath catches less light), and it drops a wide multi-shard shadow that falls
  // across the lower sheet, with a tight dark line where the two meet.
  {
    x: 52,
    y: 290,
    w: 976,
    h: 620,
    rot: -3.4,
    at: "slap1",
    tear: tornPath(976, 620, "ex1"),
    paper: "#E2E2E2",
    shadow: [
      [7, 9, 0.42],
      [14, 18, 0.18],
    ] as Array<[number, number, number]>,
  },
  {
    x: 64,
    y: 760,
    w: 952,
    h: 680,
    rot: 2.6,
    at: "slap2",
    tear: tornPath(952, 680, "ex2"),
    paper: "#EDEDED",
    // the contact shadow goes UP-LEFT, not down-right: the upper sheet is the one lying on the
    // sheet below it, so its shadow lands along its own top edge, on the paper underneath. A
    // down-right shadow would fall on the sheet's own body and be invisible.
    shadow: [
      [-2, -4, 0.5],
      [-5, -9, 0.28],
      [-10, -16, 0.14],
    ] as Array<[number, number, number]>,
  },
];

const TornCard: React.FC<{
  at: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  tear: string;
  paper?: string;
  shadow?: Array<[number, number, number]>;
  children: React.ReactNode;
}> = ({ at, x, y, w, h, rot, tear, paper = V5, shadow = [[8, 10, 0.45]], children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - at, fps, config: SPRING.sticker });
  const s = interpolate(p, [0, 1], [1.16, 1]);
  const r = interpolate(p, [0, 1], [rot * 2.6, rot]);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        transform: `rotate(${r}deg) scale(${s})`,
        transformOrigin: "center center",
        opacity: frame >= at ? 1 : 0,
      }}
    >
      {/* the drop shadow: several offset copies of the same torn silhouette at falling opacity
          fake a soft shadow without a per-frame blur on a large layer */}
      {shadow.map(([ox, oy, op], i) => (
        <div
          key={`sh-${i}`}
          style={{
            position: "absolute",
            left: ox,
            top: oy,
            width: w,
            height: h,
            backgroundColor: "#050505",
            opacity: op,
            clipPath: tear,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: w,
          height: h,
          backgroundColor: paper,
          clipPath: tear,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "0 62px",
          boxSizing: "border-box",
          textAlign: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 80,
          lineHeight: 1.06,
          color: INK,
        }}
      >
        {children}
      </div>
      {/* a fold across the sheet: plain paper is too smooth to read as a handled sheet */}
      <div
        style={{
          position: "absolute",
          left: -40,
          top: h * 0.42,
          width: w + 80,
          height: 5,
          background: "linear-gradient(90deg, rgba(14,14,14,0) 0%, rgba(14,14,14,0.09) 40%, rgba(14,14,14,0) 100%)",
          transform: `rotate(${rot < 0 ? -4 : 5}deg)`,
          clipPath: tear,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: w,
          height: h,
          backgroundImage: "radial-gradient(circle, rgba(14,14,14,0.45) 2px, transparent 2.3px)",
          backgroundSize: "15px 15px",
          opacity: 0.32,
          clipPath: tear,
        }}
      />
    </div>
  );
};

/**
 * Gravity, restitution and rotation of a thrown shoe, as a pure function of the frame.
 *
 * The voice leaves about 1.2 s between the word "Terlantar" and the cut, so this is a fast fall
 * and two short bounces rather than a long theatrical drop. Integrated forward from the release
 * frame instead of keyframed, so the impact and the rebounds are real kinematics.
 */
const GRAVITY = 4200; // px/s^2 - tuned so the shoe is down and still before the cut
const fallState = (frame: number, release: number, fps: number, h0: number, restitution = 0.3) => {
  const dt = 1 / fps;
  const target = Math.max(0, frame - release) * dt;
  let t = 0;
  let h = h0;
  let v = 0;
  let bounces = 0;
  let firstImpact = -1;
  let lastImpact = -99;
  while (t < target - 1e-9) {
    t += dt;
    v += GRAVITY * dt;
    h -= v * dt;
    if (h <= 0) {
      h = 0;
      if (firstImpact < 0) firstImpact = release + Math.round(t * fps);
      lastImpact = release + Math.round(t * fps);
      v = -v * restitution;
      bounces += 1;
      if (Math.abs(v) < 130) {
        v = 0;
        break;
      }
    }
  }
  const sinceImpact = frame - lastImpact;
  return {
    h: Math.max(0, h),
    bounces,
    firstImpact,
    // a two-frame squash right after a contact, then straight again
    squash: sinceImpact >= 0 && sinceImpact < 2 ? 0.075 - sinceImpact * 0.036 : 0,
  };
};

const SHOE_FINAL_W = 900;
const SHOE_ASPECT = 1035 / 1305;
const WORD_BOX = { x: 96, y: 768, w: 888, h: 196 };
const FLOOR_BOTTOM = 1356;

/**
 * The shoe the words were about.
 *
 * It starts as a magnified detail of the photo *inside the words* - clipped to the word's own box
 * - then pulls back to its full size and falls, bounces twice and settles upside down. The clip
 * is a clip-path inset, not an SVG mask: mask references are ignored in this renderer.
 */
const AbandonedShoe: React.FC<{ morphAt: number }> = ({ morphAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const release = morphAt + 10;
  const p = interpolate(frame, [morphAt, morphAt + 12], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const st = fallState(frame, release, fps, 240);
  const scale = 2.6 + (1 - 2.6) * p;
  const w = SHOE_FINAL_W * scale;
  const h = w * SHOE_ASPECT;
  const settledCentre = FLOOR_BOTTOM - (SHOE_FINAL_W * SHOE_ASPECT) / 2;
  const centreY = WORD_BOX.y + WORD_BOX.h / 2 + (settledCentre - (WORD_BOX.y + WORD_BOX.h / 2)) * p - st.h;
  const left = 540 - w / 2;
  const top = centreY - h / 2;
  const flip = interpolate(
    Math.max(0, frame - release) / 18,
    [0, 0.55, 0.82, 1],
    [0, 120, 196, 180],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  // the clip holds the word's own slot long enough to read as "inside the words", then opens
  const insetTop = interpolate(p, [0, 0.8], [WORD_BOX.y, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const insetBottom = interpolate(p, [0, 0.8], [1920 - (WORD_BOX.y + WORD_BOX.h), 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const insetLeft = interpolate(p, [0, 0.8], [WORD_BOX.x, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const insetRight = interpolate(p, [0, 0.8], [1080 - (WORD_BOX.x + WORD_BOX.w), 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: w,
          height: h,
          opacity: p > 0 ? 1 : 0,
          clipPath: `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px)`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: `rotate(${flip}deg)`,
            transformOrigin: "center center",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              transform: `scaleY(${1 - st.squash})`,
              transformOrigin: "center bottom",
            }}
          >
            <ShoePhoto state="dirty" tone="dark" place={{ x: 0, y: 0, width: w }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const B2Pain: React.FC = () => {
  const frame = useCurrentFrame();
  const slap3 = cue("B2", "slap3"); // the word "Sepatumu?" at 10.14
  const morphAt = slap3 + 30; // the word "Terlantar." at 11.14
  const out = interpolate(frame, [cue("B2", "sweep"), cue("B2", "sweep") + 10], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pw = interpolate(frame, [slap3, slap3 + 14], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // the words leave as the photo takes over: the shoe is what "terlantar" means
  const wordsOut = interpolate(frame, [morphAt, morphAt + 6], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const st = fallState(frame, morphAt + 10, 30, 240);
  return (
    <World tone="dark">
      {/* the two excuses, written on torn slips, piling up on top of each other */}
      <div style={{ transform: `translateX(${out * 1500}px)` }}>
        {EXCUSES.map((c, i) => (
          <TornCard
            key={c.at}
            at={cue("B2", c.at)}
            x={c.x}
            y={c.y}
            w={c.w}
            h={c.h}
            rot={c.rot}
            tear={c.tear}
            paper={c.paper}
            shadow={c.shadow}
          >
            {PAIN[i]}
          </TornCard>
        ))}
      </div>
      {/* "SEPATUMU?" alone on a clean sheet, zooming IN as it lands */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: WORD_BOX.y,
          width: 1080,
          textAlign: "center",
          opacity: pw > 0 ? wordsOut : 0,
          transform: `scale(${interpolate(pw, [0, 0.72, 1], [0.58, 1.05, 1])}) rotate(${interpolate(
            pw,
            [0, 1],
            [-9, -2.5],
          )}deg)`,
          transformOrigin: "center center",
          fontFamily: FONT_STACK.display,
          fontSize: 150,
          letterSpacing: -2,
          color: V5,
        }}
      >
        SEPATUMU?
      </div>
      <AbandonedShoe morphAt={morphAt} />
      {st.firstImpact > 0 ? <Impact at={st.firstImpact} /> : null}
      <Cap tone="dark">Kerja sampai malam. Kuliah numpuk. Sepatumu? Terlantar.</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B3 turn */

export const B3Turn: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoAt = cue("B3", "logo");
  // the logo crashes in from oversize (3.5x) and settles: arrival decelerates, never grows
  const pop = spring({
    frame: frame - logoAt,
    fps,
    config: { damping: 14, stiffness: 90, mass: 1.2 },
  });
  return (
    <World tone="dark">
      <div
        style={{
          position: "absolute",
          left: 540 - 260,
          top: 560,
          width: 520,
          transform: `scale(${interpolate(pop, [0, 1], [3.5, 1])}) rotate(${interpolate(pop, [0, 1], [-8, 0])}deg)`,
          transformOrigin: "center center",
        }}
      >
        <Logo width={520} x={0} y={0} tone="dark" />
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 1160,
          width: 1080,
          textAlign: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 86,
          color: V5,
          opacity: interpolate(frame - logoAt - 6, [0, 4], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        SERAHIN KE SANTOS.
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 1280,
          width: 1080,
          textAlign: "center",
          fontFamily: FONT_STACK.text,
          fontWeight: 600,
          fontSize: 44,
          color: V3,
        }}
      >
        Santos Sneakerscare - Jasa Cuci Sepatu
      </div>
      <Cap tone="dark">Udah, serahin aja ke Santos.</Cap>
    </World>
  );
};

/* -------------------------------------------------------- B4 money shot */

const PLACE = { x: 70, y: 600, width: 940 };

export const B4Money: React.FC = () => {
  const frame = useCurrentFrame();
  // hit-stop: 4 frames of total freeze, timed on the word (cue), not on a magic number
  const stop = cue("B4", "hitstop");
  const f = frame < stop ? frame : frame < stop + 4 ? stop : frame - 4;
  const hit = f >= stop && f < stop + 4; // the 4-frame freeze, applied as a squash
  // a very slow push-in across the beat: the frame keeps living instead of freezing
  const push = interpolate(frame, [40, 132], [1, 1.055], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const entry = useEntrySpring(frame, 1.3) * push * (hit ? 0.985 : 1);
  const starts = [
    cue("B4", "stroke1"),
    cue("B4", "stroke2"),
    cue("B4", "stroke3"),
    cue("B4", "stroke4"),
    cue("B4", "stroke5"),
    cue("B4", "stroke6"),
  ];
  return (
    <World tone="dark">
      <Flash from={frame} duration={2} />
      {/* the baked tone PNG already carries the die-cut outline and its offset shadow;
          a rectangular halftone block behind the shoe read as a grey box in the QA pass.
          Scale goes into `place`, never into a wrapper: a wrapper around absolutely
          positioned children has zero size, so its transform-origin lands on (0,0) of the
          frame and the shoe slides down and out. */}
      <ShoeShadow state="dirty" tone="dark" place={{ ...PLACE, scale: entry }} />
      <BrushReveal
        place={{ ...PLACE, scale: entry }}
        tone="dark"
        starts={starts}
        frameOverride={f}
      />
      <Wash
        place={{ ...PLACE, scale: entry }}
        tone="dark"
        foamAt={cue("B4", "foam")}
        rinseAt={cue("B4", "rinse")}
        frameOverride={f}
      />
      <GrimeFlecks place={PLACE} starts={starts} />
      <SpecularSweep place={{ ...PLACE, scale: entry }} at={cue("B4", "glint")} duration={26} />
      <GlintStar place={PLACE} at={cue("B4", "glint")} frameOverride={f} />
      {/* the world whitens out of the shoe's own side of the frame, five broad bands of the
          same wipe that just cleaned it */}
      <IrisReveal at={cue("B4", "iris")} duration={34} place={PLACE} state="clean" frameOverride={f}>
        <ShoeShadow state="clean" tone="light" place={{ ...PLACE, scale: entry }} />
        <ShoePhoto state="clean" tone="light" place={{ ...PLACE, scale: entry }} />
      </IrisReveal>
      {/* text sits above the flood; the client asked for no caption in this beat */}
      <Sticker x={130} y={300} rotate={-3} size={58} at={cue("B4", "sticker")}>
        KOTORNYA HILANG.
      </Sticker>
    </World>
  );
};

/* ------------------------------------------------------------------ B5 result */

/**
 * A comparison print: paper card, photo inside, label in a strip at its foot. Two of these side by
 * side say before/after in one glance; the earlier build let the two photos overlap by 130 px with
 * the clean one drawn on top, so the beat read as one pair of shoes changing rather than a
 * comparison. The label strip also removes the need for separate floating stickers.
 */
const CARD_W = 504; // border-box: (1080 - 2*26 margin - 20 gutter) / 2
const CARD_PAD = 14;
const CARD_BORDER = 9;
/** The baked photo canvas is 1305x1035 but the shoes only fill x 80..1225, y 80..955, so a tight
 *  crop buys ~18% more shoe on screen. Scale the image past the box and offset it so the content
 *  fills the box exactly; the box then clips it. */
const PHOTO_BOX_W = CARD_W - (CARD_PAD + CARD_BORDER) * 2; // 458
const PHOTO_IMG_W = Math.round((PHOTO_BOX_W * 1305) / 1145); // 522
const PHOTO_IMG_OFF = -Math.round((80 / 1305) * PHOTO_IMG_W); // -32
const PHOTO_BOX_H = Math.round((875 * PHOTO_IMG_W) / 1305); // 350

const PrintCard: React.FC<{
  x: number;
  y: number;
  rotate: number;
  at: number;
  label: string;
  state: "dirty" | "clean";
  /** 0..1 accent: the card steps forward when the voice says the result is ready */
  lift?: number;
}> = ({ x, y, rotate, at, label, state, lift = 0 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y - (1 - p) * 70,
        width: CARD_W,
        boxSizing: "border-box",
        padding: CARD_PAD,
        backgroundColor: V5,
        border: `${CARD_BORDER}px solid ${INK}`,
        borderRadius: 4,
        transform: `rotate(${rotate}deg) translateY(${-lift * 14}px) scale(${1 + lift * 0.03})`,
        opacity: p,
        boxShadow: `12px 12px 0 rgba(14,14,14,${(0.13 + lift * 0.07).toFixed(2)})`,
      }}
    >
      {/* the photo is positioned inside the card, so the card's tilt carries it */}
      <div
        style={{
          position: "relative",
          width: PHOTO_BOX_W,
          height: PHOTO_BOX_H,
          overflow: "hidden",
        }}
      >
        <ShoeShadow
          state={state}
          tone="light"
          place={{ x: PHOTO_IMG_OFF, y: PHOTO_IMG_OFF, width: PHOTO_IMG_W }}
        />
        <ShoePhoto
          state={state}
          tone="light"
          place={{ x: PHOTO_IMG_OFF, y: PHOTO_IMG_OFF, width: PHOTO_IMG_W }}
        />
      </div>
      <div
        style={{
          marginTop: 14,
          borderTop: `6px solid ${INK}`,
          paddingTop: 12,
          textAlign: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 46,
          letterSpacing: 3,
          color: INK,
        }}
      >
        {label}
      </div>
    </div>
  );
};

export const B5Result: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // both states land on the same beat: the point of the beat is the comparison, not a reveal
  const land = cue("B5", "before");
  // ...and the clean one steps forward on "siap", so the sync to the read survives
  const lift = interpolate(
    spring({ frame: frame - cue("B5", "after"), fps, config: SPRING.gentle }),
    [0, 1],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return (
    <World tone="light">
      <Headline
        lines={["BERSIH", "LAGI."]}
        at={[cue("B5", "headline"), cue("B5", "headline") + 6]}
        size={158}
        colour={INK}
        x={100}
        y={280}
        width={880}
      />
      {/* the gutter between the two prints, like a perforation on a coupon sheet */}
      <div
        style={{
          position: "absolute",
          left: 540,
          top: 776,
          width: 0,
          height: 428,
          borderLeft: `5px dashed rgba(14,14,14,0.38)`,
          opacity: interpolate(frame, [land + 4, land + 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
      <PrintCard x={26} y={730} rotate={-2.2} at={land} label="SEBELUM" state="dirty" />
      <PrintCard x={550} y={730} rotate={2} at={land + 2} label="SESUDAH" state="clean" lift={lift} />
      {/* no "real photo" annotation on screen: the photo is the proof, not a caption.
          The client asked for no caption in this beat either. */}
    </World>
  );
};

/* ------------------------------------------------------------------ B6 price */

/**
 * The price arrives as an object: a paper tag with a punched hole drops onto the sheet while
 * a print bar sweeps the number in, the way a photocopier lays down toner. Not a centred
 * number over a small label.
 */
const PriceTag: React.FC<{ at: number; children: React.ReactNode }> = ({ at, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 9], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        top: 360 + (1 - p) * -70,
        width: 960,
        height: 520,
        backgroundColor: V5,
        border: `10px solid ${INK}`,
        borderRadius: 10,
        transform: `rotate(${-1.8 + (1 - p) * 4}deg)`,
        opacity: p,
        boxShadow: "14px 14px 0 rgba(14,14,14,0.14)",
      }}
    >
      {/* punched hole and its string, so the tag reads as a tag and not as a card */}
      <div
        style={{
          position: "absolute",
          left: 40,
          top: 42,
          width: 34,
          height: 34,
          borderRadius: 34,
          backgroundColor: PAPER,
          border: `8px solid ${INK}`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -150,
          top: 40,
          width: 200,
          height: 10,
          backgroundColor: INK,
          transform: "rotate(-26deg)",
          transformOrigin: "right center",
        }}
      />
      {children}
    </div>
  );
};

export const B6Price: React.FC = () => {
  const frame = useCurrentFrame();
  const kicker = cue("B6", "kicker");
  const slide = interpolate(frame, [kicker, kicker + 8], [34, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const printing = interpolate(frame, [cue("B6", "countStart"), cue("B6", "countEnd")], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <World tone="light">
      <PriceTag at={kicker}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 56 + slide,
            width: "100%",
            textAlign: "center",
            fontFamily: FONT_STACK.text,
            fontWeight: 700,
            letterSpacing: 8,
            fontSize: TYPE.priceKicker,
            color: INK,
          }}
        >
          MULAI DARI
        </div>
        {/* the print bar lays the number down and leaves */}
        <div
          style={{
            position: "absolute",
            left: 40,
            top: 150 + printing * 250,
            width: 844,
            height: 26,
            background:
              "linear-gradient(90deg, rgba(14,14,14,0) 0%, rgba(14,14,14,0.5) 50%, rgba(14,14,14,0) 100%)",
            opacity: printing > 0 && printing < 1 ? 1 : 0,
          }}
        />
        <PriceCounter
          at={cue("B6", "countStart")}
          end={cue("B6", "countEnd")}
          y={176}
          size={186}
        />
        <Underline x={250} y={440} width={480} at={cue("B6", "underline")} />
      </PriceTag>
      <Sticker x={210} y={940} rotate={-3} size={50} at={cue("B6", "sticker")}>
        Harga sekali makan siang.
      </Sticker>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 1120,
          width: 1080,
          textAlign: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 56,
          color: INK,
          opacity: frame >= cue("B6", "udahBalik") ? 1 : 0,
        }}
      >
        Udah balik bersih.
      </div>
    </World>
  );
};

/* ------------------------------------------------------------------ B7 local */

export const B7Local: React.FC = () => {
  const frame = useCurrentFrame();
  const routeLen = 720;
  const draw = interpolate(frame, [cue("B7", "route"), cue("B7", "routeEnd")], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pin = (n: number) => {
    const p = spring({ frame: frame - n, fps: 30, config: SPRING.sticker });
    return `scale(${interpolate(p, [0, 1], [0.4, 1])})`;
  };
  const ride = draw;
  return (
    <World tone="light">
      <Headline
        lines={["MELAYANI", "BLITAR & KEDIRI."]}
        at={[cue("B7", "headline"), cue("B7", "headline") + 8]}
        size={92}
        colour={INK}
        x={100}
        y={280}
        width={880}
      />
      <svg
        width={1080}
        height={420}
        viewBox="0 0 1080 420"
        style={{ position: "absolute", top: 700, left: 0 }}
      >
        <path
          d="M 200 210 C 380 90, 700 90, 860 210"
          stroke={INK}
          strokeWidth={8}
          strokeDasharray="26 22"
          strokeDashoffset={routeLen * (1 - draw)}
          fill="none"
        />
      </svg>
      <div style={{ position: "absolute", left: 176, top: 860, transform: pin(cue("B7", "pin1")) }}>
        <div style={{ width: 34, height: 34, borderRadius: 34, backgroundColor: INK }} />
        <div style={{ fontFamily: FONT_STACK.display, fontSize: 52, color: INK, marginTop: 16 }}>
          BLITAR
        </div>
      </div>
      <div style={{ position: "absolute", left: 810, top: 860, transform: pin(cue("B7", "pin2")) }}>
        <div style={{ width: 34, height: 34, borderRadius: 34, backgroundColor: INK }} />
        <div style={{ fontFamily: FONT_STACK.display, fontSize: 52, color: INK, marginTop: 16 }}>
          KEDIRI
        </div>
      </div>
      {/* a drawn shoe-pair riding the dotted route (was an unreadable black rectangle) */}
      <svg
        width={150}
        height={86}
        viewBox="0 0 150 86"
        style={{
          position: "absolute",
          left: 200 + ride * 660 - 75,
          top: 890 + Math.sin(ride * Math.PI) * -110 - 43,
        }}
      >
        <path
          d="M8 60 C14 44 26 38 42 38 C52 28 62 22 74 24 C80 34 88 40 100 42 C116 44 132 48 140 60 Z"
          fill={INK}
        />
        <rect x={0} y={60} width={148} height={11} rx={5} fill={INK} />
      </svg>
      <Sticker x={230} y={1030} rotate={-3} size={50} at={cue("B7", "pin2")}>
        Orang sini, buat orang sini.
      </Sticker>
      {/* the two operational facts the pack wanted as a footnote, kept as notes on the sheet,
          where they matter: pickup is a Blitar/Kediri question, not price small print */}
      <Note x={120} y={1170} rotate={-2}>
        Selesai +-3 hari
      </Note>
      {/* x moved in from 540: at 42 px this line ran past the right edge of the frame */}
      <Note x={392} y={1255} rotate={2}>
        Antar-jemput: sesuai jarak
      </Note>
      <Cap tone="light">Orang Blitar, orang Kediri, sepatunya kami urus.</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B8 CTA */

/**
 * The ending is the brand's own object, not a web footer: a rubber stamp hits the sheet, and
 * the contacts are two different stickers, one peeking out from under the other.
 */
const Stamp: React.FC<{
  at: number;
  x: number;
  y: number;
  w: number;
  pulse?: number;
  children: React.ReactNode;
}> = ({ at, x, y, w, pulse = 1, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 7], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
  const puff = interpolate(frame, [at, at + 10], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        transform: `scale(${(1.55 - 0.55 * p) * pulse}) rotate(${-5 + 3 * p}deg)`,
        opacity: p > 0.05 ? 1 : 0,
      }}
    >
      {/* double strike: the ink catches twice, a printing imperfection used on purpose */}
      <div
        style={{
          position: "absolute",
          left: 6,
          top: 5,
          width: "100%",
          height: 132,
          border: `10px solid ${INK}`,
          borderRadius: 8,
          opacity: 0.16,
        }}
      />
      <div
        style={{
          position: "relative",
          width: "100%",
          height: 132,
          border: `10px solid ${INK}`,
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 60,
          color: INK,
          letterSpacing: 1,
        }}
      >
        {children}
      </div>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${8 + i * 16}%`,
            top: i % 2 === 0 ? -14 : 130,
            width: 4 + (i % 3) * 3,
            height: 4 + (i % 3) * 3,
            borderRadius: 8,
            backgroundColor: INK,
            opacity: puff * 0.8,
            transform: `scale(${1 + (1 - puff) * 2})`,
          }}
        />
      ))}
    </div>
  );
};

const Flap: React.FC<{
  under?: boolean;
  x: number;
  y: number;
  w: number;
  rotate: number;
  at: number;
  children: React.ReactNode;
}> = ({ under = false, x, y, w, rotate, at, children }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y - (1 - p) * 26,
        // the box follows the text: a fixed width let the Instagram handle run out of its own
        // sticker. w is now only the maximum.
        width: "fit-content",
        maxWidth: w,
        whiteSpace: "nowrap",
        transform: `rotate(${rotate}deg)`,
        opacity: p,
        backgroundColor: under ? V5 : INK,
        border: `8px solid ${INK}`,
        borderRadius: 6,
        padding: "22px 34px",
        fontFamily: FONT_STACK.display,
        fontSize: 46,
        color: under ? INK : PAPER,
        boxShadow: under ? "none" : "12px 12px 0 rgba(14,14,14,0.16)",
      }}
    >
      {children}
    </div>
  );
};

export const B8Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const pulseAt = cue("B8", "pulse");
  const pulse =
    frame >= pulseAt && frame < pulseAt + 18
      ? 1 + 0.06 * Math.abs(Math.sin(((frame - pulseAt) / 6) * Math.PI))
      : 1;
  const logoAt = cue("B8", "logo");
  const logoP = spring({ frame: frame - logoAt, fps: 30, config: SPRING.logo });
  return (
    <World tone="light">
      <div
        style={{
          position: "absolute",
          left: 540 - 240,
          top: 230,
          width: 480,
          transform: `scale(${interpolate(logoP, [0, 1], [0.8, 1])})`,
          transformOrigin: "center top",
        }}
      >
        <Logo width={480} x={0} y={0} tone="light" />
      </div>
      <Stamp at={cue("B8", "buttons")} x={100} y={810} w={880} pulse={pulse}>
        SERAHIN KE SANTOS
      </Stamp>
      {/* two different objects, not twin pills: the IG sticker sits under the WA sticker, and both
          size themselves to their own text */}
      <Flap under x={150} y={1110} w={880} rotate={2.4} at={cue("B8", "secondPill")}>
        IG @santos.sneakerscare
      </Flap>
      <Flap x={100} y={1010} w={820} rotate={-1.6} at={cue("B8", "buttons") + 4}>
        WA 0895-3364-44449
      </Flap>
      {/* the client asked for no caption in the ending */}
    </World>
  );
};

export const SafeZoneStrip: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: V2 }} />
);
