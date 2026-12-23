"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const BUTTON =
  "flex size-11 items-center justify-center rounded-full border-2 border-background bg-band text-band-foreground transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The product film, floating on two loose sheets of paper. Phones get a portrait cut. */
export default function HeroVideo() {
  const t = useTranslations("hero.video");
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  // Played from here instead of autoPlay, so people who prefer reduced motion get the still until they press play.
  useEffect(() => {
    if (!video.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    video.current.muted = true;
    // A browser may refuse to autoplay. The still and the play button stay.
    video.current.play().catch(() => {});
  }, []);

  const togglePlay = () => (playing ? video.current?.pause() : video.current?.play());
  const toggleSound = () => {
    if (video.current) video.current.muted = !muted;
  };

  return (
    <div data-paused={!playing || undefined} className="hero-scene relative mx-auto w-full max-w-[340px] sm:max-w-[720px] lg:max-w-none">
      <div aria-hidden="true" className="hero-shadow" />
      <div className="hero-tilt">
        <div aria-hidden="true" className="hero-sheet hero-sheet-back" />
        <div aria-hidden="true" className="hero-sheet hero-sheet-front" />
        <div className="hero-float relative aspect-[36/59] overflow-hidden rounded-2xl bg-band sm:aspect-video">
          {/* The still sits under the video, because a poster cannot change with the screen width. */}
          <picture>
            <source media="(max-width: 639px)" srcSet="/demo/poster-mobile.webp" />
            <img src="/demo/poster.webp" alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
          </picture>
          <video
            ref={video}
            aria-label={t("label")}
            className="absolute inset-0 size-full object-cover"
            loop
            muted
            playsInline
            preload="none"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
          >
            <source media="(max-width: 639px)" src="/demo/demo-mobile.mp4" type="video/mp4" />
            <source src="/demo/demo.mp4" type="video/mp4" />
          </video>
        </div>
      </div>
      {/* The controls stay outside the floating layer, so they hold still under the pointer. */}
      <div className="absolute -bottom-5 right-4 flex gap-2">
        <button type="button" className={BUTTON} aria-label={t(muted ? "soundOn" : "soundOff")} onClick={toggleSound}>
          {muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
        </button>
        <button type="button" className={BUTTON} aria-label={t(playing ? "pause" : "play")} onClick={togglePlay}>
          {playing ? <Pause aria-hidden="true" className="size-5" /> : <Play aria-hidden="true" className="size-5" />}
        </button>
      </div>
    </div>
  );
}
