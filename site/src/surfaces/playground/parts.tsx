"use client";

import { motion } from "motion/react";
import { useRef, type CSSProperties, type RefObject } from "react";
import { PART_SPECS, type PartKind, type PartSpec } from "./model";
import { timeAt } from "./timeline";
import styles from "./styles.module.css";

interface PartsProps {
  lanes: RefObject<HTMLDivElement | null>;
  span: number;
  onAdd: (kind: PartKind, offset?: number) => void;
  onHover: (time: number | null) => void;
}

const LIFT = { type: "spring", stiffness: 500, damping: 30 } as const;
const RETURN = { bounceStiffness: 700, bounceDamping: 50 };

function Chip({ spec, lanes, span, onAdd, onHover }: { spec: PartSpec } & PartsProps) {
  const dragged = useRef(false);
  const over = useRef<number | null>(null);

  const locate = (point: { x: number; y: number }): number | null => {
    const element = lanes.current;
    if (!element) return null;
    const box = element.getBoundingClientRect();
    const x = point.x - window.scrollX;
    const y = point.y - window.scrollY;
    if (x < box.left || x > box.right || y < box.top - 12 || y > box.bottom + 24) return null;
    return Math.min(span, timeAt(element, x, span));
  };

  return (
    <motion.button
      type="button"
      className={styles.chip}
      style={{ "--hue": spec.hue } as CSSProperties}
      title={`${spec.hint}. Click to add at the start, or drag onto the timeline.`}
      aria-label={`Add ${spec.kind}`}
      drag
      dragSnapToOrigin
      dragMomentum={false}
      dragTransition={RETURN}
      whileDrag={{ scale: 1.08, zIndex: 30 }}
      whileTap={{ scale: 0.95 }}
      transition={LIFT}
      onPointerDown={() => {
        dragged.current = false;
      }}
      onDragStart={() => {
        dragged.current = true;
        over.current = null;
      }}
      onDrag={(_, info) => {
        const time = locate(info.point);
        if (time === over.current) return;
        over.current = time;
        onHover(time);
      }}
      onDragEnd={(_, info) => {
        const time = locate(info.point);
        over.current = null;
        onHover(null);
        if (time !== null) onAdd(spec.kind, time);
      }}
      onClick={(event) => {
        if (dragged.current && event.detail !== 0) return;
        onAdd(spec.kind);
      }}
    >
      {spec.kind}
    </motion.button>
  );
}

export function Parts(props: PartsProps) {
  return (
    <div className={styles.parts} role="group" aria-label="Parts">
      {PART_SPECS.map((spec) => (
        <Chip key={spec.kind} spec={spec} {...props} />
      ))}
    </div>
  );
}
