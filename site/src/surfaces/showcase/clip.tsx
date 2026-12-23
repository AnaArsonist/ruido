"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useSoundSettings } from "@/components/sound/sound-settings";
import type { ShowcaseEntry } from "@/content/showcase";
import { useSize } from "./use-size";
import styles from "./styles.module.css";

const AUTOPLAY = "(hover: none) and (prefers-reduced-motion: no-preference)";
const INSET = 1;
const RADIUS = 11;

function track(width: number, height: number): string {
  const right = width - INSET;
  const bottom = height - INSET;
  const bend = `A${RADIUS} ${RADIUS} 0 0 0`;
  return [
    `M${INSET} ${bottom - RADIUS}`,
    `${bend} ${INSET + RADIUS} ${bottom}`,
    `H${right - RADIUS}`,
    `${bend} ${right} ${bottom - RADIUS}`,
  ].join(" ");
}

interface ClipProps {
  entry: ShowcaseEntry;
  active: boolean;
  onPlay: () => void;
  onStop: () => void;
}

export function Clip({ entry, active, onPlay, onStop }: ClipProps) {
  const { volume, enabled } = useSoundSettings();
  const video = useRef<HTMLVideoElement>(null);
  const progress = useRef<SVGPathElement>(null);
  const { width, height } = useSize(video);
  const [inView, setInView] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const level = enabled ? volume : 0;
  const waiting = active && blocked;
  const playing = active || inView;

  useEffect(() => {
    if (video.current) video.current.volume = level;
  }, [level]);

  useEffect(() => {
    const element = video.current;
    if (!element || !window.matchMedia(AUTOPLAY).matches) return;
    const observer = new IntersectionObserver(([change]) => setInView(change?.isIntersecting ?? false), {
      threshold: 0.6,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = video.current;
    const bar = progress.current;
    if (!playing || !element || !bar) return;
    let current = true;
    element.muted = !active;
    element.play().then(
      () => {
        if (current) setBlocked(false);
      },
      (problem: unknown) => {
        if (!current || !(problem instanceof DOMException) || problem.name !== "NotAllowedError") return;
        element.muted = true;
        setBlocked(true);
        element.play().catch(() => {});
      },
    );
    let frame = requestAnimationFrame(function draw() {
      bar.style.strokeDasharray = `${element.duration ? element.currentTime / element.duration : 0} 2`;
      frame = requestAnimationFrame(draw);
    });
    return () => {
      current = false;
      cancelAnimationFrame(frame);
      element.pause();
    };
  }, [active, playing]);

  useEffect(() => {
    if (!waiting) return;
    const unmute = () => {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      if (video.current) video.current.muted = false;
      setBlocked(false);
    };
    document.addEventListener("click", unmute);
    document.addEventListener("keydown", unmute);
    return () => {
      document.removeEventListener("click", unmute);
      document.removeEventListener("keydown", unmute);
    };
  }, [waiting]);

  const hover = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && !active) onPlay();
  };

  return (
    <li
      className={styles.clip}
      data-active={playing || undefined}
      onPointerEnter={hover}
      onPointerMove={hover}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") onStop();
      }}
    >
      <video ref={video} src={entry.video} poster={entry.poster} preload="metadata" loop playsInline />
      <div className={styles.blur} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <a
        href={entry.site}
        className={styles.site}
        target="_blank"
        rel="noreferrer"
        data-ruido="tap"
        data-ruido-emphasis="subtle"
      >
        <span>{entry.name}</span>
      </a>
      <a
        href={`https://x.com/${entry.handle}`}
        className={styles.handle}
        target="_blank"
        rel="noreferrer"
        data-ruido="tap"
        data-ruido-emphasis="subtle"
      >
        {entry.avatar ? <Image src={entry.avatar} width={20} height={20} alt="" /> : null}
        <span>@{entry.handle}</span>
      </a>
      <svg className={styles.progress} aria-hidden="true">
        <path ref={progress} d={width > 0 ? track(width, height) : undefined} pathLength={1} />
      </svg>
    </li>
  );
}
