"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { squigglePath } from "@/components/ui/squiggle";
import styles from "./styles.module.css";

const STROKE = 0.75;
const HEIGHT = 6;

export function Divider() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={styles.divider} aria-hidden="true">
      {width > STROKE * 2 ? (
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
          <path d={squigglePath(width, STROKE)} strokeWidth={STROKE} />
        </svg>
      ) : null}
    </div>
  );
}
