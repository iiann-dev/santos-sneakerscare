import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { fade } from "@remotion/transitions/fade";
import { B1Hook, B2Pain, B3Turn, B4Money, B5Result, B6Price, B7Local, B8Cta } from "./scenes/Scenes";
import { SFX, SFX_SCALE, VO_GAIN, musicGain } from "./audio";
import { SCENES } from "./timings";
import "./fonts";

export type AdProps = { hook: "A" | "B" | "C" };

const len = (id: string) => SCENES.find((s) => s.id === id)!.length;
const trans = (id: string) => SCENES.find((s) => s.id === id)!.transitionOutFrames;

/** Music bed, ducked under the voice by the measured VO activity. */
const MusicBed: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return <Audio src={staticFile("audio/music-30.wav")} volume={() => musicGain(frame / fps)} />;
};

const Bed: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <>
      <Audio src={staticFile("audio/vo.mp3")} volume={VO_GAIN} />
      <MusicBed />
      {SFX.map((hit) => (
        <Sequence key={hit.file} from={Math.round(hit.t * fps)} durationInFrames={Math.round(3 * fps)}>
          <Audio src={staticFile(`audio/sfx/${hit.file}`)} volume={hit.gain * SFX_SCALE} />
        </Sequence>
      ))}
    </>
  );
};

export const Ad30: React.FC<AdProps> = ({ hook }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0A0A0A" }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={len("B1")}>
          <B1Hook hook={hook} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          // the transition belongs to the scene that PRECEDES it: use that scene's
          // transitionOutFrames, not the next scene's
          timing={linearTiming({ durationInFrames: trans("B1") })}
        />
        <TransitionSeries.Sequence durationInFrames={len("B2")}>
          <B2Pain />
        </TransitionSeries.Sequence>
        <TransitionSeries.Sequence durationInFrames={len("B3")}>
          <B3Turn />
        </TransitionSeries.Sequence>
        <TransitionSeries.Sequence durationInFrames={len("B4")}>
          <B4Money />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-left" })}
          timing={linearTiming({ durationInFrames: trans("B4") })}
        />
        <TransitionSeries.Sequence durationInFrames={len("B5")}>
          <B5Result />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: trans("B5") })}
        />
        <TransitionSeries.Sequence durationInFrames={len("B6")}>
          <B6Price />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={fade()}
          timing={linearTiming({ durationInFrames: trans("B6") })}
        />
        <TransitionSeries.Sequence durationInFrames={len("B7")}>
          <B7Local />
        </TransitionSeries.Sequence>
        <TransitionSeries.Sequence durationInFrames={len("B8")}>
          <B8Cta />
        </TransitionSeries.Sequence>
      </TransitionSeries>
      <Bed />
    </AbsoluteFill>
  );
};
