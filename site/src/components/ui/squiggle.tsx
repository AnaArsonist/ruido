"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./squiggle.module.css";

const STROKE = 2;
const PERIOD = 7;
const AMPLITUDE = 1.4;
const HEIGHT = 6;

export function squigglePath(width: number, stroke = STROKE): string {
  const start = stroke / 2;
  const end = width - stroke / 2;
  const halves = Math.max(2, Math.round((end - start) / (PERIOD / 2)));
  const half = (end - start) / halves;
  const middle = HEIGHT / 2;
  let path = `M${start} ${middle} q${half / 2} ${-AMPLITUDE * 2} ${half} 0`;
  for (let i = 1; i < halves; i++) path += ` t${half} 0`;
  return path;
}

export function Squiggle({ children }: { children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={box} className={styles.squiggle}>
      {children}
      {width > STROKE * 2 ? (
        <svg className={styles.line} width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          <path className={styles.base} d={squigglePath(width)} strokeWidth={STROKE} />
          <path className={styles.paint} d={squigglePath(width)} strokeWidth={STROKE} pathLength={1} />
        </svg>
      ) : null}
    </span>
  );
}
