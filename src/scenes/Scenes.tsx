import React from "react";
import {
  AbsoluteFill,
  interpolate,
  random,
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
  ShoePhoto,
  Wash,
  useEntrySpring,
} from "../components/Shoe";
import { FONT_STACK, INK, PAPER, SPRING, TYPE, V2, V3, V4, V5 } from "../theme";
import { SCENES, VO } from "../timings";

const cue = (id: string, key: string) => SCENES.find((s) => s.id === id)!.cues[key];

/** Everything that talks must stay above the TikTok bottom UI: caption line sits at 1420. */
const CAP_Y = 1420;
const Cap: React.FC<{ tone: "dark" | "light"; children: React.ReactNode }> = ({ tone, children }) => (
  <Caption x={110} y={CAP_Y} colour={tone === "dark" ? V4 : V2} size={46} width={860}>
    {children}
  </Caption>
);

/* ------------------------------------------------------------------ B1 hook */

const HOOKS: Record<string, { lines: string[]; vo: string }> = {
  A: { lines: ["SEPATU KOTOR.", "MALES NYUCI?"], vo: "Sepatu kotor. Males nyuci? Wajar." },
  B: { lines: ["WEEKEND AKU CUCI.", "- KAMU, 3 MINGGU LALU."], vo: "Weekend aku cuci. Kamu, tiga minggu lalu." },
  C: { lines: ["MALES NYUCI SEPATU?", "Rp30.000. BERES."], vo: "Males nyuci sepatu? Tiga puluh ribu. Beres." },
};

export const B1Hook: React.FC<{ hook?: "A" | "B" | "C" }> = ({ hook = "A" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const land = cue("B1", "shoeLand");
  const drop = spring({ frame, fps, config: SPRING.shoe });
  const y = interpolate(drop, [0, 1], [-900, 0]);
  const shake =
    frame >= land && frame < land + 6 ? (frame % 2 === 0 ? -12 : 12) * (1 - (frame - land) / 6) : 0;
  const copy = HOOKS[hook] ?? HOOKS.A;

  return (
    <World tone="dark">
      <div style={{ transform: `translateY(${y}px) translateX(${shake}px)` }}>
        <ShoePhoto state="dirty" tone="dark" place={{ x: 100, y: 620, width: 880 }} />
      </div>
      <Dust local={frame} at={land} />
      {/* headline on the beat: 0.30 s and 1.00 s */}
      <Headline lines={copy.lines} at={[9, 30]} x={100} y={300} width={880} />
      <Sticker x={330} y={160} rotate={-4} size={TYPE.handwritten} font="hand" at={54}>
        Wajar.
      </Sticker>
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
          <ShoePhoto state="dirty" tone="dark" place={{ x: 0, y: 0, width: 700 }} />
        </div>
      </div>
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
      <Cap tone="dark">Kerja sampai malam. Kuliah numpuk. Sepatumu? Terlantar.</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B3 turn */

export const B3Turn: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logoAt = cue("B3", "logo");
  const pop = spring({ frame: frame - logoAt, fps, config: SPRING.logo });
  const sil = frame >= cue("B3", "silhouette");
  return (
    <World tone="dark" specks={false}>
      {sil ? (
        <ShoePhoto
          state="dirty"
          tone="dark"
          place={{ x: 240, y: 820, width: 620 }}
          style={{ filter: "brightness(0) invert(1)", opacity: 0.2 }}
        />
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 540 - 260,
          top: 560,
          width: 520,
          transform: `scale(${interpolate(pop, [0, 1], [0.6, 1])}) rotate(${interpolate(pop, [0, 1], [-6, 0])}deg)`,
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
  // hit-stop: 4 frames of total freeze at 165
  const f = frame < 165 ? frame : frame < 169 ? 165 : frame - 4;
  const entry = useEntrySpring(frame, 1.3);
  const starts = [
    cue("B4", "stroke1"),
    cue("B4", "stroke2"),
    cue("B4", "stroke3"),
    cue("B4", "stroke4"),
    cue("B4", "stroke5"),
  ];
  const hit = f >= 165 && f < 169;
  return (
    <World tone="dark">
      <Flash from={frame} duration={2} />
      {/* the baked tone PNG already carries the die-cut outline and its offset shadow;
          a rectangular halftone block behind the shoe read as a grey box in the QA pass */}
      <div style={{ transform: `scale(${entry})`, transformOrigin: "center 62%" }}>
        <div style={{ transform: hit ? "scale(1.01, 0.985)" : "none" }}>
          <BrushReveal place={PLACE} tone="dark" starts={starts} frameOverride={f} />
        </div>
        <Wash
          place={PLACE}
          tone="dark"
          foamAt={cue("B4", "foam")}
          rinseAt={cue("B4", "rinse")}
          frameOverride={f}
        />
        <GrimeFlecks place={PLACE} starts={starts} />
        <GlintStar place={PLACE} at={cue("B4", "glint")} frameOverride={f} />
      </div>
      <Sticker x={130} y={300} rotate={-3} size={58} at={cue("B4", "sticker")}>
        KOTORNYA HILANG.
      </Sticker>
      <Cap tone="dark">Kotornya hilang. Kamu tinggal duduk manis.</Cap>
      {/* the world flips to white from the toe */}
      <IrisReveal
        at={cue("B4", "iris")}
        cx={PLACE.x + PLACE.width * 0.82}
        cy={PLACE.y + 420}
        frameOverride={f}
      >
        <ShoePhoto state="clean" tone="light" place={{ x: 70, y: 600, width: 940 }} />
      </IrisReveal>
    </World>
  );
};

/* ------------------------------------------------------------------ B5 result */

export const B5Result: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (n: number, from = 1.12) =>
    interpolate(spring({ frame: frame - n, fps, config: SPRING.gentle }), [0, 1], [from, 1]);
  return (
    <World tone="light">
      <Headline
        lines={["BERSIH", "LAGI."]}
        at={[cue("B5", "headline"), cue("B5", "headline") + 6]}
        size={158}
        colour={INK}
        x={100}
        y={230}
        width={880}
      />
      <Sticker x={110} y={560} rotate={-4} size={46} at={cue("B5", "before") + 2}>
        SEBELUM
      </Sticker>
      <div style={{ transform: `scale(${at(cue("B5", "before"))})`, transformOrigin: "left top" }}>
        <ShoePhoto state="dirty" tone="light" place={{ x: 70, y: 650, width: 430 }} />
      </div>
      <Sticker x={580} y={560} rotate={3} size={46} at={cue("B5", "sticker")}>
        SESUDAH
      </Sticker>
      <div
        style={{
          transform: `scale(${at(cue("B5", "sticker"))})`,
          transformOrigin: "left top",
        }}
      >
        <ShoePhoto state="clean" tone="light" place={{ x: 560, y: 650, width: 430 }} />
      </div>
      {/* no "real photo" annotation on screen: the photo is the proof, not a caption */}
      <Cap tone="light">Bersih lagi. Siap dipakai.</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B6 price */

export const B6Price: React.FC = () => {
  const frame = useCurrentFrame();
  const slide = interpolate(frame, [cue("B6", "kicker"), cue("B6", "kicker") + 8], [40, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <World tone="light">
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 430 + slide,
          width: 1080,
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
      <PriceCounter at={cue("B6", "countStart")} end={cue("B6", "countEnd")} y={520} />
      <Underline x={300} y={830} width={480} at={cue("B6", "underline")} />
      <Sticker x={200} y={900} rotate={-3} size={50} at={cue("B6", "sticker")}>
        Harga sekali makan siang.
      </Sticker>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 1100,
          width: 1080,
          textAlign: "center",
          fontFamily: FONT_STACK.display,
          fontSize: 56,
          color: INK,
        }}
      >
        Udah balik bersih.
      </div>
      <Caption x={110} y={CAP_Y} colour={V2} size={44} width={860}>
        *Deep clean standar, selesai +-3 hari. Antar-jemput: biaya sesuai jarak.
      </Caption>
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
        style={{ position: "absolute", top: 720, left: 0 }}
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
      <div style={{ position: "absolute", left: 176, top: 900, transform: pin(cue("B7", "pin1")) }}>
        <div style={{ width: 34, height: 34, borderRadius: 34, backgroundColor: INK }} />
        <div style={{ fontFamily: FONT_STACK.display, fontSize: 52, color: INK, marginTop: 16 }}>
          BLITAR
        </div>
      </div>
      <div style={{ position: "absolute", left: 810, top: 900, transform: pin(cue("B7", "pin2")) }}>
        <div style={{ width: 34, height: 34, borderRadius: 34, backgroundColor: INK }} />
        <div style={{ fontFamily: FONT_STACK.display, fontSize: 52, color: INK, marginTop: 16 }}>
          KEDIRI
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 200 + ride * 660 - 26,
          top: 930 + Math.sin(ride * Math.PI) * -110,
          width: 52,
          height: 30,
          borderRadius: 6,
          backgroundColor: INK,
        }}
      />
      <Sticker x={230} y={1090} rotate={-3} size={50} at={cue("B7", "pin2")}>
        Orang sini, buat orang sini.
      </Sticker>
      <Cap tone="light">Orang Blitar, orang Kediri, sepatunya kami urus.</Cap>
    </World>
  );
};

/* ------------------------------------------------------------------ B8 CTA */

const Pill: React.FC<{ y: number; glyph: string; value: string; at: number }> = ({
  y,
  glyph,
  value,
  at,
}) => {
  const frame = useCurrentFrame();
  const p = spring({ frame: frame - at, fps: 30, config: SPRING.sticker });
  const s = interpolate(p, [0, 1], [0.94, 1]);
  return (
    <div
      style={{
        position: "absolute",
        left: 90,
        top: y,
        width: 900,
        height: 168,
        borderRadius: 26,
        backgroundColor: INK,
        display: "flex",
        alignItems: "center",
        gap: 28,
        paddingLeft: 38,
        transform: `scale(${s})`,
        transformOrigin: "left center",
      }}
    >
      <div style={{ fontFamily: FONT_STACK.display, fontSize: 48, color: PAPER, width: 78 }}>
        {glyph}
      </div>
      <div style={{ fontFamily: FONT_STACK.display, fontSize: 48, color: PAPER }}>{value}</div>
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
          top: 250,
          width: 480,
          transform: `scale(${interpolate(logoP, [0, 1], [0.8, 1])})`,
          transformOrigin: "center top",
        }}
      >
        <Logo width={480} x={0} y={0} tone="light" />
      </div>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 800,
          width: 840,
          height: 12,
          backgroundColor: INK,
          transform: `scaleX(${pulse})`,
          transformOrigin: "center",
        }}
      />
      <Pill y={860} glyph="WA" value="0895-3364-44449" at={cue("B8", "buttons")} />
      <Pill y={1060} glyph="IG" value="@santos.sneakerscare" at={cue("B8", "buttons") + 4} />
      <Sticker x={250} y={1270} rotate={-2} size={56} at={cue("B8", "buttons") + 8}>
        Serahin ke Santos.
      </Sticker>
    </World>
  );
};

export const SafeZoneStrip: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: V2 }} />
);
