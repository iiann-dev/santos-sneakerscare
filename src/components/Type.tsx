import React from "react";
import { interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { INK, PAPER, SPRING, TYPE, V1, V5, FONT_STACK } from "../theme";

/** Stacked uppercase headlines that slam in and stay (brief 8.4 / motionmaxxing 11). */
export const Headline: React.FC<{
  lines: string[];
  at: number[];
  size?: number;
  colour?: string;
  x?: number;
  y?: number;
  width?: number;
  align?: "left" | "center";
}> = ({ lines, at, size = TYPE.display, colour = V5, x = 100, y = 420, width = 880, align = "left" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        fontFamily: FONT_STACK.display,
        fontSize: size,
        lineHeight: 0.92,
        letterSpacing: -2,
        textTransform: "uppercase",
        color: colour,
        textAlign: align,
      }}
    >
      {lines.map((line, i) => {
        const local = frame - (at[i] ?? 0);
        const p = spring({ frame: local, fps, config: SPRING.headline });
        const y0 = interpolate(p, [0, 1], [-46, 0]);
        const opacity = interpolate(local, [0, 2], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div key={line} style={{ transform: `translateY(${y0}px)`, opacity }}>
            {line}
          </div>
        );
      })}
    </div>
  );
};

/** The inverted-highlight device: white sticker, ink text, slightly rotated. */
export const Sticker: React.FC<{
  children: React.ReactNode;
  x: number;
  y: number;
  rotate?: number;
  size?: number;
  at?: number;
  tone?: "paper" | "ink";
  font?: "display" | "hand";
  padding?: string;
  maxWidth?: number;
}> = ({
  children,
  x,
  y,
  rotate = -3,
  size = TYPE.sticker,
  at = 0,
  tone = "paper",
  font = "display",
  padding = "18px 30px",
  maxWidth = 820,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at;
  const p = spring({ frame: local, fps, config: SPRING.sticker });
  const s = interpolate(p, [0, 1], [0.86, 1]);
  // a sticker that has not slapped in yet must NOT be on screen: spring() returns 0 for
  // negative frames, which is a visible 0.86 scale - the bug that put every sticker up
  // before the voice said the line
  const visible = local >= 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        maxWidth,
        transform: `rotate(${rotate}deg) scale(${s})`,
        backgroundColor: tone === "paper" ? PAPER : INK,
        color: tone === "paper" ? INK : PAPER,
        fontFamily: font === "hand" ? FONT_STACK.hand : FONT_STACK.display,
        fontSize: size,
        lineHeight: 1.05,
        padding,
        borderRadius: 8,
        transformOrigin: "left center",
        opacity: visible ? 1 : 0,
      }}
    >
      {children}
    </div>
  );
};

export const Caption: React.FC<{
  children: React.ReactNode;
  x?: number;
  y?: number;
  colour?: string;
  size?: number;
  width?: number;
  opacity?: number;
}> = ({ children, x = 140, y = 1300, colour = "#555555", size = TYPE.floor, width = 800, opacity = 1 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width,
      fontFamily: FONT_STACK.text,
      fontWeight: 600,
      fontSize: size,
      lineHeight: 1.25,
      color: colour,
      opacity,
    }}
  >
    {children}
  </div>
);

/** Underline that draws itself, ink on paper. */
export const Underline: React.FC<{ x: number; y: number; width: number; at: number; colour?: string }> = ({
  x,
  y,
  width,
  at,
  colour = INK,
}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame - at, [0, 6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: width * p,
        height: 14,
        backgroundColor: colour,
      }}
    />
  );
};

/** Price counter that steps per frame and lands on the round hero value. */
export const PriceCounter: React.FC<{
  at: number;
  end: number;
  x?: number;
  y?: number;
  colour?: string;
  size?: number;
}> = ({ at, end, x = 540, y = 660, colour = INK, size = TYPE.priceNumber }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - at;
  const value = Math.round(
    interpolate(frame, [at, end], [0, 30000], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const slam = spring({ frame: frame - end, fps, config: SPRING.headline });
  const s = interpolate(slam, [0, 1], [1.14, 1]);
  const shake = frame >= end && frame < end + 4 ? (frame % 2 === 0 ? -6 : 6) : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: y,
        width: 1080,
        textAlign: "center",
        transform: `scale(${s}) translateX(${shake}px)`,
        fontFamily: FONT_STACK.display,
        color: colour,
        opacity: local >= 0 ? 1 : 0,
      }}
    >
      <span style={{ fontSize: size * 0.44, verticalAlign: "28px" }}>Rp</span>
      <span style={{ fontSize: size }}>{value.toLocaleString("id-ID")}</span>
    </div>
  );
};
