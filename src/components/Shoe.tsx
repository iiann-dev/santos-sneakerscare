import React from "react";
import {
  AbsoluteFill,
  Img,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { getLength } from "@remotion/paths";
import { EASE, PAPER } from "../theme";

/**
 * The shoe: the original colour photo inside the monochrome world.
 *
 * The pair of baked PNGs (kotor-tone-*, bersih-tone-*) share one crop box, so the dirty
 * and clean photos can be swapped under a mask without anything shifting. That is what
 * the brush reveal depends on.
 */

export type Placement = {
  x: number;
  y: number;
  width: number;
  rotate?: number;
  scale?: number;
  yOffset?: number;
};

const SHOE_W = 1305; // baked tone PNG width
const SHOE_H = 1035;

/** The delivered files are named kotor (dirty) and bersih (clean). */
const FILE = { dirty: "kotor", clean: "bersih" } as const;
const shoeFile = (state: "dirty" | "clean", tone: "dark" | "light") =>
  `shoe/${FILE[state]}-tone-${tone}.png`;

export const ShoePhoto: React.FC<{
  state: "dirty" | "clean";
  tone: "dark" | "light";
  place: Placement;
  /** frame the photo slams in; before it, the photo is not on screen at all */
  at?: number;
  style?: React.CSSProperties;
}> = ({ state, tone, place, at, style }) => {
  const frame = useCurrentFrame();
  const file = shoeFile(state, tone);
  const h = (SHOE_H / SHOE_W) * place.width;
  const visible = at === undefined || frame >= at;
  return (
    <Img
      src={staticFile(file)}
      style={{
        position: "absolute",
        left: place.x,
        top: place.y + (place.yOffset ?? 0),
        width: place.width,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
        opacity: visible ? 1 : 0,
        ...style,
      }}
    />
  );
};

/** Five diagonal strokes in shoe space (0..1) - the scrub travelling across the shoe. */
/**
 * Six parallel bands on a 230 px pitch, perpendicular to the sweep, thickness 282 px (52 px of
 * overlap) so the union covers the whole silhouette. The previous set was hand-placed and only
 * swept a corridor across the lower left, which left the top of the shoe dirty.
 * Geometry is derived in scripts/brush-geometry.py, which also checks all four box corners.
 */
const STROKES: Array<[number, number, number, number]> = [
  [-0.46, 0.6, 0.64, -0.66],
  [-0.3, 0.83, 0.81, -0.43],
  [-0.13, 1.05, 0.97, -0.2],
  [0.03, 1.28, 1.13, 0.03],
  [0.19, 1.51, 1.3, 0.25],
  [0.36, 1.74, 1.46, 0.48],
];

const STROKE_W = 0.3;

/**
 * Dirty-to-clean reveal.
 *
 * Deliberately NOT an SVG mask: in the Chromium render the mask reference was ignored and
 * both photos painted unmasked. Each stroke is instead a clip-path band holding a copy of
 * the clean photo, layered over the dirty photo. Same visual, nothing to ignore.
 */
export const BrushReveal: React.FC<{
  place: Placement;
  tone: "dark" | "light";
  starts: number[];
  duration?: number;
  frameOverride?: number;
}> = ({ place, tone, starts, duration = 18, frameOverride }) => {
  const frame = useCurrentFrame();
  const f = frameOverride ?? frame;
  const h = (SHOE_H / SHOE_W) * place.width;
  const w = place.width;
  const src = staticFile(shoeFile("clean", tone));
  const thickness = w * STROKE_W;

  const bands = STROKES.map((s, i) => {
    const p = interpolate(f, [starts[i], starts[i] + duration], [0, 1], {
      easing: EASE.move,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    if (p <= 0) return null;
    const [x0, y0, x1, y1] = s;
    const sx = x0 * w, sy = y0 * h, ex = x1 * w, ey = y1 * h;
    const cx = sx + (ex - sx) * p, cy = sy + (ey - sy) * p;
    const dx = ex - sx, dy = ey - sy;
    const L = Math.hypot(dx, dy) || 1;
    const nx = (-dy / L) * (thickness / 2), ny = (dx / L) * (thickness / 2);
    // reach past the start so the band is fully covered at p=0 (round cap behaviour)
    const bx = sx - (dx / L) * (thickness / 2), by = sy - (dy / L) * (thickness / 2);
    const poly = [
      [bx + nx, by + ny],
      [cx + nx, cy + ny],
      [cx - nx, cy - ny],
      [bx - nx, by - ny],
    ]
      .map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`)
      .join(", ");
    return (
      <div
        key={`band-${i}`}
        style={{
          position: "absolute",
          inset: 0,
          clipPath: `polygon(${poly})`,
        }}
      >
        <Img
          src={src}
          style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}
        />
      </div>
    );
  });

  return (
    <div
      style={{
        position: "absolute",
        left: place.x,
        top: place.y + (place.yOffset ?? 0),
        width: w,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
      }}
    >
      <Img
        src={staticFile(shoeFile("dirty", tone))}
        style={{ position: "absolute", left: 0, top: 0, width: w, height: h }}
      />
      {bands}
    </div>
  );
};

/** Flecks bursting off each stroke tail, then falling and fading. */
export const GrimeFlecks: React.FC<{
  place: Placement;
  starts: number[];
  count?: number;
}> = ({ place, starts, count = 28 }) => {
  const frame = useCurrentFrame();
  const h = (SHOE_H / SHOE_W) * place.width;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {new Array(count).fill(0).map((_, i) => {
        const stroke = i % STROKES.length;
        const start = starts[stroke] + 9;
        const p = interpolate(frame, [start, start + 22], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0 || p >= 1) {
          return null;
        }
        const angle = (200 + random(`fa-${i}`) * 140) * (Math.PI / 180);
        const dist = 120 + random(`fd-${i}`) * 240;
        const x = place.x + place.width * (0.2 + random(`fx-${i}`) * 0.7) + Math.cos(angle) * dist * p;
        const y =
          place.y +
          place.yOffset! * 0 +
          h * (0.6 + random(`fy-${i}`) * 0.3) +
          Math.sin(angle) * dist * p +
          p * p * 180;
        const r = 4 + random(`fr-${i}`) * 10;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: r,
              height: r,
              borderRadius: r,
              backgroundColor: "#8F8F8F",
              opacity: Math.sin(p * Math.PI) * 0.85,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Foam coat, rinse sweep and drips: the wash itself. */
export const Wash: React.FC<{
  place: Placement;
  tone: "dark" | "light";
  foamAt: number;
  rinseAt: number;
  frameOverride?: number;
}> = ({ place, tone, foamAt, rinseAt, frameOverride }) => {
  const frame = useCurrentFrame();
  const f = frameOverride ?? frame;
  const h = (SHOE_H / SHOE_W) * place.width;
  const foam = interpolate(f, [foamAt, foamAt + 27], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rinseP = interpolate(f, [rinseAt, rinseAt + 45], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: place.x,
        top: place.y,
        width: place.width,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
        pointerEvents: "none",
        // the wash only happens ON the shoe: clip both foam and rinse to the photo's alpha,
        // otherwise the rinse reads as a rectangle sliding across the whole frame
        maskImage: `url(${staticFile(shoeFile("clean", tone))})`,
        maskSize: "100% 100%",
        maskRepeat: "no-repeat",
        WebkitMaskImage: `url(${staticFile(shoeFile("clean", tone))})`,
        WebkitMaskSize: "100% 100%",
      }}
    >
      {/* foam: fine speckle plus a soft base, not a white blob */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          // foam slides off as the rinse passes: without this the shoe stays veiled
          // through the whole rinse and the reveal never lands
          opacity: foam * (1 - rinseP),
          transformOrigin: "center top",
          transform: `scaleY(${0.15 + foam * 0.85})`,
          backgroundColor: "rgba(255,255,255,0.62)",
          backgroundImage: `url(${staticFile("texture/specks.png")})`,
          backgroundSize: "190px 190px",
          backgroundRepeat: "repeat",
        }}
      />
      {/* rinse: a hard band travelling top to bottom, with the drips it leaves behind */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: -(0.25 * h) + rinseP * (1.3 * h),
          height: 0.28 * h,
          marginTop: -0.14 * h,
          background:
            "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.95) 45%, rgba(255,255,255,0) 100%)",
          opacity: rinseP > 0 && rinseP < 1 ? 1 : 0,
        }}
      />
      {[0, 1, 2].map((i) => {
        const start = rinseAt + 30 + i * 6;
        const p = interpolate(f, [start, start + 22], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0 || p >= 1) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: place.width * (0.3 + i * 0.22),
              top: h * 0.2 + p * h * 0.75,
              width: 10,
              height: 18 + p * 26,
              borderRadius: 8,
              backgroundColor: "#EDEDED",
              opacity: 0.9 - p * 0.6,
            }}
          />
        );
      })}
    </div>
  );
};

/** The glint: the first pure white in the film, sweeping toe to heel. */
export const GlintStar: React.FC<{
  place: Placement;
  at: number;
  duration?: number;
  frameOverride?: number;
}> = ({ place, at, duration = 26, frameOverride }) => {
  const frame = useCurrentFrame();
  const f = frameOverride ?? frame;
  const h = (SHOE_H / SHOE_W) * place.width;
  const p = interpolate(f, [at, at + duration], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (p <= 0) return null;
  const cx = place.x + place.width * (0.86 - p * 0.68);
  const cy = place.y + h * 0.56;
  const s = 1 + Math.sin(p * Math.PI) * 0.5;
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: cx - 130,
          top: cy - 130,
          width: 260,
          height: 260,
          borderRadius: 260,
          background:
            "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.35) 38%, rgba(255,255,255,0) 70%)",
          transform: `scale(${s})`,
          opacity: Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.98,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: cx - 90,
          top: cy - 2,
          width: 180,
          height: 4,
          backgroundColor: PAPER,
          opacity: Math.sin(Math.min(1, p) * Math.PI),
        }}
      />
    </>
  );
};

/** The world flips black to white: iris opening from the toe. */
/**
 * The white world grows out of the shoe's own silhouette, not out of a circle at the toe:
 * the world whitens *because* the shoe came clean. The mask holds the shoe image scaled up
 * from 1x to 8x around its own centre, so its outline sweeps across the frame as the
 * boundary of the flip.
 */
export const IrisReveal: React.FC<{
  at: number;
  duration?: number;
  place: Placement;
  state?: "dirty" | "clean";
  frameOverride?: number;
  children?: React.ReactNode;
}> = ({ at, duration = 34, state = "clean", frameOverride, children }) => {
  const frame = useCurrentFrame();
  const f = frameOverride ?? frame;
  // The white grows OUT of the shoe: five wedges widen away from the shoe's position, three to the
  // right and two to the left, each with its own slant so the front is ragged. Every wedge is a
  // region that only grows. An earlier version moved a fixed-width band across the frame, which
  // painted a stripe and then erased it behind itself, so the world never actually went white -
  // measured on the delivered file, mean luma only reached 134 of a possible 230.
  const W = 1080 + 60;
  const H = 1920 + 60;
  const wedges = [
    { dir: 1, off: 0, lean: 220 },
    { dir: 1, off: 2, lean: 300 },
    { dir: 1, off: 4, lean: 170 },
    { dir: -1, off: 1, lean: 250 },
    { dir: -1, off: 3, lean: 190 },
  ];
  const bands = wedges.map((b, i) => {
    const p = interpolate(f, [at + b.off, at + b.off + 16], [0, 1], {
      easing: EASE.move,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    if (p <= 0) return null;
    const x1 = 540 + b.dir * p * 1020;
    const poly =
      b.dir === 1
        ? [
            [540, -30],
            [x1 + b.lean, -30],
            [x1 - b.lean, H],
            [540, H],
          ]
        : [
            [540, -30],
            [x1 - b.lean, -30],
            [x1 + b.lean, H],
            [540, H],
          ];
    return (
      <div
        key={`flood-${i}`}
        style={{
          position: "absolute",
          left: -30,
          top: -30,
          width: W,
          height: H,
          backgroundColor: PAPER,
          clipPath: `polygon(${poly
            .map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`)
            .join(", ")})`,
        }}
      />
    );
  });
  const grow = interpolate(f, [at, at + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <>
      <AbsoluteFill style={{ pointerEvents: "none" }}>{bands}</AbsoluteFill>
      <AbsoluteFill style={{ pointerEvents: "none", opacity: grow > 0.4 ? 1 : 0 }}>
        {children}
      </AbsoluteFill>
    </>
  );
};

/** Entry: nothing grows from zero, it decelerates from oversize (motion law 7). */
export const useEntrySpring = (local: number, from = 1.3) => {
  const { fps } = useVideoConfig();
  const p = spring({ frame: local, fps, config: { damping: 14, stiffness: 120, mass: 1 } });
  return interpolate(p, [0, 1], [from, 1]);
};

/**
 * The shoe's contact with its ground.
 *
 * On the paper world that is a soft cast shadow; on the ink world a dark shadow cannot read
 * against #0E0E0E at all, so the shoe instead gets a pool of lamp light on the surface. Both
 * PNGs are baked from the shoe's own alpha (assets/ground/build_ground.py) and are drawn at
 * the shoe's placement, so they follow every scale and rotation.
 */
export const ShoeShadow: React.FC<{
  state: "dirty" | "clean";
  tone: "dark" | "light";
  place: Placement;
  at?: number;
}> = ({ state, tone, place, at }) => {
  const frame = useCurrentFrame();
  const h = (SHOE_H / SHOE_W) * place.width;
  const visible = at === undefined || frame >= at;
  return (
    <Img
      src={staticFile(`shoe/${FILE[state]}-${tone === "dark" ? "pool" : "shadow"}.png`)}
      style={{
        position: "absolute",
        left: place.x,
        top: place.y + (place.yOffset ?? 0),
        width: place.width,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
        opacity: visible ? (tone === "dark" ? 0.5 : 0.8) : 0,
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * The sticker backing: the shoe's silhouette, dilated and filled with the paper colour.
 *
 * Drawn between the type and the photo it lets the photo sit ON the type - the letters stay
 * readable where the shoe crosses them, and the shoe reads as a die-cut sticker pasted over a
 * printed sheet instead of a cutout colliding with a headline.
 */
export const ShoeHalo: React.FC<{
  state: "dirty" | "clean";
  place: Placement;
  at?: number;
  opacity?: number;
}> = ({ state, place, at, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const h = (SHOE_H / SHOE_W) * place.width;
  const visible = at === undefined || frame >= at;
  return (
    <Img
      src={staticFile(`shoe/${FILE[state]}-halo.png`)}
      style={{
        position: "absolute",
        left: place.x,
        top: place.y + (place.yOffset ?? 0),
        width: place.width,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
        opacity: visible ? opacity : 0,
        pointerEvents: "none",
      }}
    />
  );
};

/**
 * The light catching the clean shoe: a soft band travelling across it, clipped to the shoe's
 * own silhouette. This is the finish that says "washed", and it is what the pack means by the
 * glint, spent once, after the rinse.
 */
export const SpecularSweep: React.FC<{
  place: Placement;
  at: number;
  duration?: number;
  state?: "dirty" | "clean";
  tone?: "dark" | "light";
  strength?: number;
}> = ({ place, at, duration = 24, state = "clean", tone = "dark", strength = 1.45 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + duration], [0, 1], {
    easing: EASE.move,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (p <= 0 || p >= 1) return null; // spent once, after the rinse, then gone
  const h = (SHOE_H / SHOE_W) * place.width;
  const w = place.width;
  const bw = w * 0.34;
  const cx = -bw + p * (w + 2 * bw);
  const lean = h * 0.55;
  // A brighter copy of the shoe's own pixels inside a moving band: the highlight follows the
  // silhouette exactly, which a rectangle of light could not do. clip-path, not <mask>.
  const poly = [
    [cx - bw / 2 - lean, -20],
    [cx + bw / 2 - lean, -20],
    [cx + bw / 2 + lean, h + 20],
    [cx - bw / 2 + lean, h + 20],
  ]
    .map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`)
    .join(", ");
  return (
    <div
      style={{
        position: "absolute",
        left: place.x,
        top: place.y + (place.yOffset ?? 0),
        width: w,
        height: h,
        transform: `rotate(${place.rotate ?? 0}deg) scale(${place.scale ?? 1})`,
        pointerEvents: "none",
      }}
    >
      <div style={{ position: "absolute", inset: 0, clipPath: `polygon(${poly})` }}>
        <Img
          src={staticFile(shoeFile(state, tone))}
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: w,
            height: h,
            filter: `brightness(${strength}) saturate(1.06)`,
          }}
        />
      </div>
    </div>
  );
};
