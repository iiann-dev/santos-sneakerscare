/**
 * Caption policy, driven by a composition prop so the same build can be previewed or
 * rendered with different caption densities.
 *
 * Why a mode and not a delete: a caption that repeats the kinetic type already on screen
 * makes the viewer read the same line twice, which is what "the small text is distracting"
 * actually is. But a line with no other carrier still has to be readable for sound-off
 * viewers, so the honest rule is: show the caption only when nothing else says it.
 *
 *   full    - every VO line, as the direction pack originally asked
 *   minimal - only lines no sticker or headline already carries (default)
 *   off     - no VO captions at all; qualification footnotes still render
 */
import React, { createContext, useContext } from "react";

export type CaptionMode = "full" | "minimal" | "off";

const CaptionModeContext = createContext<CaptionMode>("minimal");

export const CaptionModeProvider: React.FC<{ mode: CaptionMode; children: React.ReactNode }> = ({
  mode,
  children,
}) => <CaptionModeContext.Provider value={mode}>{children}</CaptionModeContext.Provider>;

export const useCaptionMode = (): CaptionMode => useContext(CaptionModeContext);

/** Should this VO caption be drawn, given whether other type already carries the line? */
export const captionVisible = (mode: CaptionMode, carriedByType: boolean): boolean => {
  if (mode === "full") return true;
  if (mode === "off") return false;
  return !carriedByType;
};
