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
 * Two printed shockwave rings run out across the sheet from the contact point, and torn flyer
 * scraps are thrown: each one is an irregular polygon with an ink edge, tumbling, with a
 * three-frame streak behind it while it travels. The earlier version of this was three neat
 * white rectangles, which read as placeholder boxes rather than a thrown sheet.
 */
/** Four distinct torn outlines: one shape repeated would read as a rectangle again. */
const TEARS = [
  "polygon(0% 14%, 30% 0%, 66% 6%, 100% 24%, 94% 62%, 100% 88%, 58% 100%, 20% 90%, 6% 66%)",
  "polygon(0% 30%, 22% 4%, 58% 14%, 88% 0%, 100% 40%, 82% 78%, 96% 100%, 44% 86%, 12% 96%, 0% 62%)",
  "polygon(2% 22%, 26% 6%, 52% 18%, 78% 0%, 100% 34%, 84% 66%, 100% 94%, 60% 82%, 34% 100%, 8% 74%)",
  "polygon(0% 8%, 40% 0%, 74% 12%, 100% 6%, 92% 44%, 100% 72%, 68% 100%, 36% 88%, 4% 96%)",
];
const SCRAPS = [
  { dx: -470, dy: -40, rot: -34, w: 196, h: 142, delay: 0 },
  { dx: 340, dy: -190, rot: 22, w: 150, h: 112, delay: 2 },
  { dx: -190, dy: -275, rot: 14, w: 122, h: 96, delay: 4 },
  { dx: 470, dy: 70, rot: -18, w: 172, h: 124, delay: 6 },
];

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
      {SCRAPS.map((s, i) => {
        const tear = TEARS[i % TEARS.length];
        const p = interpolate(frame, [at + s.delay, at + s.delay + 20], [0, 1], {
          easing: EASE.move,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0) return null;
        const x = 540 + s.dx * p;
        const y = 1258 + s.dy * p - 70 * (1 - p);
        const streak = Math.max(0, 1 - p * 6);
        return (
          <React.Fragment key={`scrap-${i}`}>
            {streak > 0.02 ? (
              <div
                style={{
                  position: "absolute",
                  left: x - s.w / 2,
                  top: y - s.h / 2,
                  width: s.w,
                  height: s.h,
                  backgroundColor: V5,
                  opacity: streak * 0.3,
                  clipPath: tear,
                  transform: `rotate(${s.rot * p}deg) scale(${1 + streak * 0.9}, ${1 - streak * 0.25})`,
                }}
              />
            ) : null}
            {/* an offset ink copy lifts the scrap off the sheet: clip-path would eat a
                box-shadow, so the shadow is drawn as its own shard */}
            <div
              style={{
                position: "absolute",
                left: x - s.w / 2 + 11,
                top: y - s.h / 2 + 13,
                width: s.w,
                height: s.h,
                backgroundColor: "#050505",
                opacity: 0.55 * (1 - p),
                clipPath: tear,
                transform: `rotate(${s.rot * p}deg)`,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: x - s.w / 2,
                top: y - s.h / 2,
                width: s.w,
                height: s.h,
                backgroundColor: V5,
                border: `9px solid ${INK}`,
                clipPath: tear,
                transform: `rotate(${s.rot * p}deg)`,
                opacity: interpolate(p, [0, 0.7, 1], [1, 1, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                }),
              }}
            >
              {/* it is a torn piece of the flyer, so it carries print: a halftone screen reads as
                  paper, a blank white quad reads as a placeholder */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage: "radial-gradient(circle, rgba(14,14,14,0.55) 2px, transparent 2.3px)",
                  backgroundSize: "13px 13px",
                  opacity: 0.55,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: "14%",
                  top: "34%",
                  width: "62%",
                  height: 9,
                  backgroundColor: INK,
                  opacity: 0.5,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: "14%",
                  top: "52%",
                  width: "38%",
                  height: 9,
                  backgroundColor: INK,
                  opacity: 0.35,
                }}
              />
            </div>
          </React.Fragment>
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
        <Headline lines={[copy.lines[0]]} at={[line1]} size={150} x={100} y={250} width={880} />
        <Headline lines={[copy.lines[1]]} at={[line2]} size={96} x={100} y={648} width={880} />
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
          transform: `scale(${interpolate(pw, [0, 1], [2.1, 1])}) rotate(${interpolate(
            pw,
            [0, 1],
            [-7, -2.5],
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

const PAIN: string[] = ["KERJA SAMPAI MALAM.", "KULIAH NUMPUK.", "SEPATUMU? TERLANTAR."];

export const B2Pain: React.FC = () => {
  const frame = useCurrentFrame();
  const shrink = interpolate(frame, [0, 12], [1, 0.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const out = interpolate(frame, [cue("B2", "sweep"), cue("B2", "sweep") + 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <World tone="dark">
      <div
        style={{
          position: "absolute",
          left: 30,
          top: 1090,
          transform: `translateX(${out * 900}px) rotate(${out * 10}deg)`,
        }}
      >
        <div style={{ transform: `scale(${shrink})`, transformOrigin: "left top" }}>
          <ShoeShadow state="dirty" tone="dark" place={{ x: 0, y: 0, width: 900 }} />
          <ShoePhoto state="dirty" tone="dark" place={{ x: 0, y: 0, width: 900 }} />
        </div>
      </div>
      {/* the stickers sweep out with the shoe, before the transition, or they ride into the
          next scene as clutter. Translate only: a rotation around a zero-size wrapper's
          origin would swing them across the frame. */}
      <div style={{ transform: `translateX(${out * 1400}px)` }}>
        {PAIN.map((line, i) => (
          <Sticker
            key={line}
            x={100}
            y={300 + i * 175}
            rotate={[-3, 2, -2][i]}
            size={54}
            at={[cue("B2", "slap1"), cue("B2", "slap2"), cue("B2", "slap3")][i]}
          >
            {line}
          </Sticker>
        ))}
      </div>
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
  const sil = frame >= cue("B3", "silhouette");
  return (
    <World tone="dark">
      {sil ? (
        <>
          <ShoeShadow state="clean" tone="dark" place={{ x: 240, y: 820, width: 620 }} />
          <ShoePhoto
            state="clean"
            tone="dark"
            place={{ x: 240, y: 820, width: 620 }}
            style={{ filter: "brightness(0) invert(1)", opacity: 0.2 }}
          />
        </>
      ) : null}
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
      {/* text sits above the flood, and the dark-world caption leaves as the white arrives so
          it never turns into grey-on-white and never fights B5's own caption */}
      <Sticker x={130} y={300} rotate={-3} size={58} at={cue("B4", "sticker")}>
        KOTORNYA HILANG.
      </Sticker>
      <div
        style={{
          opacity: interpolate(f, [cue("B4", "iris"), cue("B4", "iris") + 22], [1, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Cap tone="dark" carried={false}>
          Kamu tinggal duduk manis.
        </Cap>
      </div>
    </World>
  );
};

/* ------------------------------------------------------------------ B5 result */

export const B5Result: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (n: number, from = 1.12) =>
    interpolate(spring({ frame: frame - n, fps, config: SPRING.gentle }), [0, 1], [from, 1]);
  const before = { x: 70, y: 690, width: 560, scale: at(cue("B5", "before")) };
  const after = { x: 500, y: 690, width: 560, scale: at(cue("B5", "after")) };
  return (
    <World tone="light">
      {/* headline first, photos second: the die-cut outlines cut into the type's baseline */}
      <Headline
        lines={["BERSIH", "LAGI."]}
        at={[cue("B5", "headline"), cue("B5", "headline") + 6]}
        size={158}
        colour={INK}
        x={100}
        y={280}
        width={880}
      />
      <Sticker x={110} y={640} rotate={-4} size={46} at={cue("B5", "before") + 2}>
        SEBELUM
      </Sticker>
      <Sticker x={600} y={640} rotate={3} size={46} at={cue("B5", "after") + 2}>
        SESUDAH
      </Sticker>
      <ShoeShadow state="dirty" tone="light" place={before} at={cue("B5", "before")} />
      <ShoePhoto state="dirty" tone="light" place={before} at={cue("B5", "before")} />
      <ShoeShadow state="clean" tone="light" place={after} at={cue("B5", "after")} />
      <ShoePhoto state="clean" tone="light" place={after} at={cue("B5", "after")} />
      {/* no "real photo" annotation on screen: the photo is the proof, not a caption */}
      {/* the headline already says BERSIH LAGI */}
      <Cap tone="light" carried={false}>
        Siap dipakai.
      </Cap>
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
      <Note x={540} y={1255} rotate={2}>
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
        width: w,
        transform: `rotate(${rotate}deg)`,
        opacity: p,
        backgroundColor: under ? V5 : INK,
        border: `8px solid ${INK}`,
        borderRadius: 6,
        padding: "22px 30px",
        fontFamily: FONT_STACK.display,
        fontSize: 52,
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
      {/* two different objects, not twin pills: the IG sticker sits under the WA sticker */}
      <Flap under x={180} y={1110} w={620} rotate={2.4} at={cue("B8", "secondPill")}>
        IG @santos.sneakerscare
      </Flap>
      <Flap x={100} y={1010} w={780} rotate={-1.6} at={cue("B8", "buttons") + 4}>
        WA 0895-3364-44449
      </Flap>
      {/* the VO line has no other carrier on screen, so it keeps its caption in minimal mode */}
      <Cap tone="light" carried={false}>
        Chat atau DM sekarang.
      </Cap>
    </World>
  );
};

export const SafeZoneStrip: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: V2 }} />
);
