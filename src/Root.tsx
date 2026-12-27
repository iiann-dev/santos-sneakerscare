import React from "react";
import { Composition, Still } from "remotion";
import { Ad30 } from "./Ad30";
import { B1Hook } from "./scenes/Scenes";
import { BrushReveal } from "./components/Shoe";
import { World } from "./components/World";
import { TOTAL_FRAMES } from "./timings";
import { H, W } from "./theme";
import "./fonts";

/** Reveal mechanism in isolation: at fixedFrame=75 every stroke is finished. */
const DebugBrush: React.FC<{ fixedFrame?: number }> = ({ fixedFrame = 75 }) => (
  <World tone="dark" specks={false} grain={false}>
    <BrushReveal
      place={{ x: 70, y: 600, width: 940 }}
      tone="dark"
      starts={[15, 30, 45, 60, 75]}
      frameOverride={fixedFrame}
    />
  </World>
);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Santos-30"
        component={Ad30}
        durationInFrames={TOTAL_FRAMES}
        fps={30}
        width={W}
        height={H}
        defaultProps={{ hook: "A" as const, captions: "minimal" as const }}
      />
      <Still
        id="Santos-Thumb"
        component={B1Hook}
        width={W}
        height={H}
        defaultProps={{ hook: "A" as const }}
      />
      {/* debug: the reveal mechanism at a fixed frame, no timing involved */}
      <Still
        id="Debug-Brush"
        component={DebugBrush}
        width={W}
        height={H}
      />
    </>
  );
};
