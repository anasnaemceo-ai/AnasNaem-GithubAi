import { Composition } from "remotion";
import { Main } from "./Main";
import cues from "./cues.json";

export const Root = () => (
  <Composition
    id="Main"
    component={Main}
    durationInFrames={Math.round(cues.totalDur * cues.fps)}
    fps={cues.fps}
    width={1080}
    height={1920}
  />
);
