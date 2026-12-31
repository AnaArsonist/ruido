"use client";

import { animate, AnimatePresence, motion, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { TextMorph } from "torph/react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { MaterialName } from "@anaarsonist/ruido/layers";
import { EffectMenu, FX_HINTS, primarySpec, Segmented } from "./fx";
import {
  addEffect,
  createEffect,
  cueRoom,
  CUE_SCOPE,
  EFFECT_MODES,
  EFFECT_PARAMS,
  editClip,
  effectsIn,
  findEffect,
  moveEffect,
  removeEffect,
  ROOM_RANGE,
  roundFrequency,
  SPEC,
  updateEffect,
  type Clip,
  type Color,
  type EffectKind,
  type EffectParamSpec,
  type EffectPatch,
  type EffectScope,
  type EffectSlot,
  type FilterType,
  type From,
  type PackCue,
  type Waveform,
} from "./model";
import { OUT, toDb, withRoom } from "./timeline";
import styles from "./styles.module.css";

interface Scale {
  min: number;
  max: number;
  log?: boolean;
  step?: number;
}

const RESOLUTION = 1000;
const RESIZE = { type: "spring", stiffness: 380, damping: 40 } as const;
const FADE = { duration: 0.16, ease: [0.2, 0, 0, 1] } as const;
const INSTANT = { duration: 0 } as const;
const GLIDE = { duration: 0.35, ease: [0.2, 0, 0, 1] } as const;

function toSlider(value: number, { min, max, log }: Scale): number {
  const clamped = Math.min(max, Math.max(min, value));
  const ratio = log ? Math.log(clamped / min) / Math.log(max / min) : (clamped - min) / (max - min);
  return Math.round(ratio * RESOLUTION);
}

function fromSlider(position: number, { min, max, log, step }: Scale): number {
  const ratio = position / RESOLUTION;
  const raw = log ? min * (max / min) ** ratio : min + ratio * (max - min);
  return step ? Math.round(raw / step) * step : raw;
}

interface FieldProps {
  label: string;
  value: number;
  scale: Scale;
  format: (value: number) => string;
  parse?: (text: string) => number | null;
  unit?: string;
  limit?: { min: number; max: number };
  reset?: number;
  onChange: (value: number) => void;
}

export function Field({ label, value, scale, format, parse, unit, limit, reset, onChange }: FieldProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const [draft, setDraft] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [glide, setGlide] = useState<number | null>(null);
  const [aim, setAim] = useState(0);
  const controls = useRef<AnimationPlaybackControls | null>(null);
  const pending = useRef(false);
  const at = useRef(0);
  const committed = format(value);
  const target = toSlider(value, scale);
  const position = glide ?? target;

  useEffect(() => () => controls.current?.stop(), []);

  useEffect(() => {
    if (!pending.current && controls.current === null) return;
    pending.current = false;
    controls.current?.stop();
    controls.current = animate(at.current, target, {
      ...GLIDE,
      onUpdate: (next) => {
        at.current = next;
        setGlide(next);
      },
      onComplete: () => {
        controls.current = null;
        setGlide(null);
      },
    });
  }, [target, aim]);

  const settle = () => {
    controls.current?.stop();
    controls.current = null;
    pending.current = false;
    setGlide(null);
  };

  const interrupt = () => {
    if (glide !== null) settle();
  };

  const commit = (next: number) => {
    if (reduced) settle();
    else {
      controls.current?.stop();
      controls.current = null;
      pending.current = true;
      at.current = position;
      setGlide(position);
      setAim((count) => count + 1);
    }
    onChange(next);
  };

  const submit = () => {
    if (draft === null) return;
    const parsed = parse ? parse(draft) : Number.parseFloat(draft);
    setDraft(null);
    const bound = limit ?? scale;
    if (parsed !== null && Number.isFinite(parsed)) commit(Math.min(bound.max, Math.max(bound.min, parsed)));
  };

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={RESOLUTION}
        value={position}
        onChange={(event) => {
          interrupt();
          onChange(fromSlider(Number(event.target.value), scale));
        }}
        onPointerDown={interrupt}
        onKeyDown={interrupt}
        onDoubleClick={reset === undefined || reset === value ? undefined : () => commit(reset)}
        style={{ "--fill": `${(position / RESOLUTION) * 100}%` } as CSSProperties}
      />
      <span className={styles.number}>
        <span className={styles.numberValue} data-morph={editing ? undefined : true}>
          <input
            aria-label={`${label} value`}
            value={draft ?? committed}
            inputMode="decimal"
            onChange={(event) => setDraft(event.target.value)}
            onFocus={() => setEditing(true)}
            onBlur={() => {
              setEditing(false);
              submit();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
              if (event.key === "Escape") {
                event.stopPropagation();
                setDraft(null);
              }
            }}
          />
          <span className={styles.numberMorph} aria-hidden="true">
            <TextMorph respectReducedMotion>{committed}</TextMorph>
          </span>
        </span>
        {unit ? <span>{unit}</span> : null}
      </span>
    </div>
  );
}

export function Choice<T extends string>({
  label,
  items,
  value,
  labels,
  onChange,
}: {
  label: string;
  items: readonly T[];
  value: T;
  labels?: Partial<Record<T, string>>;
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <Segmented label={label} items={items} value={value} labels={labels} onChange={onChange} className={styles.fieldControl} />
    </div>
  );
}

const ms = (seconds: number) => {
  const value = seconds * 1000;
  return value < 10 ? value.toFixed(1).replace(/\.0$/, "") : String(Math.round(value));
};
const parseMs = (text: string) => {
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? value / 1000 : null;
};
const hz = (value: number) => String(roundFrequency(value));
const db = (peak: number) => toDb(peak).toFixed(1);
const parseDb = (text: string) => {
  const value = Number.parseFloat(text);
  return Number.isFinite(value) ? 10 ** (value / 20) : null;
};
const fixed = (places: number) => (value: number) => String(Math.round(value * 10 ** places) / 10 ** places);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const FREQUENCY: Scale = { min: 30, max: 12000, log: true };
const PEAK: Scale = { min: 0.004, max: 1, log: true };
const WAVEFORMS: Waveform[] = ["sine", "triangle", "square", "sawtooth"];
const MATERIALS: MaterialName[] = ["glass", "marimba", "bell", "metal", "wood"];
const FILTERS: FilterType[] = ["lowpass", "bandpass", "highpass"];
const COLORS: Color[] = ["white", "pink", "brown"];
const FROM_ITEMS = ["always", "normal", "strong"] as const;
const SWITCH = ["off", "on"] as const;
const Q_DEFAULT: Partial<Record<Clip["kind"], number>> = { tick: 1.2, thud: 0.7, noise: 1 };

export const rowName = (clip: Clip) => `${clip.kind} ${roundFrequency(clip.frequency)}`;

type Edit = (update: (clip: Clip) => Clip, field: string) => void;

function ClipFields({ clip, span, onEdit }: { clip: Clip; span: number; onEdit: Edit }) {
  const set =
    <K extends keyof Clip>(key: K) =>
    (value: Clip[K]) =>
      onEdit((current) => (Object.is(current[key], value) ? current : { ...current, [key]: value }), key);
  const glides = clip.kind === "tone" || clip.kind === "fm" || clip.kind === "noise";
  const hasQ = clip.kind === "noise" || clip.kind === "tick" || clip.kind === "thud";

  return (
    <>
      <Field label={clip.kind === "air" ? "From" : "Frequency"} value={clip.frequency} scale={FREQUENCY} format={hz} unit="Hz" onChange={set("frequency")} />
      {clip.kind === "air" ? <Field label="To" value={clip.to ?? clip.frequency * 4} scale={FREQUENCY} format={hz} unit="Hz" onChange={set("to")} /> : null}
      {glides ? (
        <Choice
          label="Glide"
          items={SWITCH}
          value={clip.to === undefined ? "off" : "on"}
          onChange={(value) =>
            onEdit((current) => {
              if (value === "on") return current.to === undefined ? { ...current, to: current.frequency / 2 } : current;
              if (current.to === undefined) return current;
              const rest = { ...current };
              delete rest.to;
              return rest;
            }, "to")
          }
        />
      ) : null}
      {glides && clip.to !== undefined ? <Field label="Glide to" value={clip.to} scale={FREQUENCY} format={hz} unit="Hz" onChange={set("to")} /> : null}
      <Field
        label="Start"
        value={clip.offset}
        scale={{ min: 0, max: Math.max(span, clip.offset), step: 0.0005 }}
        limit={{ min: 0, max: 10 }}
        format={ms}
        parse={parseMs}
        unit="ms"
        onChange={set("offset")}
      />
      <Field label="Attack" value={clip.attack} scale={{ min: 0.0005, max: 0.3, log: true }} format={ms} parse={parseMs} unit="ms" onChange={set("attack")} />
      <Field label="Decay" value={clip.decay} scale={{ min: 0.001, max: 4, log: true }} format={ms} parse={parseMs} unit="ms" onChange={set("decay")} />
      <Field label="Level" value={clip.peak} scale={PEAK} format={db} parse={parseDb} unit="dB" onChange={set("peak")} />
      {clip.kind === "tone" || clip.kind === "fm" ? <Choice label="Wave" items={WAVEFORMS} value={clip.waveform ?? "sine"} onChange={set("waveform")} /> : null}
      {clip.kind === "fm" ? (
        <>
          <Field label="Ratio" value={clip.ratio ?? 2} scale={{ min: 0.25, max: 8, step: 0.01 }} format={fixed(2)} onChange={set("ratio")} />
          <Field label="Index" value={clip.index ?? 2} scale={{ min: 0, max: 10, step: 0.05 }} format={fixed(2)} onChange={set("index")} />
        </>
      ) : null}
      {clip.kind === "struck" ? <Choice label="Material" items={MATERIALS} value={clip.material ?? "glass"} onChange={set("material")} /> : null}
      {clip.kind === "noise" ? (
        <>
          <Choice label="Filter" items={FILTERS} value={clip.type ?? "bandpass"} onChange={set("type")} />
          <Choice label="Colour" items={COLORS} value={clip.color ?? "white"} onChange={set("color")} />
        </>
      ) : null}
      {hasQ ? (
        <Field label="Q" value={clip.q ?? Q_DEFAULT[clip.kind] ?? 1} scale={{ min: 0.3, max: 20, log: true }} format={fixed(2)} onChange={set("q")} />
      ) : null}
      <Field label="Pan" value={clip.pan ?? 0} scale={{ min: -1, max: 1, step: 0.01 }} format={fixed(2)} reset={0} onChange={set("pan")} />
      <Choice
        label="Plays at"
        items={FROM_ITEMS}
        value={clip.from ?? "always"}
        onChange={(value) =>
          onEdit((current) => {
            if (value === "always") {
              if (current.from === undefined) return current;
              const rest = { ...current };
              delete rest.from;
              return rest;
            }
            return current.from === value ? current : { ...current, from: value as From };
          }, "from")
        }
      />
    </>
  );
}

function paramField(spec: EffectParamSpec): Pick<FieldProps, "scale" | "format" | "parse" | "unit"> {
  const scale = { min: spec.min, max: spec.max, log: spec.log, step: spec.log ? undefined : spec.step };
  if (spec.unit === "ms") return { scale, format: ms, parse: parseMs, unit: "ms" };
  if (spec.unit === "s") return { scale, format: (value) => value.toFixed(2), unit: "s" };
  if (spec.unit === "hz") return { scale, format: hz, unit: "Hz" };
  if (spec.unit === "x") return { scale, format: fixed(2), unit: "×" };
  return { scale, format: fixed(spec.places) };
}

export function paramOrder(kind: EffectKind): EffectParamSpec[] {
  const first = primarySpec(kind);
  return [first, ...EFFECT_PARAMS[kind].filter((spec) => spec.key !== first.key)];
}

interface EffectFieldsProps {
  kind: EffectKind;
  values: Record<string, unknown>;
  onTune: (patch: EffectPatch, key: string) => void;
}

export function EffectFields({ kind, values, onTune }: EffectFieldsProps) {
  const defaults = createEffect(kind) as unknown as Record<string, unknown>;
  return (
    <>
      {paramOrder(kind).map((spec) =>
        spec.type === "toggle" ? (
          <Choice
            key={spec.key}
            label={capital(spec.label)}
            items={SWITCH}
            value={values[spec.key] ? "on" : "off"}
            onChange={(value) => onTune({ [spec.key]: value === "on" }, spec.key)}
          />
        ) : (
          <Field
            key={spec.key}
            label={capital(spec.label)}
            value={Number(values[spec.key] ?? 0)}
            {...paramField(spec)}
            reset={Number(defaults[spec.key] ?? 0)}
            onChange={(value) => onTune({ [spec.key]: value }, spec.key)}
          />
        ),
      )}
    </>
  );
}

const ICONS = {
  play: <path d="M5 3.5v9l7.5-4.5z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />,
  copy: (
    <>
      <rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H4.5A1.5 1.5 0 0 0 3 3v4.5A1.5 1.5 0 0 0 4.5 9H5" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </>
  ),
  remove: <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />,
  up: <path d="M4.5 10l3.5-3.5 3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />,
  down: <path d="M4.5 6.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />,
} as const;

function IconButton({
  icon,
  label,
  danger,
  disabled,
  shortcut,
  onClick,
}: {
  icon: keyof typeof ICONS;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.iconButton}
      aria-label={label}
      title={label}
      aria-keyshortcuts={shortcut}
      data-danger={danger ? "" : undefined}
      disabled={disabled}
      onClick={onClick}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        {ICONS[icon]}
      </svg>
    </button>
  );
}

type CueEdit = (update: (cue: PackCue) => PackCue, group?: string) => void;

interface EffectBlockProps {
  slot: EffectSlot;
  enter: boolean;
  index: number;
  count: number;
  scope: EffectScope;
  onSelect: (id: string) => void;
  onCue: CueEdit;
}

function EffectBlock({ slot, enter, index, count, scope, onSelect, onCue }: EffectBlockProps) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={styles.effect}
      layout={reduced ? false : "position"}
      initial={reduced || !enter ? false : { opacity: 0, height: 0, marginTop: -14, overflow: "clip" }}
      animate={{ opacity: 1, height: "auto", marginTop: 0, transitionEnd: { overflow: "visible" } }}
      exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, height: 0, marginTop: -14, overflow: "clip" }}
      transition={reduced ? INSTANT : { layout: RESIZE, height: RESIZE, marginTop: RESIZE, default: FADE }}
    >
      <div className={styles.effectHead}>
        <button type="button" className={styles.effectName} onClick={() => onSelect(slot.id)} aria-label={`Show only ${slot.kind}`}>
          <span className={styles.effectIndex}>{index + 1}</span>
          {slot.kind}
        </button>
        <span className={styles.effectHint}>
          {FX_HINTS[slot.kind]} · {EFFECT_MODES[slot.kind]}
        </span>
        <div className={styles.actions}>
          <IconButton
            icon="up"
            label={`Move ${slot.kind} earlier`}
            disabled={index === 0}
            onClick={() => onCue((cue) => moveEffect(cue, slot.id, scope, index - 1), `move:${slot.id}`)}
          />
          <IconButton
            icon="down"
            label={`Move ${slot.kind} later`}
            disabled={index === count - 1}
            onClick={() => onCue((cue) => moveEffect(cue, slot.id, scope, index + 1), `move:${slot.id}`)}
          />
          <IconButton icon="remove" label={`Remove ${slot.kind}`} danger onClick={() => onCue((cue) => removeEffect(cue, slot.id))} />
        </div>
      </div>
      <div className={styles.fields}>
        <EffectFields
          kind={slot.kind}
          values={slot as unknown as Record<string, unknown>}
          onTune={(patch, key) => onCue((cue) => updateEffect(cue, slot.id, patch), `fx:${slot.id}:${key}`)}
        />
      </div>
    </motion.div>
  );
}

interface EffectListProps {
  cue: PackCue;
  scope: EffectScope;
  row: string;
  label: string;
  fresh: string | null;
  onSelect: (id: string) => void;
  onCue: CueEdit;
  onTry: (row: string, slot: EffectSlot) => void;
}

function EffectList({ cue, scope, row, label, fresh, onSelect, onCue, onTry }: EffectListProps) {
  const effects = effectsIn(cue, scope);
  const [born] = useState(() => new Set(effectsIn(cue, scope).map((slot) => slot.id)));
  const [menu, setMenu] = useState(false);
  const plus = useRef<HTMLButtonElement>(null);

  return (
    <div className={styles.effectList}>
      <div className={styles.effectListHead}>
        <span className={styles.effectListTitle}>→ effects{effects.length ? <span> <TextMorph as="span" respectReducedMotion>{String(effects.length)}</TextMorph></span> : null}</span>
        <button ref={plus} type="button" className={styles.addButton} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <svg className={styles.addIcon} width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          Add effect
        </button>
        <AnimatePresence>
          {menu ? (
            <EffectMenu
              label={`Add an effect to ${label}`}
              anchor={plus}
              className={styles.inlineMenu}
              onPick={(kind) => {
                const slot = createEffect(kind);
                onCue((current) => addEffect(current, scope, slot));
                setMenu(false);
                onTry(row, slot);
                plus.current?.focus();
              }}
              onTry={(kind) => onTry(row, createEffect(kind))}
              onClose={(refocus) => {
                setMenu(false);
                if (refocus) plus.current?.focus();
              }}
            />
          ) : null}
        </AnimatePresence>
      </div>
      {effects.length === 0 ? (
        <p className={styles.empty}>No effects yet. They run in order, top to bottom.</p>
      ) : (
        <AnimatePresence>
          {effects.map((slot, index) => (
            <EffectBlock key={slot.id} slot={slot} enter={!born.has(slot.id) || slot.id === fresh} index={index} count={effects.length} scope={scope} onSelect={onSelect} onCue={onCue} />
          ))}
        </AnimatePresence>
      )}
    </div>
  );
}

function Resizer({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const element = inner.current;
    const box = outer.current;
    if (!element || !box) return;
    const observer = new ResizeObserver(() => {
      const next = element.offsetHeight;
      if (Math.abs(box.offsetHeight - next) > 0.5) box.style.overflow = "hidden";
      setHeight(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      ref={outer}
      className={styles.inspectorBody}
      initial={false}
      animate={{ height }}
      transition={reduced ? INSTANT : RESIZE}
      onAnimationComplete={() => {
        if (outer.current) outer.current.style.overflow = "";
      }}
    >
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

interface Crumb {
  key: string;
  label: ReactNode;
  hue?: string;
  target?: string | null;
}

export interface InspectorProps {
  cue: PackCue;
  selected: string | null;
  span: number;
  space: string | null;
  fresh: string | null;
  onSelect: (id: string | null) => void;
  onCue: CueEdit;
  onAudition: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRemoveClip: (id: string) => void;
  onTry: (row: string, slot: EffectSlot) => void;
}

export function Inspector({ cue, selected, span, space, fresh, onSelect, onCue, onAudition, onDuplicate, onRemoveClip, onTry }: InspectorProps) {
  const reduced = useReducedMotion();
  const clip = cue.clips.find((item) => item.id === selected) ?? null;
  const found = !clip && selected && selected !== OUT ? findEffect(cue, selected) : null;
  const host = found && !("cue" in found.scope) ? (cue.clips.find((item) => "clip" in found.scope && item.id === found.scope.clip) ?? null) : null;
  const out = selected === OUT || (found !== null && host === null);

  const crumbs: Crumb[] = [{ key: "cue", label: cue.name, target: null }];
  if (clip) crumbs.push({ key: clip.id, label: rowName(clip), hue: SPEC[clip.kind].hue });
  else if (found && host) crumbs.push({ key: host.id, label: rowName(host), hue: SPEC[host.kind].hue, target: host.id });
  else if (out) crumbs.push({ key: OUT, label: "out", target: OUT });
  if (found) crumbs.push({ key: found.slot.id, label: found.slot.kind });
  const last = crumbs.length - 1;

  const removeSlot = (id: string) => {
    const at = findEffect(cue, id);
    if (!at) return;
    const list = effectsIn(cue, at.scope);
    const neighbour = list[at.index + 1] ?? list[at.index - 1];
    onCue((current) => removeEffect(current, id));
    onSelect(neighbour?.id ?? ("cue" in at.scope ? OUT : at.scope.clip));
  };

  let hint: ReactNode = <TextMorph as="span" respectReducedMotion>{`${cue.clips.length} ${cue.clips.length === 1 ? "layer" : "layers"}`}</TextMorph>;
  let actions: ReactNode = null;
  let body: ReactNode;
  let bodyKey: string;

  if (clip) {
    hint = SPEC[clip.kind].hint;
    actions = (
      <>
        <IconButton icon="play" label="Solo" onClick={() => onAudition(clip.id)} />
        <IconButton icon="copy" label="Duplicate" shortcut="Meta+D" onClick={() => onDuplicate(clip.id)} />
        <IconButton icon="remove" label="Remove" shortcut="Delete" danger onClick={() => onRemoveClip(clip.id)} />
      </>
    );
    bodyKey = clip.id;
    body = (
      <>
        <div className={styles.fields}>
          <ClipFields
            clip={clip}
            span={span}
            onEdit={(update, field) => onCue((current) => editClip(current, clip.id, update), `${clip.id}:${field}`)}
          />
        </div>
        <EffectList cue={cue} scope={{ clip: clip.id }} row={clip.id} label={rowName(clip)} fresh={fresh} onSelect={onSelect} onCue={onCue} onTry={onTry} />
      </>
    );
  } else if (found) {
    const slot = found.slot;
    hint = `on ${host ? rowName(host) : "out"} · ${FX_HINTS[slot.kind]}`;
    actions = (
      <>
        <IconButton icon="play" label="Solo" onClick={() => onAudition(slot.id)} />
        <IconButton icon="copy" label="Duplicate" shortcut="Meta+D" onClick={() => onDuplicate(slot.id)} />
        <IconButton icon="remove" label="Remove" shortcut="Delete" danger onClick={() => removeSlot(slot.id)} />
      </>
    );
    bodyKey = slot.id;
    body = (
      <div className={styles.fields}>
        <EffectFields
          kind={slot.kind}
          values={slot as unknown as Record<string, unknown>}
          onTune={(patch, key) => onCue((current) => updateEffect(current, slot.id, patch), `fx:${slot.id}:${key}`)}
        />
      </div>
    );
  } else {
    bodyKey = "cue";
    body = (
      <>
        <div className={styles.fields}>
          <Field
            label="Gain"
            value={cue.gain}
            scale={{ min: 0.25, max: 3, step: 0.01 }}
            format={fixed(2)}
            reset={1}
            onChange={(gain) => onCue((current) => (current.gain === gain ? current : { ...current, gain }), `${cue.id}:gain`)}
          />
          <Field
            label="Space"
            value={cueRoom(cue)}
            scale={ROOM_RANGE}
            format={fixed(2)}
            unit="×"
            reset={1}
            onChange={(amount) => onCue((current) => withRoom(current, amount), `room:${cue.id}`)}
          />
          <span className={styles.fieldNote}>
            {space ? `How much this cue rings into the pack's ${space}.` : "The pack has no space, so this does nothing until you pick one."}
          </span>
        </div>
        <EffectList cue={cue} scope={CUE_SCOPE} row={OUT} label="the cue output" fresh={fresh} onSelect={onSelect} onCue={onCue} onTry={onTry} />
      </>
    );
  }

  return (
    <section className={styles.inspector} aria-label="Inspector">
      <div className={styles.inspectorHead}>
        <nav aria-label="Selection" className={styles.crumbs}>
          <ol>
            <AnimatePresence initial={false} mode="popLayout">
              {crumbs.map((crumb, index) => (
                <motion.li
                  key={`${index}:${crumb.key}`}
                  initial={reduced ? false : { opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0, transition: INSTANT } : { opacity: 0, x: -4 }}
                  transition={reduced ? INSTANT : FADE}
                >
                  {index ? (
                    <span className={styles.crumbSep} aria-hidden="true">
                      /
                    </span>
                  ) : null}
                  {index === last ? (
                    <span className={styles.crumb} aria-current="location">
                      {crumb.hue ? <span className={styles.swatch} style={{ "--hue": crumb.hue } as CSSProperties} /> : null}
                      {crumb.label}
                    </span>
                  ) : (
                    <button type="button" className={styles.crumb} onClick={() => onSelect(crumb.target ?? null)}>
                      {crumb.hue ? <span className={styles.swatch} style={{ "--hue": crumb.hue } as CSSProperties} /> : null}
                      {crumb.label}
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        </nav>
        <span className={styles.inspectorHint}>{hint}</span>
        <div className={styles.actions}>{actions}</div>
      </div>
      <Resizer>
        <motion.div
          key={bodyKey}
          className={styles.inspectorContent}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={reduced ? INSTANT : FADE}
        >
          {body}
        </motion.div>
      </Resizer>
    </section>
  );
}
