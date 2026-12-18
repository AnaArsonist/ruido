"use client";

import { motion } from "motion/react";
import { useRef, type RefObject } from "react";
import { PARTS, type Kind, type Part } from "./palette";
import styles from "./styles.module.css";

export interface DragState {
  part: Part | null;
  over: boolean;
}

interface PaletteProps {
  target: RefObject<HTMLElement | null>;
  onAdd: (part: Part) => void;
  onDrag: (state: DragState) => void;
}

const GROUPS: { kind: Kind; label: string }[] = [
  { kind: "layers", label: "Layers" },
  { kind: "effects", label: "Effects" },
];

const LIFT = { type: "spring", stiffness: 500, damping: 30 } as const;

function Chip({ part, target, onAdd, onDrag }: { part: Part } & PaletteProps) {
  const dragged = useRef(false);
  const over = useRef(false);

  const inside = (point: { x: number; y: number }) => {
    const box = target.current?.getBoundingClientRect();
    if (!box) return false;
    const x = point.x - window.scrollX;
    const y = point.y - window.scrollY;
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };

  return (
    <motion.button
      type="button"
      className={styles.chip}
      aria-label={`Add ${part.name}`}
      drag
      dragSnapToOrigin
      dragMomentum={false}
      whileDrag={{ scale: 1.1, zIndex: 20 }}
      whileTap={{ scale: 0.95 }}
      transition={LIFT}
      onPointerDown={() => {
        dragged.current = false;
      }}
      onDragStart={() => {
        dragged.current = true;
        over.current = false;
        onDrag({ part, over: false });
      }}
      onDrag={(_, info) => {
        const now = inside(info.point);
        if (now === over.current) return;
        over.current = now;
        onDrag({ part, over: now });
      }}
      onDragEnd={(_, info) => {
        if (inside(info.point)) onAdd(part);
        over.current = false;
        onDrag({ part: null, over: false });
      }}
      onClick={() => {
        if (dragged.current) return;
        onAdd(part);
      }}
    >
      {part.name}
    </motion.button>
  );
}

export function Palette(props: PaletteProps) {
  return (
    <div className={styles.palette}>
      {GROUPS.map((group) => (
        <div key={group.kind} className={styles.paletteRow}>
          <span className={styles.paletteLabel}>{group.label}</span>
          <div className={styles.chips}>
            {PARTS.filter((part) => part.kind === group.kind).map((part) => (
              <Chip key={part.name} part={part} {...props} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
