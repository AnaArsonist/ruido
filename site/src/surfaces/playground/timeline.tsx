"use client";

import { TextMorph } from "torph/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { EffectMenu, fitCount, FxTag, GONE, HERE, RAIL_PAD, SETTLE, SpaceTag, stepFocus, TAG_GAP, type TagMove, type TagScrub } from "./fx";
import {
  addEffect,
  clipLength,
  copyEffect,
  createEffect,
  CUE_SCOPE,
  cueRoom,
  effectsIn,
  findEffect,
  moveEffect,
  removeEffect,
  ROOM_RANGE,
  roundFrequency,
  SPEC,
  TEMPLATE_NAMES,
  updateEffect,
  type Clip,
  type EffectKind,
  type EffectPatch,
  type EffectScope,
  type EffectSlot,
  type PackCue,
} from "./model";
import fx from "./fx.module.css";
import styles from "./styles.module.css";

export const INSET = 10;
const MOVE_THRESHOLD = 3;
const DB_PER_PX = 0.25;
const MIN_PEAK = 0.002;
const MAX_PEAK = 1;
const MIN_DECAY = 0.001;
const FLOOR_DB = -48;
const EDGE_ROOM = 110;
const DROP_SLOP = 32;
const INSTANT = { duration: 0 } as const;
const LANE = 52;
const LANE_FX = 84;
const LANE_SPRING = { type: "spring", stiffness: 420, damping: 40 } as const;
const MENU_WIDTH = 220;

export const OUT = "out";
const TEMPLATE_LINKS = TEMPLATE_NAMES.filter((name) => name !== "blank");
const scopeOf = (row: string): EffectScope => (row === OUT ? CUE_SCOPE : { clip: row });
const rowOf = (scope: EffectScope) => ("cue" in scope ? OUT : scope.clip);

function settleFocus(except?: Element) {
  const active = document.activeElement as HTMLElement | null;
  if (active && active !== except && active !== document.body) active.blur();
}

type Grip = "body" | "start" | "end";

export interface Gesture {
  begin: () => void;
  live: (id: string, update: (clip: Clip) => Clip) => void;
  cue: (update: (cue: PackCue) => PackCue) => void;
  end: () => void;
}

export interface SpaceInfo {
  kind: string;
  mix: number;
}

interface TimelineProps {
  cue: PackCue;
  span: number;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onAudition: (id: string) => void;
  onRemove: (id: string) => void;
  onNudge: (id: string, update: (clip: Clip) => Clip) => void;
  onDragging: (dragging: boolean) => void;
  gesture: Gesture;
  lanes: RefObject<HTMLDivElement | null>;
  wave: number[] | null;
  level: number | null;
  ghost: number | null;
  playhead: { token: number } | null;
  space: SpaceInfo | null;
  onCue: (update: (cue: PackCue) => PackCue, group?: string) => void;
  onTry: (row: string, slot: EffectSlot) => void;
  onTemplate: (name: string) => void;
  menu: string | null;
  onMenu: (row: string | null) => void;
  transport?: ReactNode;
}

export const toDb = (peak: number) => 20 * Math.log10(Math.max(peak, 1e-6));
const level = (peak: number) => Math.min(1, Math.max(0, (toDb(peak) - FLOOR_DB) / -FLOOR_DB));
const NO_EFFECTS: EffectSlot[] = [];
const clipHeight = (clip: Clip) => Math.round(9 + level(clip.peak) * 13) * 2;
const clampPeak = (peak: number) => Math.min(MAX_PEAK, Math.max(MIN_PEAK, peak));

function gridStep(span: number): number {
  return span <= 1 ? 0.005 : span <= 2 ? 0.01 : 0.025;
}

function ticks(span: number): { minor: number } {
  const options = [0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1];
  const major = options.find((step) => span / step <= 10) ?? 1;
  return { minor: major / 2 };
}

export const formatMs = (seconds: number) => `${Math.round(seconds * 1000)}`;

export function timeAt(element: HTMLElement, clientX: number, span: number): number {
  const box = element.getBoundingClientRect();
  const usable = box.width - INSET * 2;
  return Math.max(0, ((clientX - box.left - INSET) / Math.max(1, usable)) * span);
}

function Envelope({ clip, width, height }: { clip: Clip; width: number; height: number }) {
  const length = clipLength(clip);
  const points: string[] = [];
  const steps = Math.max(8, Math.min(64, Math.round(width / 3)));
  const attackX = (clip.attack / length) * width;
  const tau = clip.decay / Math.log(1000);
  points.push(`0,${height}`);
  points.push(`${attackX.toFixed(2)},0`);
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * clip.decay;
    const x = attackX + (t / length) * width;
    const y = height - Math.exp(-t / tau) * height;
    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  points.push(`${width},${height}`);
  return (
    <svg className={styles.envelope} viewBox={`0 0 ${Math.max(1, width)} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={points.join(" ")} />
    </svg>
  );
}

function readout(clip: Clip, grip: Grip, axis: "x" | "y"): string {
  if (grip === "end") return `${formatMs(clip.decay)} ms decay`;
  if (grip === "start") return `${formatMs(clip.offset)} ms · ${formatMs(clip.decay)} ms`;
  if (axis === "y") return `${toDb(clip.peak).toFixed(1)} dB`;
  return `${formatMs(clip.offset)} ms`;
}

interface ClipViewProps {
  clip: Clip;
  span: number;
  width: number;
  selected: boolean;
  first: boolean;
  host: boolean;
  onMenu: (element: HTMLElement) => void;
  props: TimelineProps;
}

function ClipView({ clip, span, width, selected, first, host, onMenu, props }: ClipViewProps) {
  const spec = SPEC[clip.kind];
  const scale = (width - INSET * 2) / span;
  const left = INSET + clip.offset * scale;
  const blockWidth = Math.max(10, clipLength(clip) * scale);
  const height = clipHeight(clip);
  const [active, setActive] = useState<{ grip: Grip; axis: "x" | "y" } | null>(null);
  const drag = useRef<{ grip: Grip; x: number; y: number; origin: Clip; moved: boolean; axis: "x" | "y" | null } | null>(null);
  const latest = useRef(props);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(
    () => () => {
      if (!drag.current?.moved) return;
      drag.current = null;
      latest.current.gesture.end();
      latest.current.onDragging(false);
    },
    [],
  );

  const down = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      event.preventDefault();
      return;
    }
    const grip = (event.currentTarget.dataset.grip ?? "body") as Grip;
    event.stopPropagation();
    settleFocus(event.currentTarget.closest("[data-clip]") ?? undefined);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { grip, x: event.clientX, y: event.clientY, origin: clip, moved: false, axis: grip === "body" ? null : "x" };
    props.onSelect(clip.id);
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    const dy = event.clientY - state.y;
    if (!state.moved) {
      if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
      state.moved = true;
      state.axis ??= Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      props.gesture.begin();
      props.onDragging(true);
    }
    setActive({ grip: state.grip, axis: state.axis! });
    const grid = event.altKey ? 0 : gridStep(span);
    const snap = (time: number) => (grid ? Math.round(time / grid) * grid : time);
    const dt = dx / scale;
    const origin = state.origin;
    props.gesture.live(clip.id, (current) => {
      if (state.grip === "body" && state.axis === "y") {
        return { ...current, peak: clampPeak(origin.peak * 10 ** ((-dy * DB_PER_PX) / 20)) };
      }
      if (state.grip === "body") return { ...current, offset: Math.max(0, snap(origin.offset + dt)) };
      const end = origin.offset + clipLength(origin);
      if (state.grip === "end") {
        const nextEnd = Math.max(origin.offset + origin.attack + MIN_DECAY, snap(end + dt));
        return { ...current, decay: Math.max(MIN_DECAY, nextEnd - origin.offset - origin.attack) };
      }
      const latest = end - origin.attack - MIN_DECAY;
      const offset = Math.min(latest, Math.max(0, snap(origin.offset + dt)));
      return { ...current, offset, decay: Math.max(MIN_DECAY, end - offset - origin.attack) };
    });
  };

  const up = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    drag.current = null;
    setActive(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (state?.moved) {
      props.gesture.end();
      props.onDragging(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (drag.current) return;
    const step = event.shiftKey ? 0.025 : gridStep(span);
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const sign = event.key === "ArrowLeft" ? -1 : 1;
      props.onNudge(clip.id, (current) => ({ ...current, offset: Math.max(0, Math.round((current.offset + sign * step) * 10000) / 10000) }));
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const db = (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 3 : 1);
      props.onNudge(clip.id, (current) => ({ ...current, peak: clampPeak(current.peak * 10 ** (db / 20)) }));
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      props.onRemove(clip.id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      props.onAudition(clip.id);
    } else if (event.key.toLowerCase() === "e" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      onMenu(event.currentTarget);
    }
  };

  const label = `${clip.kind} ${roundFrequency(clip.frequency)}`;
  const roomy = blockWidth > label.length * 7 + 32;
  const flip = left + blockWidth > width - EDGE_ROOM;
  const narrow = blockWidth < 30;

  return (
    <div
      className={styles.clip}
      data-selected={selected ? true : undefined}
      data-host={host ? true : undefined}
      data-active={active ? true : undefined}
      data-narrow={narrow ? true : undefined}
      data-flip={flip ? true : undefined}
      data-first={first ? true : undefined}
      data-clip={clip.id}
      style={{ "--hue": spec.hue, left, width: blockWidth, height } as CSSProperties}
      tabIndex={0}
      role="button"
      aria-pressed={selected}
      aria-keyshortcuts="E"
      aria-label={`${label} hertz, starts at ${formatMs(clip.offset)} milliseconds, ${toDb(clip.peak).toFixed(0)} decibels${clip.effects?.length ? `, ${clip.effects.length} ${clip.effects.length === 1 ? "effect" : "effects"}` : ""}`}
      data-grip="body"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onDoubleClick={() => props.onAudition(clip.id)}
      onFocus={() => props.onSelect(clip.id)}
      onKeyDown={onKeyDown}
    >
      <Envelope clip={clip} width={blockWidth} height={height} />
      {blockWidth >= 40 || active?.grip === "start" ? (
        <span className={styles.grip} data-edge="start" data-grip="start" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} />
      ) : null}
      <span className={styles.grip} data-edge="end" data-grip="end" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} />
      <span className={styles.clipLabel} data-outside={roomy ? undefined : true}>
        {label}
      </span>
      {active ? <span className={styles.readout}>{readout(clip, active.grip, active.axis)}</span> : null}
    </div>
  );
}

const GROW = { type: "spring", stiffness: 300, damping: 20 } as const;
const STAGGER = 0.0012;

function Wave({ wave, span, sweep }: { wave: number[]; span: number; sweep: number | null }) {
  const reduced = useReducedMotion();
  return (
    <svg
      className={styles.laneWave}
      viewBox={`0 0 ${wave.length} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
      data-sweep={sweep === null ? undefined : sweep % 2 ? "a" : "b"}
      style={{ "--n": wave.length, "--span": `${span}s` } as CSSProperties}
    >
      {wave.map((value, index) => {
        const half = Math.max(0.6, value * 46);
        return (
          <motion.line
            key={index}
            x1={index + 0.5}
            x2={index + 0.5}
            initial={{ y1: 50, y2: 50 }}
            animate={{ y1: 50 - half, y2: 50 + half }}
            transition={reduced ? { duration: 0 } : { ...GROW, delay: index * STAGGER }}
            style={{ "--i": index } as CSSProperties}
          />
        );
      })}
    </svg>
  );
}

interface Target {
  row: string;
  index: number;
  x: number;
}

interface RowTools {
  selected: string | null;
  target: Target | null;
  press: (id: string, element: HTMLElement) => void;
  audition: (row: string) => void;
  nudge: (id: string, patch: EffectPatch) => void;
  remove: (id: string) => void;
  shift: (id: string, step: number) => void;
  hop: (id: string, step: number) => void;
  scrub: (id: string) => TagScrub;
  move: (id: string) => TagMove;
  openMenu: (row: string | null) => void;
  pick: (row: string, kind: EffectKind) => void;
  tryKind: (row: string, kind: EffectKind) => void;
}

interface FxRowProps {
  row: string;
  left?: number;
  top?: number;
  label: string;
  hue?: string;
  effects: readonly EffectSlot[];
  hot: boolean;
  menu: boolean;
  tools: RowTools;
  children?: ReactNode;
}

const RAIL_ROOM = 240;

function railKeys(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  stepFocus(event.currentTarget, event.key === "ArrowLeft" ? -1 : 1);
}

function FxRow({ row, left, top, label, hue, effects, hot, menu, tools, children }: FxRowProps) {
  const reduced = useReducedMotion();
  const cell = useRef<HTMLDivElement>(null);
  const [inside, setInside] = useState(false);
  const { selected, target } = tools;
  const selectedHere = effects.some((slot) => slot.id === selected);
  const marker = target && target.row === row ? target : null;
  const fits = fitCount(effects, RAIL_ROOM);
  const open = fits < effects.length && (inside || menu || marker !== null || selectedHere);
  const shown = open ? effects : effects.slice(0, fits);
  const hidden = effects.length - shown.length;
  const out = row === OUT;
  const arrangement = `${effects.map((slot) => slot.id).join()}|${shown.length}`;

  return (
    <div
      ref={cell}
      className={fx.cell}
      data-row={row}
      data-out={out ? true : undefined}
      data-hot={hot || selected === row || selectedHere ? true : undefined}
      data-stops=""
      style={{ ...(hue ? { "--hue": hue } : {}), ...(left === undefined ? {} : { left }), ...(top === undefined ? {} : { top }) } as CSSProperties}
      onPointerEnter={() => setInside(true)}
      onPointerLeave={() => setInside(false)}
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target !== event.currentTarget && (event.target as HTMLElement).dataset.rail === undefined)) return;
        tools.press(row, event.currentTarget);
      }}
    >
      <div className={fx.rail} data-rail="" data-open={open ? true : undefined} data-linked={effects.length && !out ? true : undefined}>
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((slot) => (
            <FxTag
              key={slot.id}
              slot={slot}
              arrangement={arrangement}
              selected={slot.id === selected}
              onPress={(element) => tools.press(slot.id, element)}
              onAudition={() => tools.audition(row)}
              onNudge={(patch) => tools.nudge(slot.id, patch)}
              onRemove={() => tools.remove(slot.id)}
              onShift={(step) => tools.shift(slot.id, step)}
              onHop={(step) => tools.hop(slot.id, step)}
              scrub={tools.scrub(slot.id)}
              move={tools.move(slot.id)}
            />
          ))}
          {hidden > 0 ? (
            <motion.button
              key="more"
              type="button"
              className={fx.more}
              data-stop=""
              aria-label={`Show ${hidden} more ${hidden === 1 ? "effect" : "effects"}`}
              initial={reduced ? false : GONE}
              animate={HERE}
              exit={reduced ? { opacity: 0, transition: INSTANT } : GONE}
              transition={reduced ? INSTANT : SETTLE}
              onClick={(event) => tools.press(effects[shown.length]!.id, event.currentTarget)}
              onKeyDown={railKeys}
            >
              +{hidden}
            </motion.button>
          ) : null}
        </AnimatePresence>
        {children}
      </div>
      <AnimatePresence>
        {menu ? (
          <EffectMenu
            label={`Add an effect to ${label}`}
            anchor={cell}
            onPick={(kind) => tools.pick(row, kind)}
            onTry={(kind) => tools.tryKind(row, kind)}
            onClose={() => tools.openMenu(null)}
          />
        ) : null}
      </AnimatePresence>
      {marker ? <span className={fx.marker} style={{ left: marker.x }} aria-hidden="true" /> : null}
    </div>
  );
}

export function withRoom(cue: PackCue, amount: number): PackCue {
  const value = Math.round(Math.min(ROOM_RANGE.max, Math.max(ROOM_RANGE.min, amount)) * 100) / 100;
  if (cueRoom(cue) === value && (value !== 1 || cue.room === undefined)) return cue;
  const next: PackCue = { ...cue, room: value };
  if (value === 1) delete next.room;
  return next;
}

const sameTarget = (a: Target | null, b: Target | null) => a === b || (!!a && !!b && a.row === b.row && a.index === b.index && a.x === b.x);

export function Timeline(props: TimelineProps) {
  const still = useReducedMotion();
  const { cue, span, selected, lanes, wave, ghost, playhead, space, gesture, menu, onCue, onSelect, onAudition, onTry, onTemplate, onMenu } = props;
  const [width, setWidth] = useState(0);
  const [hot, setHot] = useState<string | null>(null);
  const outLabel = useRef<HTMLSpanElement>(null);
  const [labelWidth, setLabelWidth] = useState(0);
  useLayoutEffect(() => {
    const element = outLabel.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setLabelWidth(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [target, setTarget] = useState<Target | null>(null);
  const [point, setPoint] = useState<{ row: string; x: number; y: number } | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const nowhere = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);

  useEffect(() => {
    const root = strip.current;
    if (!selected || !root) return;
    const active = document.activeElement;
    if (active?.closest(`[data-row="${selected}"]`) && !active.closest("[data-gone]")) return;
    const element = root.querySelector<HTMLElement>(`[data-clip="${selected}"], [data-fx="${selected}"]:not([data-gone])`);
    if (element && active !== element && (active === document.body || (active && root.contains(active)))) element.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    const id = pending.current;
    const root = strip.current;
    if (!id || !root) return;
    pending.current = null;
    root.querySelector<HTMLElement>(`[data-fx="${id}"]:not([data-gone])`)?.focus({ preventScroll: true });
  });

  useLayoutEffect(() => {
    const element = lanes.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [lanes]);

  const openMenu = (row: string | null) => {
    if (!row) setPoint(null);
    onMenu(row);
  };

  const openAt = (row: string, clientX: number, clientY: number) => {
    const root = strip.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const x = Math.max(4, Math.min(clientX - box.left, box.width - MENU_WIDTH - 4));
    setPoint({ row, x, y: clientY - box.top + 4 });
    onMenu(row);
  };

  const onContext = (event: ReactMouseEvent<HTMLElement>) => {
    const row = event.currentTarget.dataset.menuRow;
    if (!row || (event.target as HTMLElement).closest("[data-fx], [role='menu']")) return;
    event.preventDefault();
    settleFocus();
    openAt(row, event.clientX, event.clientY);
  };

  const pointed = point && point.row === menu ? point : null;

  const locate = (x: number, y: number, id: string, copy: boolean): Target | null => {
    const root = strip.current;
    if (!root) return null;
    const box = root.getBoundingClientRect();
    if (x < box.left - DROP_SLOP || x > box.right + DROP_SLOP || y < box.top - DROP_SLOP || y > box.bottom + DROP_SLOP) return null;
    let cell: HTMLElement | null = null;
    let distance = Infinity;
    for (const candidate of root.querySelectorAll<HTMLElement>("[data-row]")) {
      const rect = candidate.getBoundingClientRect();
      const away = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
      if (away < distance) {
        distance = away;
        cell = candidate;
      }
    }
    const rail = cell?.querySelector<HTMLElement>("[data-rail]");
    if (!cell || !rail) return null;
    const railBox = rail.getBoundingClientRect();
    const cellBox = cell.getBoundingClientRect();
    const tags = Array.from(rail.querySelectorAll<HTMLElement>("[data-fx]:not([data-gone])")).filter((tag) => copy || tag.dataset.fx !== id);
    let index = 0;
    let edge = railBox.left + RAIL_PAD - TAG_GAP / 2;
    for (const tag of tags) {
      const left = railBox.left + tag.offsetLeft;
      if (x < left + tag.offsetWidth / 2) {
        edge = left - TAG_GAP / 2;
        break;
      }
      index++;
      edge = left + tag.offsetWidth + TAG_GAP / 2;
    }
    return { row: cell.dataset.row!, index, x: Math.round(edge - cellBox.left) };
  };

  const rows = [...cue.clips.map((clip) => clip.id), OUT];

  const tools: RowTools = {
    selected,
    target,
    press: (id, element) => {
      settleFocus(element);
      onSelect(id);
    },
    audition: onAudition,
    nudge: (id, patch) => onCue((current) => updateEffect(current, id, patch), `fx:${id}:${Object.keys(patch).join()}`),
    remove: (id) => {
      const found = findEffect(cue, id);
      if (!found) return;
      const list = effectsIn(cue, found.scope);
      const neighbour = list[found.index + 1] ?? list[found.index - 1];
      onCue((current) => removeEffect(current, id));
      onSelect(neighbour?.id ?? rowOf(found.scope));
    },
    shift: (id, step) => {
      const found = findEffect(cue, id);
      if (!found) return;
      onCue((current) => moveEffect(current, id, found.scope, found.index + step), `move:${id}`);
      pending.current = id;
    },
    hop: (id, step) => {
      const found = findEffect(cue, id);
      const next = found ? rows[rows.indexOf(rowOf(found.scope)) + step] : undefined;
      if (!found || !next) return;
      onCue((current) => moveEffect(current, id, scopeOf(next), found.index), `move:${id}`);
      pending.current = id;
    },
    scrub: (id) => ({
      begin: gesture.begin,
      live: (patch) => gesture.cue((current) => updateEffect(current, id, patch)),
      end: gesture.end,
    }),
    move: (id) => ({
      over: (x, y, copy) => {
        const next = locate(x, y, id, copy);
        setTarget((current) => (sameTarget(current, next) ? current : next));
      },
      drop: (x, y, copy) => {
        const next = locate(x, y, id, copy);
        const found = findEffect(cue, id);
        setTarget(null);
        if (!next || !found) return false;
        const scope = scopeOf(next.row);
        if (copy) {
          const fresh = copyEffect(found.slot);
          onCue((current) => addEffect(current, scope, fresh, next.index));
          onSelect(fresh.id);
          pending.current = fresh.id;
          return false;
        }
        onCue((current) => moveEffect(current, id, scope, next.index));
        pending.current = id;
        return next.row !== rowOf(found.scope);
      },
      cancel: () => setTarget(null),
    }),
    openMenu,
    pick: (row, kind) => {
      const slot = createEffect(kind);
      onCue((current) => addEffect(current, scopeOf(row), slot));
      onMenu(null);
      onSelect(slot.id);
      onTry(row, slot);
    },
    tryKind: (row, kind) => onTry(row, createEffect(kind)),
  };

  const { minor } = ticks(span);
  const marks: { at: number; major: boolean }[] = [];
  for (let i = 0; i * minor <= span + 1e-9; i++) marks.push({ at: i * minor, major: i % 2 === 0 });
  const x = (time: number) => INSET + (time / span) * Math.max(0, width - INSET * 2);
  const owner = selected ? findEffect(cue, selected) : null;
  const hostRow = owner ? rowOf(owner.scope) : null;
  const out = props.level;
  const gainText = out === null ? "" : Number.isFinite(out) ? `${out < 0 ? "−" : ""}${Math.abs(out).toFixed(1)} dB` : "−∞ dB";
  const empty = cue.clips.length === 0;
  const hover = (row: string) => ({
    onPointerEnter: () => setHot(row),
    onPointerLeave: () => setHot((current) => (current === row ? null : current)),
  });

  return (
    <div className={styles.timeline}>
      <div
        ref={strip}
        className={styles.strip}
        style={{ "--lanes": Math.max(1, cue.clips.length) } as CSSProperties}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as HTMLElement).dataset.blank === undefined) return;
          settleFocus();
          onSelect(null);
        }}
      >
        <div className={styles.time} data-blank="">
          <div className={styles.rows} data-blank="">
            {empty ? (
              <div className={styles.emptyLane} data-blank="">
                <span data-blank="">
                  Drag a part here, or start from{" "}
                  {TEMPLATE_LINKS.map((name, index) => (
                    <Fragment key={name}>
                      {index ? <span aria-hidden="true"> · </span> : null}
                      <button type="button" className={styles.templateLink} onClick={() => onTemplate(name)}>
                        {name}
                      </button>
                    </Fragment>
                  ))}
                </span>
              </div>
            ) : (
              <AnimatePresence key={cue.id} initial={false}>
              {cue.clips.map((clip, index) => (
                <motion.div
                  key={clip.id}
                  className={styles.lane}
                  initial={still ? false : { height: 0, opacity: 0, overflow: "clip" }}
                  animate={{ height: clip.effects?.length ? LANE_FX : LANE, opacity: 1, transitionEnd: { overflow: "visible" } }}
                  exit={still ? { opacity: 0, transition: INSTANT } : { height: 0, opacity: 0, overflow: "clip" }}
                  transition={still ? INSTANT : { height: LANE_SPRING, opacity: { duration: 0.16 } }}
                  data-lane=""
                  data-blank=""
                  data-effects={clip.effects?.length ? true : undefined}
                  data-menu-row={clip.id}
                  onContextMenu={onContext}
                  {...hover(clip.id)}
                >
                  {width > 0 ? (
                    <ClipView
                      clip={clip}
                      span={span}
                      width={width}
                      selected={clip.id === selected}
                      first={index === 0}
                      host={hostRow === clip.id}
                      onMenu={(element) => {
                        const box = element.getBoundingClientRect();
                        openAt(clip.id, box.left, box.bottom);
                      }}
                      props={props}
                    />
                  ) : null}
                  <FxRow
                    row={clip.id}
                    left={Math.max(0, Math.min(x(clip.offset) + 20, width - RAIL_ROOM))}
                    top={26 + clipHeight(clip) / 2}
                    label={`${clip.kind} ${roundFrequency(clip.frequency)}`}
                    hue={SPEC[clip.kind].hue}
                    effects={clip.effects ?? []}
                    hot={hot === clip.id}
                    menu={menu === clip.id && !pointed}
                    tools={tools}
                  />
                </motion.div>
              ))}
              </AnimatePresence>
            )}
          </div>
          <div className={styles.outRow} data-menu-row={OUT} onContextMenu={onContext}>
          <div
            className={styles.outLane}
            data-clip={OUT}
            data-host={hostRow === OUT ? true : undefined}
            role="button"
            tabIndex={0}
            aria-pressed={selected === OUT}
            aria-keyshortcuts="E"
            aria-label={`Cue output, peak ${gainText}${cue.effects.length ? `, ${cue.effects.length} ${cue.effects.length === 1 ? "effect" : "effects"}` : ""}`}
            {...hover(OUT)}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              settleFocus(event.currentTarget);
              onSelect(OUT);
            }}
            onFocus={() => onSelect(OUT)}
            onDoubleClick={() => onAudition(OUT)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAudition(OUT);
              } else if (event.key.toLowerCase() === "e" && !event.metaKey && !event.ctrlKey && !event.altKey) {
                event.preventDefault();
                const box = event.currentTarget.getBoundingClientRect();
                openAt(OUT, box.left + box.width / 2, box.bottom - 12);
              }
            }}
          >
            <span ref={outLabel} className={styles.outLabel}>
              out <TextMorph as="span" respectReducedMotion>{gainText ? `peak ${gainText}` : ""}</TextMorph>
            </span>
            {wave && width > 0 ? (
              <div className={styles.waveLayer} style={{ left: INSET, right: INSET }}>
                <Wave wave={wave} span={span} sweep={playhead ? playhead.token : null} />
              </div>
            ) : null}
          </div>
          <FxRow row={OUT} left={labelWidth ? 6 + labelWidth + 6 : undefined} label="the cue output" effects={NO_EFFECTS} hot={hot === OUT} menu={menu === OUT && !pointed} tools={tools}>
            {space ? (
              <SpaceTag
                kind={space.kind}
                amount={cueRoom(cue)}
                min={ROOM_RANGE.min}
                max={ROOM_RANGE.max}
                scrub={{
                  begin: gesture.begin,
                  live: (amount) => gesture.cue((current) => withRoom(current, amount)),
                  end: gesture.end,
                }}
                onSet={(amount) => onCue((current) => withRoom(current, amount), `room:${cue.id}`)}
                onPress={(element) => settleFocus(element)}
              />
            ) : null}
          </FxRow>
          {props.transport ? <div className={styles.outTransport}>{props.transport}</div> : null}
          </div>
          <div ref={lanes} className={styles.lanes} aria-hidden="true">
            <div className={styles.grid}>
              {width > 0 ? marks.map((mark) => <span key={mark.at} data-major={mark.major ? true : undefined} style={{ left: x(mark.at) }} />) : null}
            </div>
            {ghost !== null && width > 0 ? (
              <span
                className={styles.ghost}
                style={{ left: x(Math.min(ghost, span)) }}
                data-at={`${formatMs(ghost)} ms`}
                data-flip={x(Math.min(ghost, span)) > width - 80 ? true : undefined}
              />
            ) : null}
            {playhead && width > 0 ? (
              <span
                key={playhead.token}
                className={styles.playhead}
                style={{ "--from": `${INSET}px`, "--to": `${x(span)}px`, "--duration": `${span}s` } as CSSProperties}
              />
            ) : null}
          </div>
        </div>
        <AnimatePresence>
          {pointed && menu ? (
            <EffectMenu
              key={`${pointed.row}:${pointed.x}:${pointed.y}`}
              label={menu === OUT ? "Add an effect to the cue output" : "Add an effect to this layer"}
              anchor={nowhere}
              className={fx.menuAt}
              style={{ left: pointed.x, top: pointed.y }}
              onPick={(kind) => {
                setPoint(null);
                tools.pick(menu, kind);
              }}
              onTry={(kind) => tools.tryKind(menu, kind)}
              onClose={(refocus) => {
                openMenu(null);
                if (refocus) strip.current?.querySelector<HTMLElement>(`[data-clip="${menu}"]`)?.focus({ preventScroll: true });
              }}
            />
          ) : null}
        </AnimatePresence>
      </div>
      <div className={styles.rulerRow} aria-hidden="true">
        <div className={styles.ruler}>
          {width > 0
            ? marks
                .filter((mark) => mark.major)
                .map((mark) => (
                  <span key={mark.at} style={{ left: x(mark.at) }} data-edge={mark.at === 0 ? "start" : mark.at >= span - 1e-9 ? "end" : undefined}>
                    {formatMs(mark.at)}
                  </span>
                ))
            : null}
        </div>
      </div>
    </div>
  );
}
