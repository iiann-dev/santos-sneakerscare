/**
 * Santos Sneakerscare - design tokens.
 *
 * Scope v2: the WORLD is monochrome (fotokopi / sablon distro), the SHOE PHOTO is the
 * original colour file and is never graded. One colour in the film: the shoe.
 */
import { Easing } from "remotion";

export const INK = "#0E0E0E"; // matches the mean of public/ground/ink-paper.jpg
export const V1 = "#262626";
export const V2 = "#555555";
export const V3 = "#8F8F8F";
export const V4 = "#D6D6D6";
export const V5 = "#EDEDED";
export const PAPER = "#E8E8E8"; // matches the mean of public/ground/copy-paper.jpg

export const W = 1080;
export const H = 1920;
export const FPS = 30;

/** Safe box, unified from the TikTok and Reels zones in the brief. */
export const SAFE = { x0: 60, x1: 940, y0: 250, y1: 1440 };

/** Type scale for 1080x1920 (brief section 8.5 + motionmaxxing 7-11% of height). */
export const TYPE = {
  display: 190,
  resultHeadline: 170,
  priceNumber: 220,
  priceRp: 96,
  priceKicker: 64,
  sticker: 72,
  caption: 64,
  handwritten: 96,
  floor: 44,
};

/** One easing family everywhere, per the brief. Snappy, no decorative wobble. */
export const EASE = {
  /** travel and reveals */
  move: Easing.bezier(0.5, 0, 0.2, 1),
  /** exits accelerate away */
  exit: Easing.bezier(0.4, 0, 1, 1),
  linear: Easing.linear,
};

/** Springs, named. Land decelerates: no bounce on anything that has weight. */
export const SPRING = {
  shoe: { damping: 11, stiffness: 160, mass: 0.8 },
  headline: { damping: 12, stiffness: 220, mass: 0.5 },
  sticker: { damping: 9, stiffness: 200, mass: 0.6 },
  logo: { damping: 13, stiffness: 140 },
  gentle: { damping: 14, stiffness: 160 },
  breath: { damping: 14, stiffness: 120, mass: 1 },
} as const;

export const FONT_STACK = {
  display: "'Archivo Black', system-ui, sans-serif",
  text: "'Inter', system-ui, sans-serif",
  hand: "'Permanent Marker', cursive",
};
