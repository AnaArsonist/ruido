"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { useId, useState } from "react";
import styles from "./tabs.module.css";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon?: { src: string; width: number; height: number };
}

interface TabsProps<T extends string> {
  label: string;
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: "text" | "pill";
  size?: "small" | "large";
  quiet?: boolean;
  sound?: boolean;
}

const SLIDE = { type: "spring", stiffness: 520, damping: 40 } as const;

export function Tabs<T extends string>({ label, items, value, onChange, variant = "text", size = "small", quiet = true, sound = true }: TabsProps<T>) {
  const id = useId();
  const [hovered, setHovered] = useState<T | null>(null);

  return (
    <div className={styles.tabs} data-variant={variant} data-size={size} role="tablist" aria-label={label} onPointerLeave={() => setHovered(null)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          data-ruido={sound ? "select" : undefined}
          data-ruido-emphasis={quiet ? "subtle" : undefined}
          onPointerEnter={() => setHovered(item.value)}
          onClick={() => onChange(item.value)}
        >
          {variant === "pill" && hovered === item.value && item.value !== value ? (
            <motion.span layoutId={`${id}-hover`} className={styles.hover} transition={SLIDE} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          ) : null}
          {variant === "pill" && item.value === value ? <motion.span layoutId={`${id}-active`} className={styles.active} transition={SLIDE} /> : null}
          {item.icon ? (
            <span className={styles.icon}>
              <Image src={item.icon.src} width={item.icon.width} height={item.icon.height} alt="" />
            </span>
          ) : null}
          <span className={styles.label}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
