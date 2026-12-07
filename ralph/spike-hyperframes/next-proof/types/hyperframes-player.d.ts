// @hyperframes/player ships the element class but no JSX typing; this adds it.
import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { HyperframesPlayer } from "@hyperframes/player";

type HyperframesPlayerAttributes = {
  src?: string;
  srcdoc?: string;
  type?: string;
  poster?: string;
  width?: number;
  height?: number;
  controls?: boolean;
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  volume?: number;
  "playback-rate"?: number;
  "range-start"?: number;
  "range-end"?: number;
  "sandbox-origin"?: "opaque";
  "runtime-src"?: string;
  "assets-loading-ui"?: "player" | "none";
  "disable-click-to-play"?: boolean;
  "disable-fullscreen"?: boolean;
  "low-power-idle"?: boolean;
  "audio-locked"?: boolean;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "hyperframes-player": DetailedHTMLProps<HTMLAttributes<HyperframesPlayer>, HyperframesPlayer> &
        HyperframesPlayerAttributes;
    }
  }
}
