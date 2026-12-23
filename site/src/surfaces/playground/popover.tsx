"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, type Ref, type RefObject } from "react";
import styles from "./popover.module.css";

const POP = { type: "spring", stiffness: 520, damping: 36 } as const;
const TURN = { type: "spring", stiffness: 520, damping: 34 } as const;
const INSTANT = { duration: 0 } as const;
const ITEMS = "[role='menuitem'], [role='menuitemradio']";
const FIRST_MENU = "[role='menuitemradio'][aria-checked='true'], [role='menuitem'], [role='menuitemradio']";

interface PopoverProps {
  label: string;
  anchor: RefObject<HTMLElement | null>;
  align?: "start" | "end";
  className?: string;
  style?: CSSProperties;
  plain?: boolean;
  onClose: (refocus: boolean) => void;
  onNavigate?: (item: HTMLElement) => void;
  onPointerLeave?: () => void;
  children: ReactNode;
}

export function Popover({ label, anchor, align = "start", className, style, plain, onClose, onNavigate, onPointerLeave, children }: PopoverProps) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(onClose);
  const reduced = useReducedMotion();

  useEffect(() => {
    latest.current = onClose;
  });

  useEffect(() => {
    root.current?.querySelector<HTMLElement>(FIRST_MENU)?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (root.current?.contains(target) || anchor.current?.contains(target)) return;
      latest.current(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [anchor]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    }
    if (event.key === "Tab") {
      onClose(false);
      return;
    }
    const items = Array.from(root.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
    const current = items.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next === -1 || !items[next]) return;
    event.preventDefault();
    items[next].focus();
    onNavigate?.(items[next]);
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || root.current?.contains(next) || anchor.current?.contains(next)) return;
    onClose(false);
  };

  return (
    <motion.div
      ref={root}
      role="menu"
      aria-label={label}
      className={className ? `${styles.popover} ${className}` : styles.popover}
      data-align={align}
      style={style}
      data-plain={plain ? true : undefined}
      initial={reduced ? false : { opacity: 0, scale: 0.96, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, scale: 0.96, y: -4 }}
      transition={reduced ? INSTANT : POP}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </motion.div>
  );
}

interface MenuItemProps {
  checked?: boolean;
  hint?: ReactNode;
  value?: string;
  onSelect: () => void;
  onHover?: () => void;
  children: ReactNode;
}

export function MenuItem({ checked, hint, value, onSelect, onHover, children }: MenuItemProps) {
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      tabIndex={-1}
      className={styles.item}
      data-value={value}
      onPointerEnter={onHover}
      onPointerMove={(event) => {
        if (document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true });
      }}
      onClick={onSelect}
    >
      <span className={styles.itemName}>{children}</span>
      {hint ? <span className={styles.itemHint}>{hint}</span> : null}
      {checked ? (
        <svg className={styles.check} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 6.5 5 9l4.5-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </button>
  );
}

interface TriggerProps {
  open: boolean;
  label: string;
  className?: string;
  onClick: () => void;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function Trigger({ open, label, className, onClick, ref, children }: TriggerProps) {
  const reduced = useReducedMotion();
  return (
    <button
      ref={ref}
      type="button"
      className={className ? `${styles.trigger} ${className}` : styles.trigger}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={onClick}
    >
      {children}
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <motion.path
          initial={false}
          animate={{ d: open ? "M3 7.5L6 4.5L9 7.5" : "M3 4.5L6 7.5L9 4.5" }}
          transition={reduced ? INSTANT : TURN}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export function useQueued<T>(run: (value: T) => void, delay: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(run);

  useEffect(() => {
    latest.current = run;
  });

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const queue = useCallback(
    (value: T) => {
      cancel();
      timer.current = setTimeout(() => {
        timer.current = null;
        latest.current(value);
      }, delay);
    },
    [cancel, delay],
  );

  return { queue, cancel };
}

export const TEMPLATE_HINTS: Record<string, string> = {
  blank: "Start empty",
  bell: "FM bell in a hall",
  pluck: "Soft string pluck",
  zap: "Falling saw with echo",
  drip: "Rising water drop",
  thump: "Driven low hit",
};

interface TemplateMenuProps {
  label: string;
  anchor: RefObject<HTMLElement | null>;
  names: readonly string[];
  className?: string;
  onPick: (name: string) => void;
  onTry: (name: string) => void;
  onClose: (refocus: boolean) => void;
}

export function TemplateMenu({ label, anchor, names, className, onPick, onTry, onClose }: TemplateMenuProps) {
  const { queue, cancel } = useQueued(onTry, 160);
  return (
    <Popover
      label={label}
      anchor={anchor}
      className={className}
      onClose={(refocus) => {
        cancel();
        onClose(refocus);
      }}
      onNavigate={(item) => {
        if (item.dataset.value) queue(item.dataset.value);
      }}
      onPointerLeave={cancel}
    >
      {names.map((name) => (
        <MenuItem
          key={name}
          value={name}
          hint={TEMPLATE_HINTS[name]}
          onHover={() => queue(name)}
          onSelect={() => {
            cancel();
            onPick(name);
          }}
        >
          {name}
        </MenuItem>
      ))}
    </Popover>
  );
}

interface HelpTipProps {
  label: string;
  className?: string;
  tipClassName?: string;
  align?: "start" | "end";
  children: ReactNode;
}

export function HelpTip({ label, className, tipClassName, align = "start", children }: HelpTipProps) {
  const reduced = useReducedMotion();
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = (delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), delay);
  };

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <div className={styles.tipSlot} onPointerEnter={show} onPointerLeave={() => hide(120)}>
      <button
        type="button"
        className={className ? `${styles.trigger} ${styles.tipButton} ${className}` : `${styles.trigger} ${styles.tipButton}`}
        aria-label={label}
        aria-describedby={open ? id : undefined}
        onFocus={show}
        onBlur={() => hide(0)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.stopPropagation();
            hide(0);
          }
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="9" pathLength="60" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 4" />
        </svg>
        ?
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            id={id}
            role="tooltip"
            data-align={align}
            className={tipClassName ? `${styles.popover} ${styles.tip} ${tipClassName}` : `${styles.popover} ${styles.tip}`}
            initial={reduced ? false : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, scale: 0.96, y: -4 }}
            transition={reduced ? INSTANT : POP}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
