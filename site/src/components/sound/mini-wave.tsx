"use client";

import { stagger, useAnimate } from "motion/react";
import { useEffect, useRef } from "react";
import styles from "./mini-wave.module.css";

const BARS: [number, number, number][] = [
  [4, 10, 14],
  [8, 4, 20],
  [12, 8, 16],
  [16, 6, 18],
  [20, 10, 14],
];

export function MiniWave({ playing }: { playing: number }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const element = svg.current;
    if (playing === 0 || !element) return;
    const bounce = animate(
      "path",
      { scaleY: [1, 0.45, 1.2, 1] },
      { duration: 0.55, ease: "easeInOut", delay: stagger(0.05) },
    );
    element.dataset.lit = "";
    const off = setTimeout(() => delete element.dataset.lit, 520);
    return () => {
      bounce.stop();
      clearTimeout(off);
    };
  }, [playing, animate]);

  return (
    <span ref={scope} className={styles.box}>
      <svg ref={svg} className={styles.wave} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {BARS.map(([x, top, bottom]) => (
        <path key={x} d={`M${x} ${top}V${bottom}`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ))}
      </svg>
    </span>
  );
}
