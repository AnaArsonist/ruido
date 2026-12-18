"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { play, setEnabled as applyEnabled, setVolume as applyVolume } from "@anaarsonist/ruido";
import { useSoundSettings } from "./sound-settings";
import { VolumeIcon, type Level } from "./volume-icon";
import styles from "./volume.module.css";

const NOTCHES = 10;
const NOTCH_GAP_MS = 30;

function notchOf(level: number): number {
  return Math.round(level * NOTCHES);
}

function levelOf(level: number): Level {
  if (level <= 0) return "off";
  if (level < 0.34) return "minimum";
  if (level < 0.67) return "half";
  return "full";
}
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

export function Volume() {
  const { volume, setVolume, enabled, setEnabled } = useSoundSettings();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const level = enabled ? volume : 0;
  const icon = levelOf(level);
  const open = hovered || focused || dragging;
  const lastNotch = useRef({ notch: notchOf(level), at: 0 });

  const change = (next: number) => {
    setVolume(next);
    setEnabled(next > 0);
    const notch = notchOf(next);
    const now = performance.now();
    if (notch === lastNotch.current.notch || now - lastNotch.current.at < NOTCH_GAP_MS) return;
    lastNotch.current = { notch, at: now };
    if (notch === 0) return;
    applyVolume(next);
    applyEnabled(true);
    play("select", { emphasis: "subtle", pitch: (notch - NOTCHES / 2) * 1.2 });
  };

  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging]);

  return (
    <motion.div
      className={styles.dock}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <AnimatePresence initial={false}>
        {open ? (
          <motion.label
            className={styles.slider}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 116, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={SPRING}
          >
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={level}
              aria-label="Volume"
              aria-valuetext={`${Math.round(level * 100)}%`}
              className={styles.input}
              onPointerDown={() => setDragging(true)}
              onChange={(event) => change(Number(event.target.value))}
            />
            <span className={styles.track} data-active={dragging || undefined}>
              <motion.span
                className={styles.fill}
                initial={false}
                animate={{ width: `${level * 100}%` }}
                transition={dragging ? { duration: 0 } : SPRING}
              />
              <motion.span
                className={styles.thumb}
                initial={false}
                animate={{ left: `${level * 100}%`, scale: dragging ? 1.25 : 1 }}
                transition={dragging ? { left: { duration: 0 }, scale: SPRING } : SPRING}
              />
            </span>
          </motion.label>
        ) : null}
      </AnimatePresence>
      <motion.button
        type="button"
        className={styles.mute}
        aria-label={enabled ? "Mute sounds" : "Unmute sounds"}
        aria-pressed={!enabled}
        data-ruido="toggle"
        whileTap={{ scale: 0.9 }}
        transition={SPRING}
        onClick={() => {
          if (!enabled && volume === 0) setVolume(0.8);
          setEnabled(!enabled);
        }}
      >
        <VolumeIcon level={icon} className={styles.icon} />
      </motion.button>
    </motion.div>
  );
}
