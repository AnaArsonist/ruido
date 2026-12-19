"use client";

import { TextMorph } from "torph/react";
import { animate, motion, useIsPresent, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref, type RefObject } from "react";
import { EFFECT_MODES, EFFECT_PARAMS, roundFrequency, roundParam, type EffectKind, type EffectParamSpec, type EffectPatch, type EffectSlot } from "./model";
import styles from "./fx.module.css";

export const SETTLE = { type: "spring", stiffness: 420, damping: 36 } as const;
export const GONE = { opacity: 0, scale: 0.85, filter: "blur(4px)" };
export const HERE = { opacity: 1, scale: 1, filter: "blur(0px)" };
const LIFTED = { ...HERE, scale: 1.08 };
const POP = { type: "spring", stiffness: 520, damping: 30 } as const;
const SLIDE = { type: "spring", stiffness: 520, damping: 40 } as const;
const BACK = { type: "spring", stiffness: 500, damping: 34 } as const;
const INSTANT = { duration: 0 } as const;
const MOVE_THRESHOLD = 3;
const SCRUB_PX = 160;
const ROOM_PX = 320;
const FINE = 0.1;
const TRY_MS = 160;
const CHAR = 6.5;
const TAG_PAD = 12;
const ROOM_SNAP = 0.05;

export const TAG_GAP = 3;
export const RAIL_PAD = 8;

const SHORT: Record<EffectKind, string> = { room: "room", hall: "hall", reverb: "verb", echo: "echo", saturate: "sat" };

export const FX_HINTS: Record<EffectKind, string> = {
  saturate: "Warmth and grit",
  room: "Small, close space",
  hall: "Long, wide tail",
  reverb: "Even, smooth wash",
  echo: "Repeats that fade",
};

const FX_GROUPS: readonly { title: string; kinds: readonly EffectKind[] }[] = [
  { title: "Character", kinds: ["saturate"] },
  { title: "Space", kinds: ["room", "hall", "reverb"] },
  { title: "Time", kinds: ["echo"] },
];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function primarySpec(kind: EffectKind): EffectParamSpec {
  const key = kind === "saturate" ? "drive" : "mix";
  return EFFECT_PARAMS[kind].find((spec) => spec.key === key)!;
}

export const paramValue = (slot: EffectSlot, key: string) => (slot as unknown as Record<string, number>)[key] ?? 0;

function toRatio(spec: EffectParamSpec, value: number): number {
  const clamped = clamp(value, spec.min, spec.max);
  return spec.log ? Math.log(clamped / spec.min) / Math.log(spec.max / spec.min) : (clamped - spec.min) / (spec.max - spec.min);
}

function fromRatio(spec: EffectParamSpec, ratio: number): number {
  const at = clamp(ratio, 0, 1);
  return spec.log ? spec.min * (spec.max / spec.min) ** at : spec.min + at * (spec.max - spec.min);
}

const driveText = (drive: number) => `×${drive >= 10 ? Math.round(drive) : Math.round(drive * 10) / 10}`;

function formatParam(spec: EffectParamSpec, value: number): string {
  if (spec.unit === "x") return driveText(value);
  if (spec.unit === "ms") {
    const ms = value * 1000;
    return `${ms < 10 ? ms.toFixed(1).replace(/\.0$/, "") : Math.round(ms)} ms`;
  }
  if (spec.unit === "s") return `${value.toFixed(2)} s`;
  if (spec.unit === "hz") return `${roundFrequency(value)} Hz`;
  return value.toFixed(spec.places);
}

function stepParam(slot: EffectSlot, direction: number, big: boolean): EffectPatch {
  const spec = primarySpec(slot.kind);
  const ratio = toRatio(spec, paramValue(slot, spec.key)) + direction * (big ? 0.1 : 0.02);
  return { [spec.key]: roundParam(spec, fromRatio(spec, ratio)) };
}

const tagText = (slot: EffectSlot) => (slot.kind === "saturate" ? `${SHORT.saturate} ${driveText(slot.drive)}` : SHORT[slot.kind]);
const tagWidth = (slot: EffectSlot) => Math.ceil(tagText(slot).length * CHAR + TAG_PAD);
const moreWidth = (count: number) => Math.ceil(`+${count}`.length * CHAR + TAG_PAD);

export function fitCount(effects: readonly EffectSlot[], room: number): number {
  const widths = effects.map(tagWidth);
  const total = widths.reduce((sum, width, index) => sum + width + (index ? TAG_GAP : 0), 0);
  if (total <= room) return effects.length;
  let used = 0;
  for (let count = 0; count < effects.length; count++) {
    const next = used + (count ? TAG_GAP : 0) + widths[count]!;
    if (next + TAG_GAP + moreWidth(effects.length - count - 1) > room) return count;
    used = next;
  }
  return effects.length;
}

const roomText = (amount: number) => `×${amount.toFixed(2).replace(/(\.\d)0$/, "$1")}`;

const STOPS = "[data-stop]:not([data-gone])";

export function stepFocus(from: HTMLElement, step: number) {
  const group = from.closest("[data-stops]");
  if (!group) return;
  const stops = Array.from(group.querySelectorAll<HTMLElement>(STOPS));
  stops[stops.indexOf(from) + step]?.focus();
}

export interface TagScrub {
  begin: () => void;
  live: (patch: EffectPatch) => void;
  end: () => void;
}

export interface TagMove {
  over: (x: number, y: number, copy: boolean) => void;
  drop: (x: number, y: number, copy: boolean) => boolean;
  cancel: () => void;
}

export interface FxTagProps {
  slot: EffectSlot;
  arrangement: string;
  selected: boolean;
  onPress: (element: HTMLElement) => void;
  onAudition: () => void;
  onNudge: (patch: EffectPatch) => void;
  onRemove: () => void;
  onShift: (step: number) => void;
  onHop: (step: number) => void;
  scrub: TagScrub;
  move: TagMove;
  ref?: Ref<HTMLButtonElement>;
}

interface TagDrag {
  x: number;
  y: number;
  last: number;
  ratio: number;
  mode: "scrub" | "move" | null;
}

export function FxTag({ slot, arrangement, selected, onPress, onAudition, onNudge, onRemove, onShift, onHop, scrub, move, ref }: FxTagProps) {
  const reduced = useReducedMotion();
  const present = useIsPresent();
  const spec = primarySpec(slot.kind);
  const value = paramValue(slot, spec.key);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const drag = useRef<TagDrag | null>(null);
  const [readout, setReadout] = useState<string | null>(null);
  const [lifted, setLifted] = useState<{ copy: boolean } | null>(null);
  const latest = useRef({ scrub, move });

  useEffect(() => {
    latest.current = { scrub, move };
  });

  useEffect(
    () => () => {
      const state = drag.current;
      drag.current = null;
      if (state?.mode === "scrub") latest.current.scrub.end();
      if (state?.mode === "move") latest.current.move.cancel();
    },
    [],
  );

  const settle = () => {
    if (reduced) {
      x.set(0);
      y.set(0);
      return;
    }
    animate(x, 0, BACK);
    animate(y, 0, BACK);
  };

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, last: event.clientX, ratio: toRatio(spec, value), mode: null };
    onPress(event.currentTarget);
  };

  const track = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!state.mode) {
      if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
      state.mode = Math.abs(dx) >= Math.abs(dy) ? "scrub" : "move";
      if (state.mode === "scrub") scrub.begin();
    }
    if (state.mode === "scrub") {
      state.ratio = clamp(state.ratio + ((event.clientX - state.last) / SCRUB_PX) * (event.shiftKey ? FINE : 1), 0, 1);
      state.last = event.clientX;
      const next = roundParam(spec, fromRatio(spec, state.ratio));
      scrub.live({ [spec.key]: next });
      setReadout(`${spec.label} ${formatParam(spec, next)}`);
      return;
    }
    x.set(dx);
    y.set(dy);
    if (lifted?.copy !== event.altKey) setLifted({ copy: event.altKey });
    move.over(event.clientX, event.clientY, event.altKey);
  };

  const finish = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const state = drag.current;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setReadout(null);
    if (state?.mode === "scrub") scrub.end();
    if (state?.mode !== "move") return;
    setLifted(null);
    if (cancelled) move.cancel();
    else if (move.drop(event.clientX, event.clientY, event.altKey)) return;
    settle();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (drag.current) return;
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
    if (horizontal || vertical) {
      event.preventDefault();
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
      if (horizontal && event.altKey) onShift(step);
      else if (horizontal) stepFocus(event.currentTarget, step);
      else if (event.altKey) onHop(step);
      else onNudge(stepParam(slot, -step, event.shiftKey));
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      onRemove();
    }
  };

  const mode = EFFECT_MODES[slot.kind];

  return (
    <motion.button
      ref={ref}
      type="button"
      className={styles.tag}
      data-fx={slot.id}
      data-stop=""
      data-gone={present ? undefined : true}
      data-mode={mode}
      data-lifted={lifted ? true : undefined}
      data-copy={lifted?.copy ? true : undefined}
      data-scrubbing={readout ? true : undefined}
      aria-pressed={selected}
      aria-label={`${slot.kind}, ${spec.label} ${formatParam(spec, value)}`}
      layout={reduced ? false : "position"}
      layoutDependency={arrangement}
      initial={reduced ? false : GONE}
      animate={lifted ? LIFTED : HERE}
      exit={reduced ? { opacity: 0, transition: INSTANT } : GONE}
      transition={reduced ? INSTANT : SETTLE}
      style={{ x, y }}
      onPointerDown={down}
      onPointerMove={track}
      onPointerUp={(event) => finish(event, false)}
      onPointerCancel={(event) => finish(event, true)}
      onClick={(event) => {
        if (event.detail === 0) onPress(event.currentTarget);
      }}
      onDoubleClick={onAudition}
      onKeyDown={onKeyDown}
    >
      <span>{SHORT[slot.kind]}</span>
      {slot.kind === "saturate" ? <TextMorph as="span" className={styles.tagValue} respectReducedMotion>{driveText(slot.drive)}</TextMorph> : null}
      {mode === "send" ? (
        <span className={styles.bar} aria-hidden="true">
          <span style={{ width: `${clamp(slot.mix, 0, 1) * 100}%` }} />
        </span>
      ) : null}
      {readout ? <span className={styles.readout}>{readout}</span> : null}
    </motion.button>
  );
}

export interface SpaceScrub {
  begin: () => void;
  live: (amount: number) => void;
  end: () => void;
}

interface SpaceTagProps {
  kind: string;
  amount: number;
  min: number;
  max: number;
  scrub: SpaceScrub;
  onSet: (amount: number) => void;
  onPress?: (element: HTMLElement) => void;
}

const snapRoom = (value: number, fine: boolean) => Math.round((fine ? value : Math.round(value / ROOM_SNAP) * ROOM_SNAP) * 100) / 100;

export function SpaceTag({ kind, amount, min, max, scrub, onSet, onPress }: SpaceTagProps) {
  const drag = useRef<{ x: number; last: number; value: number; moved: boolean } | null>(null);
  const [readout, setReadout] = useState<string | null>(null);
  const latest = useRef(scrub);

  useEffect(() => {
    latest.current = scrub;
  });

  useEffect(
    () => () => {
      if (drag.current?.moved) latest.current.end();
      drag.current = null;
    },
    [],
  );

  const finish = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setReadout(null);
    if (state?.moved) scrub.end();
  };

  return (
    <button
      type="button"
      className={styles.space}
      role="slider"
      aria-label={`How much this cue rings into the ${kind} space`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={amount}
      aria-valuetext={roomText(amount)}
      data-stop=""
      data-scrubbing={readout ? true : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, last: event.clientX, value: amount, moved: false };
        onPress?.(event.currentTarget);
      }}
      onPointerMove={(event) => {
        const state = drag.current;
        if (!state) return;
        if (!state.moved) {
          if (Math.abs(event.clientX - state.x) < MOVE_THRESHOLD) return;
          state.moved = true;
          scrub.begin();
        }
        state.value = clamp(state.value + ((event.clientX - state.last) / ROOM_PX) * (max - min) * (event.shiftKey ? FINE : 1), min, max);
        state.last = event.clientX;
        const next = snapRoom(state.value, event.shiftKey);
        scrub.live(next);
        setReadout(`space ${roomText(next)}`);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onDoubleClick={() => onSet(1)}
      onKeyDown={(event) => {
        if (drag.current) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          stepFocus(event.currentTarget, event.key === "ArrowLeft" ? -1 : 1);
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          const step = (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 0.25 : ROOM_SNAP);
          onSet(clamp(snapRoom(amount + step, true), min, max));
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          onSet(event.key === "Home" ? min : max);
        } else if (event.key === "Backspace" || event.key === "Delete") {
          event.preventDefault();
          onSet(1);
        }
      }}
    >
      <span aria-hidden="true">→</span>
      <span>{kind}</span>
      <TextMorph as="span" className={styles.tagValue} respectReducedMotion>{roomText(amount)}</TextMorph>
      {readout ? <span className={styles.readout}>{readout}</span> : null}
    </button>
  );
}

interface EffectMenuProps {
  label: string;
  anchor: RefObject<HTMLElement | null>;
  onPick: (kind: EffectKind) => void;
  onTry?: (kind: EffectKind) => void;
  onClose: (refocus: boolean) => void;
  className?: string;
  style?: CSSProperties;
}

export function EffectMenu({ label, anchor, onPick, onTry, onClose, className, style }: EffectMenuProps) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ onTry, onClose });
  const reduced = useReducedMotion();

  useEffect(() => {
    latest.current = { onTry, onClose };
  });

  useEffect(() => {
    root.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus({ preventScroll: true });
    const outside = (event: globalThis.PointerEvent) => {
      const target = event.target as Node;
      if (root.current?.contains(target) || anchor.current?.contains(target)) return;
      latest.current.onClose(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [anchor]);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const queue = (kind: EffectKind) => {
    cancel();
    if (!onTry) return;
    timer.current = setTimeout(() => latest.current.onTry?.(kind), TRY_MS);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(root.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']") ?? []);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      onClose(true);
      return;
    } else if (event.key === "Tab") {
      cancel();
      onClose(false);
      return;
    }
    if (next === -1) return;
    event.preventDefault();
    items[next]?.focus();
    const kind = items[next]?.dataset.kind as EffectKind | undefined;
    if (kind) queue(kind);
  };

  return (
    <motion.div
      ref={root}
      role="menu"
      aria-label={label}
      className={className ? `${styles.menu} ${className}` : styles.menu}
      style={style}
      initial={reduced ? false : { opacity: 0, scale: 0.9, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, scale: 0.9, y: -4 }}
      transition={reduced ? INSTANT : POP}
      onKeyDown={onKeyDown}
      onPointerLeave={cancel}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {FX_GROUPS.map((group) => (
        <div key={group.title} role="group" aria-label={group.title} className={styles.group}>
          <span className={styles.groupTitle} aria-hidden="true">
            {group.title}
          </span>
          {group.kinds.map((kind) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={styles.item}
              data-kind={kind}
              onPointerEnter={() => queue(kind)}
              onPointerMove={(event) => {
                if (document.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true });
              }}
              onClick={() => {
                cancel();
                onPick(kind);
              }}
            >
              <span className={styles.itemName}>{kind}</span>
              <span className={styles.itemHint}>{FX_HINTS[kind]}</span>
            </button>
          ))}
        </div>
      ))}
    </motion.div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  items: readonly T[];
  value: T;
  onChange: (value: T) => void;
  labels?: Partial<Record<T, string>>;
  className?: string;
}

export function Segmented<T extends string>({ label, items, value, onChange, labels, className }: SegmentedProps<T>) {
  const id = useId();
  const group = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (!step && edge === -1) return;
    event.preventDefault();
    const index = edge !== -1 ? edge : (Math.max(0, items.indexOf(value)) + step + items.length) % items.length;
    onChange(items[index]!);
    group.current?.querySelectorAll<HTMLButtonElement>("button")[index]?.focus();
  };

  return (
    <div ref={group} className={className ? `${styles.segmented} ${className}` : styles.segmented} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item) => (
        <button key={item} type="button" role="radio" aria-checked={item === value} tabIndex={item === value ? 0 : -1} onClick={() => onChange(item)}>
          {item === value ? <motion.span layoutId={`${id}-thumb`} className={styles.thumb} transition={reduced ? INSTANT : SLIDE} /> : null}
          <span className={styles.segment}>{labels?.[item] ?? item}</span>
        </button>
      ))}
    </div>
  );
}
