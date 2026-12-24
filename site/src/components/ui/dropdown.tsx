"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Emphasis } from "@anaarsonist/ruido";
import styles from "./dropdown.module.css";

const POP = { type: "spring", stiffness: 520, damping: 24 } as const;

interface DropdownProps<T extends string> {
  label: string;
  items: readonly T[];
  value: T;
  onChange: (value: T) => void;
  emphasis?: Emphasis;
}

export function Dropdown<T extends string>({
  label,
  items,
  value,
  onChange,
  emphasis,
}: DropdownProps<T>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLLIElement | null)[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    options.current[Math.max(0, items.indexOf(value))]?.focus();
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, items, value]);

  const choose = (item: T) => {
    onChange(item);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const current = options.current.findIndex(
      (option) => option === document.activeElement,
    );
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      options.current[(current + step + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      options.current[event.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if ((event.key === "Enter" || event.key === " ") && current >= 0) {
      event.preventDefault();
      const item = items[current];
      if (item) choose(item);
    }
  };

  return (
    <div ref={root} className={styles.dropdown}>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${value}`}
        data-ruido={open ? "close" : "open"}
        data-ruido-emphasis="subtle"
        onClick={() => setOpen(!open)}
      >
        <span>{value}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <motion.path
            initial={false}
            animate={{ d: open ? "M3 7.5L6 4.5L9 7.5" : "M3 4.5L6 7.5L9 4.5" }}
            transition={POP}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <AnimatePresence>
        {open ? (
          <motion.ul
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            className={styles.menu}
            initial={{ opacity: 0, y: -4, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.85 }}
            transition={POP}
            onKeyDown={onKey}
          >
            {items.map((item, index) => (
              <li
                key={item}
                ref={(element) => {
                  options.current[index] = element;
                }}
                role="option"
                aria-selected={item === value}
                tabIndex={-1}
                className={styles.option}
                data-ruido="select"
                data-ruido-emphasis={emphasis}
                onPointerMove={(event) => {
                  if (document.activeElement !== event.currentTarget)
                    event.currentTarget.focus();
                }}
                onClick={() => choose(item)}
              >
                {item}
                {item === value ? (
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                  >
                    <path
                      d="M2.5 6.5 5 9l4.5-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </li>
            ))}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
