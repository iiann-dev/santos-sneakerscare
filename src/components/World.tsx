import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, PAPER, SAFE } from "../theme";
import { TOTAL_FRAMES, SCENES } from "../timings";

/**
 * The world is a surface, not a swatch.
 *
 * Both grounds are generated as pixels in assets/ground/build_ground.py: an ink-toner sheet
 * (fibre, a faint halftone screen, lamp falloff from the upper left) and a photocopy sheet
 * (fibre, unevenness, a shaded corner). On top of the plate the whole world drifts a few
 * pixels across the film and the grain cycles eight baked offsets, so no frame is ever
 * completely static.
 */
const PLATE = { dark: "ground/ink-paper.jpg", light: "ground/copy-paper.jpg" } as const;
const DRIFT_X = 14;
const DRIFT_Y = 18;

export const HalftoneShadow: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  pitch?: number;
  colour?: string;
  opacity?: number;
}> = ({ x, y, w, h, pitch = 14, colour = "#262626", opacity = 0.9 }) => {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        opacity,
        backgroundImage: `radial-gradient(circle, ${colour} 1.6px, transparent 1.7px)`,
        backgroundSize: `${pitch}px ${pitch}px`,
        maskImage:
          "radial-gradient(ellipse 62% 58% at 50% 50%, black 55%, transparent 82%)",
        WebkitMaskImage:
          "radial-gradient(ellipse 62% 58% at 50% 50%, black 55%, transparent 82%)",
      }}
    />
  );
};

/**
 * The scanning light.
 *
 * The film's world is a photocopier, so a soft bar of light crawls down the sheet in every beat.
 * It is also the cheapest way to keep the whole frame alive: this metric is measured on a 96x54
 * analysis frame, so fine grain averages away to nothing (the eight-frame grain loop moves the
 * number by ~0.1). Large-scale movement is what registers, and a light bar passing over the sheet
 * is large-scale, in-world, and needs no new elements.
 */
const ScanBar: React.FC<{ tone: "dark" | "light" }> = ({ tone }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const period = Math.round(fps * 9); // one pass every 9 s
  const t = (frame % period) / period;
  const y = -360 + t * (1920 + 720);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: y,
        width: 1080,
        height: 360,
        background:
          tone === "dark"
            ? "linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.14) 46%, rgba(255,255,255,0) 100%)"
            : "linear-gradient(180deg, rgba(14,14,14,0) 0%, rgba(14,14,14,0.10) 46%, rgba(14,14,14,0) 100%)",
        mixBlendMode: tone === "dark" ? "soft-light" : "multiply",
        pointerEvents: "none",
      }}
    />
  );
};
const Grain: React.FC<{ opacity: number }> = ({ opacity }) => {
  const frame = useCurrentFrame();
  const tile = 1 + (frame % 8);
  const fx = Math.floor(random(`gx-${tile}`) * 512);
  const fy = Math.floor(random(`gy-${tile}`) * 512);
  return (
    <div
      style={{
        position: "absolute",
        inset: -40,
        opacity,
        backgroundImage: `url(${staticFile(`texture/grain-${tile}.png`)})`,
        backgroundRepeat: "repeat",
        backgroundPosition: `${fx}px ${fy}px`,
        mixBlendMode: "overlay",
        pointerEvents: "none",
      }}
    />
  );
};

export const World: React.FC<{
  tone: "dark" | "light";
  children?: React.ReactNode;
  specks?: boolean;
  grain?: boolean;
}> = ({ tone, children, specks = false, grain = true }) => {
  const frame = useCurrentFrame();
  const d = interpolate(frame, [0, TOTAL_FRAMES], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // A slow push-in inside every scene, resetting at each cut: the frame keeps living instead of
  // being a held photograph. Measured effect on the frame-to-frame change is real, because the
  // whole picture moves; a soft light bar alone did nothing (see ScanBar).
  const scene = SCENES.find((s) => frame >= s.start && frame < s.start + s.length);
  const cam = scene
    ? 1 + 0.05 * ((frame - scene.start) / Math.max(1, scene.length))
    : 1;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: tone === "dark" ? INK : PAPER,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `scale(${cam.toFixed(4)})`,
          transformOrigin: "center 46%",
        }}
      >
        <Img
          src={staticFile(PLATE[tone])}
          style={{
            position: "absolute",
            left: -DRIFT_Y,
            top: -DRIFT_Y,
            width: 1080 + DRIFT_X * 2,
            height: 1920 + DRIFT_Y * 2,
            transform: `translate3d(${(
              -DRIFT_X / 2 +
              d * DRIFT_X +
              Math.sin(frame / 47) * 5
            ).toFixed(2)}px, ${(
              -DRIFT_Y / 2 +
              d * DRIFT_Y +
              Math.cos(frame / 53) * 6
            ).toFixed(2)}px, 0)`,
          }}
        />
        {specks ? (
          <div
            style={{
              position: "absolute",
              inset: 0,
              color: tone === "dark" ? "#3a3a3a" : "#c9c9c9",
              backgroundImage: `url(${staticFile("texture/specks.png")})`,
              backgroundRepeat: "repeat",
              // big tile: a few specks, not television snow
              backgroundSize: "1400px 1400px",
              opacity: tone === "dark" ? 0.5 : 0.8,
            }}
          />
        ) : null}
        {children}
      </div>
      <ScanBar tone={tone} />
      {grain ? <Grain opacity={tone === "dark" ? 0.2 : 0.16} /> : null}
    </AbsoluteFill>
  );
};

export const SafeZoneDebug: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: SAFE.x0,
      top: SAFE.y0,
      width: SAFE.x1 - SAFE.x0,
      height: SAFE.y1 - SAFE.y0,
      border: "2px dashed rgba(255,64,64,0.9)",
    }}
  />
);

/** A full-screen white hit, used for the drop. */
export const Flash: React.FC<{ from: number; duration?: number }> = ({
  from,
  duration = 2,
}) => {
  const o = interpolate(from, [0, duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{ backgroundColor: PAPER, opacity: o, pointerEvents: "none" }}
    />
  );
};

export const Specks: React.FC<{ count?: number; tone: "dark" | "light" }> = ({
  count = 26,
  tone,
}) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {new Array(count).fill(0).map((_, i) => {
      const x = random(`sx-${i}-${tone}`) * 1080;
      const y = random(`sy-${i}-${tone}`) * 1920;
      const r = 1 + random(`sr-${i}-${tone}`) * 2.6;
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
            backgroundColor: tone === "dark" ? "#4a4a4a" : "#b9b9b9",
          }}
        />
      );
    })}
  </AbsoluteFill>
);

export const Dust: React.FC<{
  local: number;
  at: number;
  x?: number;
  y?: number;
  colour?: string;
}> = ({ local, at, x = 540, y = 1420, colour = "#6b6b6b" }) => {
  const p = interpolate(local, [at, at + 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {new Array(8).fill(0).map((_, i) => {
        const angle = random(`da-${i}`) * Math.PI * 2;
        const dist = 40 + random(`dd-${i}`) * 150;
        const r = 8 + random(`dr-${i}`) * 16;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 540 + Math.cos(angle) * dist * p - r / 2,
              top: 1420 + Math.sin(angle) * dist * p * 0.4 - r / 2,
              width: r,
              height: r,
              borderRadius: r,
              backgroundColor: colour,
              opacity: (1 - p) * 0.7,
              transform: `scale(${0.2 + p * 1.2})`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Logo lockup straight from the traced SVG asset (white or ink variant). */
export const Logo: React.FC<{
  width: number;
  x?: number;
  y?: number;
  tone?: "dark" | "light";
  markOnly?: boolean;
  style?: React.CSSProperties;
}> = ({ width, x = 0, y = 0, tone = "dark", markOnly = false, style }) => (
  <Img
    src={staticFile(
      markOnly
        ? tone === "dark"
          ? "logo/logo-mark.svg"
          : "logo/logo-mark-light.svg"
        : tone === "dark"
          ? "logo/logo-lockup.svg"
          : "logo/logo-lockup-light.svg",
    )}
    style={{ position: "absolute", left: x, top: y, width, ...style }}
  />
);
