"use client";

import { useEffect, useRef, useState } from "react";
// Type-only: erased at build time, so the server never evaluates the package.
import type { HyperframesPlayer as PlayerElement } from "@hyperframes/player";

type Props = {
  /** Same-origin URL of the composition document. */
  src: string;
  poster?: string;
  width?: number;
  height?: number;
  loop?: boolean;
  autoplay?: boolean;
  /** When set, the page's scroll through this element drives the time and autoplay is off. */
  scrollTrack?: React.RefObject<HTMLElement | null>;
  className?: string;
};

export function HyperframesPlayer({
  src,
  poster,
  width = 1920,
  height = 1080,
  loop = true,
  autoplay = true,
  scrollTrack,
  className,
}: Props) {
  const ref = useRef<PlayerElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  // The package defines a custom element at import time (`class … extends HTMLElement`), which
  // throws under Node. A client component is still rendered on the server, so the import has to
  // happen in an effect, never at the top of the module.
  useEffect(() => {
    void import("@hyperframes/player");
  }, []);

  useEffect(() => {
    const player = ref.current;
    if (!player) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onReady = () => {
      setStatus("ready");
      if (scrollTrack) player.pause();
      else if (autoplay && !reduced) player.play();
    };
    const onError = () => setStatus("error");
    player.addEventListener("ready", onReady);
    player.addEventListener("error", onError);
    // The element may have become ready between upgrade and this effect.
    if (player.ready) onReady();
    return () => {
      player.removeEventListener("ready", onReady);
      player.removeEventListener("error", onError);
    };
  }, [autoplay, scrollTrack]);

  // Scroll-linked time: one seek per painted frame.
  useEffect(() => {
    const track = scrollTrack?.current;
    const player = ref.current;
    if (!track || !player) return;
    let queued = false;
    const apply = () => {
      queued = false;
      if (!player.ready) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const progress = span <= 0 ? 0 : Math.min(1, Math.max(0, -rect.top / span));
      player.seek(progress * Math.max(0, player.duration - 1 / 30));
    };
    const onScroll = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(apply);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    player.addEventListener("ready", apply);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      player.removeEventListener("ready", apply);
    };
  }, [scrollTrack]);

  return (
    <hyperframes-player
      ref={ref}
      className={className}
      data-status={status}
      src={src}
      poster={poster}
      width={width}
      height={height}
      muted
      loop={loop}
      style={{ display: "block", width: "100%", aspectRatio: `${width} / ${height}`, background: "#000" }}
    />
  );
}
