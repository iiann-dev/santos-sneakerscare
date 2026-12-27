import { Config } from "@remotion/cli/config";

// Determinism first: same frame in, same pixels out.
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer("angle");
Config.setConcurrency(2);
// Draft renders run at half size for iteration; the final render overrides with --crf 18.
