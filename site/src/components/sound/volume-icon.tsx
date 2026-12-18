"use client";

import { motion } from "motion/react";

export type Level = "off" | "minimum" | "half" | "full";

const BODY =
  "M10.6 3.3C11.589 2.558 13 3.264 13 4.5V19.5C13 20.736 11.589 21.442 10.6 20.7L5.933 17.2C5.76 17.07 5.55 17 5.333 17H4C2.343 17 1 15.657 1 14V10C1 8.343 2.343 7 4 7H5.333C5.55 7 5.76 6.93 5.933 6.8L10.6 3.3Z";
const INNER = {
  wide: "M15.889 8.111A5.5 5.5 0 0 1 15.889 15.889",
  narrow: "M15.464 10A4 4 0 0 1 15.464 14",
};
const OUTER = "M19.071 4.929A10 10 0 0 1 19.071 19.071";
const CROSS = ["M17.257 10L21.5 14.243", "M21.5 10L17.257 14.243"];

const DRAW = { type: "spring", stiffness: 320, damping: 30 } as const;
const STROKE = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" } as const;

function shown(visible: boolean, delay = 0) {
  return {
    pathLength: visible ? 1 : 0,
    opacity: visible ? 1 : 0,
    transition: { ...DRAW, delay: visible ? delay : 0, opacity: { duration: 0.12, delay: visible ? delay : 0.08 } },
  };
}

export function VolumeIcon({ level, className }: { level: Level; className?: string }) {
  const off = level === "off";

  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d={BODY} fill="currentColor" />
      <motion.path
        {...STROKE}
        initial={false}
        animate={{ d: level === "minimum" ? INNER.narrow : INNER.wide, ...shown(!off) }}
      />
      <motion.path {...STROKE} d={OUTER} initial={false} animate={shown(level === "full", 0.05)} />
      {CROSS.map((d, index) => (
        <motion.path key={d} {...STROKE} d={d} initial={false} animate={shown(off, 0.06 + index * 0.06)} />
      ))}
    </svg>
  );
}
