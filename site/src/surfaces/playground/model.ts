import { defineCue, defineTheme, glass, type Cue, type Effect, type Layer, type Theme } from "@anaarsonist/ruido";
import { echo, hall, reverb, room, saturate } from "@anaarsonist/ruido/effects";
import { air, click, fm, knock, noise, struck, thud, tick, tone, type MaterialName } from "@anaarsonist/ruido/layers";

export type PartKind = "tone" | "fm" | "noise" | "struck" | "knock" | "tick" | "click" | "air" | "thud";
export type EffectKind = "room" | "hall" | "reverb" | "echo" | "saturate";
export type Waveform = "sine" | "triangle" | "square" | "sawtooth";
export type FilterType = "lowpass" | "bandpass" | "highpass";
export type Color = "white" | "pink" | "brown";
export type From = "normal" | "strong";

export interface Clip {
  id: string;
  kind: PartKind;
  offset: number;
  attack: number;
  decay: number;
  peak: number;
  frequency: number;
  to?: number;
  waveform?: Waveform;
  ratio?: number;
  index?: number;
  material?: MaterialName;
  type?: FilterType;
  q?: number;
  color?: Color;
  pan?: number;
  from?: From;
  effects?: EffectSlot[];
}

export type ReverbKind = "room" | "hall" | "reverb";

export interface ReverbValues {
  mix: number;
  decay: number;
  predelay: number;
  damping: number;
  width: number;
  tone: number;
  seed: number;
}

export interface EchoValues {
  mix: number;
  time: number;
  feedback: number;
  tone: number;
  spread: boolean;
}

export interface SaturateValues {
  mix: number;
  drive: number;
  tone: number;
}

export type EffectValuesOf<K extends EffectKind> = { kind: K } & (K extends ReverbKind ? ReverbValues : K extends "echo" ? EchoValues : SaturateValues);
export type EffectSlot = { [K in EffectKind]: { id: string } & EffectValuesOf<K> }[EffectKind];

export type EffectParam = keyof ReverbValues | keyof EchoValues | keyof SaturateValues;
export type EffectPatch = Partial<ReverbValues & EchoValues & SaturateValues>;

export type EffectScope = { cue: true } | { clip: string };
export const CUE_SCOPE: EffectScope = { cue: true };

export interface PackCue {
  id: string;
  name: string;
  gain: number;
  room?: number;
  clips: Clip[];
  effects: EffectSlot[];
}

export type SpaceKind = "room" | "hall" | "reverb";

export type SpaceSlot = { kind: SpaceKind; mix: number } & Partial<Omit<ReverbValues, "mix">>;

export interface Pack {
  name: string;
  space?: SpaceSlot | null;
  cues: PackCue[];
}

export const SPACE_KINDS: SpaceKind[] = ["room", "hall", "reverb"];
export const SPACE_DEFAULTS: Record<SpaceKind, SpaceSlot> = {
  room: { kind: "room", mix: 0.08 },
  hall: { kind: "hall", mix: 0.22 },
  reverb: { kind: "reverb", mix: 0.25 },
};

const spaceValues = (slot: SpaceSlot): EffectValuesOf<SpaceKind> => ({ ...LIBRARY_DEFAULTS[slot.kind], ...slot });

export function spaceCall(slot: SpaceSlot): Call {
  return effectCall({ id: "space", ...spaceValues(slot) } as EffectSlot);
}

function patchSpace(slot: SpaceSlot, patch: EffectPatch): SpaceSlot {
  const values = patched(spaceValues(slot), patch) as unknown as Record<string, number>;
  const defaults = LIBRARY_DEFAULTS[slot.kind] as unknown as Record<string, number>;
  const next: Record<string, unknown> = { kind: slot.kind, mix: values.mix };
  for (const spec of EFFECT_PARAMS[slot.kind]) if (spec.key !== "mix" && values[spec.key] !== defaults[spec.key]) next[spec.key] = values[spec.key];
  const same = Object.keys(next).length === Object.keys(slot).length && Object.entries(next).every(([key, value]) => (slot as Record<string, unknown>)[key] === value);
  return same ? slot : (next as SpaceSlot);
}

export const ROOM_RANGE = { min: 0, max: 4, step: 0.01 };
export const cueRoom = (cue: Pick<PackCue, "room">) => round(Math.min(ROOM_RANGE.max, Math.max(ROOM_RANGE.min, cue.room ?? 1)), 2);

export function previewTheme(space: SpaceSlot | null | undefined): Theme {
  return defineTheme({
    name: "ruido-playground-preview",
    extends: glass,
    ...(space === undefined ? {} : { space: space ? effectFromCall(spaceCall(space)) : null }),
    cues: {},
  });
}

export interface PartSpec {
  kind: PartKind;
  hint: string;
  hue: string;
  make: () => Omit<Clip, "id" | "offset">;
}

export const PART_SPECS: PartSpec[] = [
  { kind: "knock", hint: "Short pitched body", hue: "#f0b67a", make: () => ({ kind: "knock", frequency: 300, attack: 0.001, decay: 0.03, peak: 0.16 }) },
  { kind: "tick", hint: "Bright noise tick", hue: "#f5d76e", make: () => ({ kind: "tick", frequency: 3000, attack: 0.0008, decay: 0.005, peak: 0.12 }) },
  { kind: "click", hint: "Two-band click", hue: "#ff9fb2", make: () => ({ kind: "click", frequency: 2200, attack: 0.0008, decay: 0.006, peak: 0.14 }) },
  { kind: "thud", hint: "Low, dark noise", hue: "#d39a6a", make: () => ({ kind: "thud", frequency: 300, attack: 0.001, decay: 0.06, peak: 0.3 }) },
  { kind: "tone", hint: "Oscillator with glide", hue: "#84caff", make: () => ({ kind: "tone", frequency: 880, attack: 0.002, decay: 0.2, peak: 0.05, waveform: "sine" }) },
  { kind: "fm", hint: "FM bells and plucks", hue: "#c7a4ff", make: () => ({ kind: "fm", frequency: 440, attack: 0.002, decay: 0.4, peak: 0.05, ratio: 2, index: 2 }) },
  { kind: "struck", hint: "Modal glass, wood, bells", hue: "#7fe0d0", make: () => ({ kind: "struck", frequency: 1200, attack: 0.0025, decay: 0.5, peak: 0.04, material: "glass" }) },
  { kind: "noise", hint: "Filtered noise", hue: "#b4b4b4", make: () => ({ kind: "noise", frequency: 3000, attack: 0.002, decay: 0.05, peak: 0.08, type: "bandpass", color: "white" }) },
  { kind: "air", hint: "Swept breath", hue: "#9ad9ff", make: () => ({ kind: "air", frequency: 800, to: 4000, attack: 0.012, decay: 0.2, peak: 0.05 }) },
];

export const SPEC: Record<PartKind, PartSpec> = Object.fromEntries(PART_SPECS.map((spec) => [spec.kind, spec])) as Record<PartKind, PartSpec>;

export const EFFECT_KINDS: EffectKind[] = ["room", "hall", "reverb", "echo", "saturate"];

export interface EffectParamSpec {
  key: EffectParam;
  label: string;
  type: "number" | "toggle";
  min: number;
  max: number;
  step?: number;
  log?: boolean;
  unit?: "s" | "ms" | "hz" | "x";
  places: number;
  always?: boolean;
}

const MIX: EffectParamSpec = { key: "mix", label: "mix", type: "number", min: 0, max: 1, step: 0.01, places: 2 };
const TONE: EffectParamSpec = { key: "tone", label: "tone", type: "number", min: 200, max: 20000, log: true, unit: "hz", places: 1 };

const REVERB_PARAMS: readonly EffectParamSpec[] = [
  { key: "decay", label: "decay", type: "number", min: 0.05, max: 8, log: true, unit: "s", places: 3 },
  { key: "predelay", label: "predelay", type: "number", min: 0, max: 0.25, step: 0.001, unit: "ms", places: 4 },
  { key: "damping", label: "damping", type: "number", min: 0, max: 1, step: 0.01, places: 2 },
  { key: "width", label: "width", type: "number", min: 0, max: 1, step: 0.01, places: 2 },
  TONE,
  { key: "seed", label: "seed", type: "number", min: 0, max: 999, step: 1, places: 0 },
  { ...MIX, always: true },
];

export const EFFECT_PARAMS: Record<EffectKind, readonly EffectParamSpec[]> = {
  room: REVERB_PARAMS,
  hall: REVERB_PARAMS,
  reverb: REVERB_PARAMS,
  echo: [
    { key: "time", label: "time", type: "number", min: 0.01, max: 2, log: true, unit: "ms", places: 3, always: true },
    { key: "feedback", label: "feedback", type: "number", min: 0, max: 0.9, step: 0.01, places: 2, always: true },
    TONE,
    { key: "spread", label: "spread", type: "toggle", min: 0, max: 1, places: 0 },
    { ...MIX, always: true },
  ],
  saturate: [
    { key: "drive", label: "drive", type: "number", min: 0.1, max: 12, log: true, unit: "x", places: 2, always: true },
    TONE,
    MIX,
  ],
};

export const EFFECT_MODES: Record<EffectKind, "send" | "insert"> = { room: "send", hall: "send", reverb: "send", echo: "send", saturate: "insert" };

export const LIBRARY_DEFAULTS: { [K in EffectKind]: EffectValuesOf<K> } = {
  room: { kind: "room", mix: 0.08, decay: 0.32, predelay: 0.008, damping: 0.6, width: 1, tone: 3800, seed: 7 },
  hall: { kind: "hall", mix: 0.22, decay: 2.4, predelay: 0.025, damping: 0.45, width: 1, tone: 5000, seed: 7 },
  reverb: { kind: "reverb", mix: 0.25, decay: 1.2, predelay: 0.01, damping: 0.5, width: 1, tone: 6000, seed: 7 },
  echo: { kind: "echo", mix: 0.2, time: 0.16, feedback: 0.35, tone: 3000, spread: true },
  saturate: { kind: "saturate", mix: 1, drive: 2, tone: 8000 },
};

const EFFECT_DEFAULTS: { [K in EffectKind]: EffectValuesOf<K> } = {
  room: { ...LIBRARY_DEFAULTS.room, mix: 0.15 },
  hall: { ...LIBRARY_DEFAULTS.hall, mix: 0.25 },
  reverb: { ...LIBRARY_DEFAULTS.reverb, mix: 0.2 },
  echo: { ...LIBRARY_DEFAULTS.echo, time: 0.12, feedback: 0.4 },
  saturate: { ...LIBRARY_DEFAULTS.saturate, drive: 3 },
};

export function roundParam(spec: EffectParamSpec, value: number): number {
  if (spec.unit === "hz") return roundFrequency(value);
  if (spec.unit === "ms") return roundTime(value);
  return round(value, spec.places);
}

function clampParam(spec: EffectParamSpec, value: unknown): number | boolean | undefined {
  if (spec.type === "toggle") return typeof value === "boolean" ? value : undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(spec.max, Math.max(spec.min, value));
  return spec.step === 1 ? Math.round(clamped) : clamped;
}

function patched<T extends { kind: EffectKind }>(slot: T, patch: EffectPatch | Record<string, unknown> | undefined): T {
  if (!patch) return slot;
  const next: Record<string, unknown> = { ...slot };
  let changed = false;
  for (const spec of EFFECT_PARAMS[slot.kind]) {
    const value = clampParam(spec, (patch as Record<string, unknown>)[spec.key]);
    if (value === undefined || value === next[spec.key]) continue;
    next[spec.key] = value;
    changed = true;
  }
  return changed ? (next as T) : slot;
}

export function createEffect(kind: EffectKind, values?: EffectPatch): EffectSlot {
  return { id: uid("e"), ...patched(EFFECT_DEFAULTS[kind], values) } as EffectSlot;
}

const effect = createEffect;

export const copyEffect = (slot: EffectSlot): EffectSlot => ({ ...slot, id: uid("e") });

export function copyClip(source: Clip, values: Partial<Clip> = {}): Clip {
  const next: Clip = { ...source, ...values, id: uid("c") };
  if (next.effects?.length) next.effects = next.effects.map(copyEffect);
  else delete next.effects;
  return next;
}

const BUILTIN_NAMES = ["tap", "select", "toggle", "open", "close", "success", "warning", "error", "notify", "type", "loading"];

export const HELPER_DEFAULTS: Partial<Record<PartKind, { attack: number; decay: number }>> = {
  knock: { attack: 0.001, decay: 0.03 },
  tick: { attack: 0.0008, decay: 0.005 },
  click: { attack: 0.0008, decay: 0.006 },
  thud: { attack: 0.001, decay: 0.05 },
  air: { attack: 0.012, decay: 0.2 },
};

const CORE_DEFAULTS = { attack: 0.002 };
const STRUCK_ATTACK = 0.0025;

let counter = 0;
export const uid = (prefix: string) => `${prefix}${(++counter).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const round = (value: number, places: number) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export const roundTime = (seconds: number) => round(seconds, seconds < 0.01 ? 4 : 3);
const roundPeak = (peak: number) => round(peak, peak < 0.01 ? 4 : 3);
export const roundFrequency = (hz: number) => (hz >= 100 ? Math.round(hz) : round(hz, 1));

export interface Call {
  name: string;
  positional: number[];
  options: Record<string, unknown>;
}

export const isCall = (input: unknown): input is Call =>
  !!input && typeof input === "object" && "name" in input && "positional" in input && "options" in input;

export function valueText(input: unknown): string {
  if (Array.isArray(input)) return `[${input.map(valueText).join(", ")}]`;
  if (isCall(input)) return callText(input);
  return JSON.stringify(input);
}

function objectText(options: Record<string, unknown>): string {
  const entries = Object.entries(options);
  if (entries.length === 0) return "{}";
  return `{ ${entries.map(([name, item]) => `${name}: ${valueText(item)}`).join(", ")} }`;
}

export function callText(call: Call): string {
  const args = [...call.positional.map(String)];
  if (Object.keys(call.options).length || call.positional.length === 0) args.push(objectText(call.options));
  return `${call.name}(${args.join(", ")})`;
}

function envelope(clip: Clip, defaults: { attack: number; decay?: number }, options: Record<string, unknown>) {
  if (clip.offset > 0) options.offset = roundTime(clip.offset);
  if (roundTime(clip.attack) !== defaults.attack) options.attack = roundTime(clip.attack);
  if (defaults.decay === undefined || roundTime(clip.decay) !== defaults.decay) options.decay = roundTime(clip.decay);
  options.peak = roundPeak(clip.peak);
  if (clip.pan) options.pan = round(clip.pan, 2);
  if (clip.from) options.from = clip.from;
  if (clip.effects?.length) options.effects = clip.effects.map(effectCall);
  return options;
}

export function callFor(clip: Clip): Call {
  const frequency = roundFrequency(clip.frequency);
  switch (clip.kind) {
    case "knock":
    case "tick":
    case "click":
    case "thud": {
      const options: Record<string, unknown> = {};
      if ((clip.kind === "tick" || clip.kind === "click" || clip.kind === "thud") && clip.q !== undefined) options.q = round(clip.q, 2);
      return { name: clip.kind, positional: [frequency], options: envelope(clip, HELPER_DEFAULTS[clip.kind]!, options) };
    }
    case "air":
      return { name: "air", positional: [frequency, roundFrequency(clip.to ?? clip.frequency * 4)], options: envelope(clip, HELPER_DEFAULTS.air!, {}) };
    case "tone": {
      const options: Record<string, unknown> = { frequency };
      if (clip.waveform && clip.waveform !== "sine") options.waveform = clip.waveform;
      if (clip.to !== undefined) options.glideTo = roundFrequency(clip.to);
      return { name: "tone", positional: [], options: envelope(clip, CORE_DEFAULTS, options) };
    }
    case "fm": {
      const options: Record<string, unknown> = { frequency, ratio: round(clip.ratio ?? 2, 2), index: round(clip.index ?? 2, 2) };
      if (clip.waveform && clip.waveform !== "sine") options.waveform = clip.waveform;
      if (clip.to !== undefined) options.glideTo = roundFrequency(clip.to);
      return { name: "fm", positional: [], options: envelope(clip, CORE_DEFAULTS, options) };
    }
    case "noise": {
      const options: Record<string, unknown> = { type: clip.type ?? "bandpass", frequency };
      if (clip.q !== undefined) options.q = round(clip.q, 2);
      if (clip.color && clip.color !== "white") options.color = clip.color;
      if (clip.to !== undefined) options.glideTo = roundFrequency(clip.to);
      return { name: "noise", positional: [], options: envelope(clip, CORE_DEFAULTS, options) };
    }
    case "struck":
      return {
        name: "struck",
        positional: [],
        options: envelope(clip, { attack: STRUCK_ATTACK }, { frequency, material: clip.material ?? "glass" }),
      };
  }
}

type Builder = (...args: never[]) => Layer | Layer[];
const BUILDERS: Record<PartKind, Builder> = { tone, fm, noise, struck, knock, tick, click, air, thud } as unknown as Record<PartKind, Builder>;

function clipLayers(clip: Clip): Layer[] {
  const call = callFor(clip);
  const options = Array.isArray(call.options.effects) ? { ...call.options, effects: (call.options.effects as Call[]).map(effectFromCall) } : call.options;
  const args = call.positional.length ? [...call.positional, options] : [options];
  const built = (BUILDERS[clip.kind] as (...input: unknown[]) => Layer | Layer[])(...args);
  return Array.isArray(built) ? built : [built];
}

export function effectCall(slot: EffectSlot): Call {
  const options: Record<string, unknown> = {};
  const values = slot as unknown as Record<string, number | boolean>;
  const defaults = LIBRARY_DEFAULTS[slot.kind] as unknown as Record<string, number | boolean>;
  for (const spec of EFFECT_PARAMS[slot.kind]) {
    const raw = values[spec.key] ?? defaults[spec.key];
    const value = typeof raw === "number" ? roundParam(spec, raw) : raw;
    if (spec.always || value !== defaults[spec.key]) options[spec.key] = value;
  }
  return { name: slot.kind, positional: [], options };
}

const EFFECT_BUILDERS: Record<EffectKind, (options: never) => Effect> = { room, hall, reverb, echo, saturate };
const BUILT_EFFECTS = new Map<string, Effect>();

export function effectFromCall(call: Call): Effect {
  const key = callText(call);
  let built = BUILT_EFFECTS.get(key);
  if (!built) {
    built = (EFFECT_BUILDERS[call.name as EffectKind] as (options: Record<string, unknown>) => Effect)(call.options);
    BUILT_EFFECTS.set(key, built);
  }
  return built;
}

function buildEffect(slot: EffectSlot): Effect {
  return effectFromCall(effectCall(slot));
}

export function buildCue(cue: PackCue, only?: string): Cue {
  const clips = only ? cue.clips.filter((clip) => clip.id === only) : cue.clips;
  return defineCue({
    gain: round(cue.gain, 2),
    room: cueRoom(cue),
    layers: clips.map(clipLayers),
    effects: cue.effects.map(buildEffect),
  });
}

export function effectsIn(cue: PackCue, scope: EffectScope): EffectSlot[] {
  if ("cue" in scope) return cue.effects;
  return cue.clips.find((clip) => clip.id === scope.clip)?.effects ?? [];
}

function setEffects(cue: PackCue, scope: EffectScope, effects: EffectSlot[]): PackCue {
  if ("cue" in scope) return { ...cue, effects };
  if (!cue.clips.some((clip) => clip.id === scope.clip)) return cue;
  return {
    ...cue,
    clips: cue.clips.map((clip) => {
      if (clip.id !== scope.clip) return clip;
      const next: Clip = { ...clip, effects };
      if (!effects.length) delete next.effects;
      return next;
    }),
  };
}

export function findEffect(cue: PackCue, id: string): { scope: EffectScope; index: number; slot: EffectSlot } | null {
  const index = cue.effects.findIndex((slot) => slot.id === id);
  if (index !== -1) return { scope: CUE_SCOPE, index, slot: cue.effects[index]! };
  for (const clip of cue.clips) {
    const at = clip.effects?.findIndex((slot) => slot.id === id) ?? -1;
    if (at !== -1) return { scope: { clip: clip.id }, index: at, slot: clip.effects![at]! };
  }
  return null;
}

const sameScope = (a: EffectScope, b: EffectScope) => ("cue" in a ? "cue" in b : !("cue" in b) && a.clip === b.clip);

export function addEffect(cue: PackCue, scope: EffectScope, input: EffectKind | EffectSlot, index?: number): PackCue {
  if (!("cue" in scope) && !cue.clips.some((clip) => clip.id === scope.clip)) return cue;
  const slot = typeof input === "string" ? createEffect(input) : input;
  const list = [...effectsIn(cue, scope)];
  list.splice(Math.min(list.length, Math.max(0, index ?? list.length)), 0, slot);
  return setEffects(cue, scope, list);
}

export function removeEffect(cue: PackCue, id: string): PackCue {
  const found = findEffect(cue, id);
  if (!found) return cue;
  return setEffects(cue, found.scope, effectsIn(cue, found.scope).filter((slot) => slot.id !== id));
}

export function moveEffect(cue: PackCue, id: string, scope: EffectScope, index: number): PackCue {
  const found = findEffect(cue, id);
  if (!found) return cue;
  if (!("cue" in scope) && !cue.clips.some((clip) => clip.id === scope.clip)) return cue;
  const without = removeEffect(cue, id);
  const target = effectsIn(without, scope);
  const at = Math.min(target.length, Math.max(0, Math.round(index)));
  if (sameScope(found.scope, scope) && at === found.index) return cue;
  return addEffect(without, scope, found.slot, at);
}

export function updateEffect(cue: PackCue, id: string, patch: EffectPatch): PackCue {
  const found = findEffect(cue, id);
  if (!found) return cue;
  const next = patched(found.slot, patch);
  if (next === found.slot) return cue;
  return setEffects(cue, found.scope, effectsIn(cue, found.scope).map((slot) => (slot.id === id ? next : slot)));
}

export function editClip(cue: PackCue, id: string, update: (clip: Clip) => Clip): PackCue {
  let changed = false;
  const clips = cue.clips.map((clip) => {
    if (clip.id !== id) return clip;
    const next = update(clip);
    if (next !== clip) changed = true;
    return next;
  });
  return changed ? { ...cue, clips } : cue;
}

export function clipLength(clip: Clip): number {
  return clip.attack + clip.decay;
}

export function cueEnd(cue: PackCue): number {
  return cue.clips.reduce((end, clip) => Math.max(end, clip.offset + clipLength(clip)), 0);
}

export function createClip(kind: PartKind, offset = 0): Clip {
  return { id: uid("c"), offset: Math.max(0, offset), ...SPEC[kind].make() };
}

const clip = (kind: PartKind, values: Partial<Clip> = {}): Clip => ({ ...createClip(kind), ...values });

export function starterPack(): Pack {
  return {
    name: "my pack",
    cues: [
      {
        id: uid("q"),
        name: "tap",
        gain: 1,
        effects: [],
        clips: [
          clip("tick", { frequency: 4500, decay: 0.005, peak: 0.12 }),
          clip("struck", { frequency: 1175, material: "glass", decay: 0.18, peak: 0.07 }),
          clip("knock", { frequency: 300, decay: 0.026, peak: 0.16 }),
        ],
      },
      {
        id: uid("q"),
        name: "select",
        gain: 1.2,
        effects: [],
        clips: [
          clip("tick", { frequency: 2800, q: 2.2, decay: 0.0075, peak: 0.22 }),
          clip("knock", { frequency: 415, decay: 0.02, peak: 0.24 }),
          clip("struck", { frequency: 1661, material: "glass", decay: 0.06, peak: 0.025, offset: 0.01 }),
        ],
      },
      {
        id: uid("q"),
        name: "success",
        gain: 1.3,
        effects: [effect("room")],
        clips: [
          clip("struck", { frequency: 1047, material: "glass", decay: 0.35, peak: 0.05 }),
          clip("struck", { frequency: 1568, material: "glass", decay: 0.5, peak: 0.05, offset: 0.09 }),
          clip("knock", { frequency: 260, decay: 0.03, peak: 0.12 }),
        ],
      },
      {
        id: uid("q"),
        name: "error",
        gain: 1.4,
        effects: [effect("saturate", { drive: 2.5 })],
        clips: [
          clip("fm", { frequency: 196, ratio: 1.5, index: 3, decay: 0.16, peak: 0.07 }),
          clip("fm", { frequency: 156, ratio: 1.5, index: 3, decay: 0.24, peak: 0.07, offset: 0.11 }),
          clip("thud", { frequency: 280, decay: 0.05, peak: 0.2 }),
        ],
      },
    ],
  };
}

export const TEMPLATES: Record<string, () => Omit<PackCue, "id" | "name">> = {
  blank: () => ({ gain: 1, effects: [], clips: [] }),
  bell: () => ({
    gain: 1,
    effects: [effect("hall", { mix: 0.3 })],
    clips: [
      clip("fm", { frequency: 660, ratio: 3.5, index: 3.5, decay: 1.6, peak: 0.06 }),
      clip("struck", { frequency: 1320, material: "bell", decay: 1.4, peak: 0.04 }),
      clip("noise", { type: "highpass", frequency: 6000, decay: 0.01, peak: 0.08 }),
    ],
  }),
  pluck: () => ({
    gain: 1.6,
    effects: [effect("room")],
    clips: [
      clip("fm", { frequency: 392, ratio: 1, index: 3, attack: 0.001, decay: 0.45, peak: 0.08 }),
      clip("tone", { frequency: 784, waveform: "triangle", decay: 0.2, peak: 0.03 }),
      clip("tick", { frequency: 3000, decay: 0.003, peak: 0.1 }),
    ],
  }),
  zap: () => ({
    gain: 1,
    effects: [effect("echo", { time: 0.11, feedback: 0.45, mix: 0.25 })],
    clips: [
      clip("tone", { frequency: 2400, to: 90, waveform: "sawtooth", decay: 0.3, peak: 0.03 }),
      clip("noise", { type: "bandpass", frequency: 5000, to: 400, decay: 0.15, peak: 0.08 }),
    ],
  }),
  drip: () => ({
    gain: 1.4,
    effects: [],
    clips: [
      clip("tone", { frequency: 500, to: 1500, decay: 0.12, peak: 0.09 }),
      clip("struck", { frequency: 1900, material: "glass", decay: 0.25, peak: 0.025, offset: 0.04 }),
      clip("knock", { frequency: 220, decay: 0.02, peak: 0.08 }),
    ],
  }),
  thump: () => ({
    gain: 1.5,
    effects: [effect("saturate", { drive: 4 })],
    clips: [
      clip("tone", { frequency: 150, to: 45, decay: 0.35, peak: 0.25 }),
      clip("thud", { frequency: 400, decay: 0.06, peak: 0.35 }),
      clip("click", { frequency: 2200, peak: 0.15 }),
    ],
  }),
};

export const TEMPLATE_NAMES = Object.keys(TEMPLATES);

export function replaceWithTemplate(cue: PackCue, name: string): PackCue {
  const make = TEMPLATES[name];
  if (!make) return cue;
  return { id: cue.id, name: cue.name, ...make() };
}

const CUE_NAME = /^[A-Za-z_$][\w$-]*$/;

export function cueNameProblem(name: string, others: readonly string[]): string | null {
  if (name === "__proto__") return "Reserved name";
  if (!CUE_NAME.test(name)) return "Letters, digits, - and _";
  if (others.includes(name)) return "Already in this pack";
  return null;
}

export const cleanCueName = (text: string) => text.replace(/\s+/g, "-").slice(0, 32);

export function copyCue(pack: Pack, source: PackCue): PackCue {
  const used = new Set(pack.cues.map((cue) => cue.name));
  const base = `${source.name.slice(0, 26)}-copy`;
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base}${n}`;
  return { ...source, id: uid("q"), name, clips: source.clips.map((clip) => copyClip(clip)), effects: source.effects.map(copyEffect) };
}

export function nextCueName(pack: Pack): string {
  const used = new Set(pack.cues.map((cue) => cue.name));
  const free = BUILTIN_NAMES.find((name) => !used.has(name));
  if (free) return free;
  let n = 1;
  while (used.has(`cue${n}`)) n++;
  return `cue${n}`;
}

const KINDS = new Set<string>(PART_SPECS.map((spec) => spec.kind));
const EFFECTS = new Set<string>(EFFECT_KINDS);
const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

function sanitizeEffects(input: unknown, ids: Set<string>): EffectSlot[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((item): EffectSlot[] => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Record<string, unknown>;
    if (typeof raw.kind !== "string" || !EFFECTS.has(raw.kind)) return [];
    const slot = createEffect(raw.kind as EffectKind, raw as EffectPatch);
    if (typeof raw.id === "string" && raw.id && !ids.has(raw.id)) slot.id = raw.id;
    ids.add(slot.id);
    return [slot];
  });
}

export function sanitize(input: unknown): Pack | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { name?: unknown; cues?: unknown };
  if (!Array.isArray(raw.cues)) return null;
  const ids = new Set<string>();
  const cues = raw.cues.flatMap((value): PackCue[] => {
    if (!value || typeof value !== "object") return [];
    const cue = value as Record<string, unknown>;
    if (typeof cue.name !== "string" || cue.name === "__proto__" || !cue.name.trim()) return [];
    const clips = (Array.isArray(cue.clips) ? cue.clips : []).flatMap((item): Clip[] => {
      if (!item || typeof item !== "object" || !KINDS.has((item as Clip).kind)) return [];
      const c = item as Clip;
      const base = SPEC[c.kind].make();
      const next: Clip = {
        ...base,
        ...c,
        id: typeof c.id === "string" ? c.id : uid("c"),
        offset: Math.max(0, finite(c.offset, 0)),
        attack: Math.max(0.0005, finite(c.attack, base.attack)),
        decay: Math.max(0.001, finite(c.decay, base.decay)),
        peak: Math.max(0, finite(c.peak, base.peak)),
        frequency: Math.max(10, finite(c.frequency, base.frequency)),
      };
      const effects = sanitizeEffects(c.effects, ids);
      if (effects.length) next.effects = effects;
      else delete next.effects;
      return [next];
    });
    const effects = sanitizeEffects(cue.effects, ids);
    const next: PackCue = { id: typeof cue.id === "string" ? cue.id : uid("q"), name: cue.name.slice(0, 32), gain: finite(cue.gain, 1), clips, effects };
    const room = Math.min(ROOM_RANGE.max, Math.max(ROOM_RANGE.min, finite(cue.room, 1)));
    if (room !== 1) next.room = room;
    return [next];
  });
  if (cues.length === 0) return null;
  const space = (input as { space?: unknown }).space as SpaceSlot | null | undefined;
  const pack: Pack = { name: typeof raw.name === "string" ? raw.name : "my pack", cues };
  if (space === null) pack.space = null;
  else if (space && SPACE_KINDS.includes(space.kind) && Number.isFinite(space.mix))
    pack.space = patchSpace({ kind: space.kind, mix: Math.min(1, Math.max(0, space.mix)) }, space as unknown as EffectPatch);
  return pack;
}
