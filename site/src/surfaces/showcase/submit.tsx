"use client";

import { useRef } from "react";
import { Squiggle } from "@/components/ui/squiggle";
import { AUTHOR } from "@/content/site";
import { useSize } from "./use-size";
import styles from "./styles.module.css";

const INSET = 1;
const RADIUS = 11;
const DASH = 8;
const GAP = 7;

export function Submit() {
  const outline = useRef<SVGSVGElement>(null);
  const { width, height } = useSize(outline);
  const straight = 2 * (width + height - 4 * INSET - 4 * RADIUS);
  const dashes = Math.round((straight + 2 * Math.PI * RADIUS) / (DASH + GAP));

  return (
    <li className={styles.item}>
      <a
        href={AUTHOR.url}
        className={styles.submit}
        target="_blank"
        rel="noreferrer"
        data-ruido="tap"
        data-ruido-emphasis="subtle"
      >
        <svg ref={outline} className={styles.outline} aria-hidden="true">
          <rect
            x={INSET}
            y={INSET}
            rx={RADIUS}
            strokeDasharray={`${DASH} ${GAP}`}
            pathLength={width > 0 ? dashes * (DASH + GAP) : undefined}
          />
        </svg>
        <span>Using ruido?</span>
        <Squiggle>Send me a clip</Squiggle>
      </a>
    </li>
  );
}
