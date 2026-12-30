import { room } from "../effects/reverb.js";
import type { Effect } from "./effect.js";
import type { Cue, CueDefinition, Emphasis, KeyTweak, Layer, LayerInput, Theme } from "./types.js";

export const EMPHASIS_GAIN: Record<Emphasis, number> = { subtle: 0.8, normal: 1, strong: 1.12 };

const RANK: Record<Emphasis, number> = { subtle: 0, normal: 1, strong: 2 };

export const defaultSpace: Effect = room();

function flatten(inputs: readonly LayerInput[], into: Layer[] = []): Layer[] {
  for (const input of inputs) {
    if (Array.isArray(input)) flatten(input as readonly LayerInput[], into);
    else into.push(input as Layer);
  }
  return into;
}

export function isCue(value: unknown): value is Cue {
  return typeof value === "object" && value !== null && (value as { __ruido?: unknown }).__ruido === "cue";
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === "object" && value !== null && (value as { __ruido?: unknown }).__ruido === "theme";
}

type KeySound = KeyTweak | CueDefinition | Cue;

function isDefinition(sound: KeySound): sound is CueDefinition | Cue {
  return "layers" in sound;
}

function defineKeys(keys: Readonly<Record<string, KeySound>>): Record<string, KeyTweak | Cue> {
  return Object.fromEntries(Object.entries(keys).map(([key, sound]) => [key, isDefinition(sound) ? defineCue(sound) : sound]));
}

function isFinished(cue: Cue): boolean {
  if (cue.release && !isCue(cue.release)) return false;
  return Object.values(cue.keys ?? {}).every((sound) => !isDefinition(sound) || isCue(sound));
}

export function defineCue(definition: CueDefinition | Cue): Cue {
  if (isCue(definition) && isFinished(definition)) return definition;
  return {
    layers: flatten(definition.layers),
    gain: definition.gain ?? 1,
    ...(definition.vary ? { vary: definition.vary } : {}),
    room: definition.room ?? 1,
    retrigger: definition.retrigger ?? "replace",
    minInterval: definition.minInterval ?? 0.02,
    effects: definition.effects ?? [],
    ...(definition.keys ? { keys: defineKeys(definition.keys) } : {}),
    ...(definition.release ? { release: defineCue(definition.release) } : {}),
    __ruido: "cue",
  };
}

export function arrange(layers: readonly Layer[], emphasis: Emphasis): Layer[] {
  const rank = RANK[emphasis] ?? RANK.normal;
  return layers.filter((layer) => !layer.from || RANK[layer.from] <= rank);
}

export function cueLength(cue: Cue, emphasis: Emphasis = "strong", stretch = 1): number {
  const layers = arrange(cue.layers, emphasis);
  if (layers.length === 0) return 0;
  return layers.reduce((end, layer) => Math.max(end, (layer.offset + layer.length) * stretch), -Infinity);
}

export interface ThemeDefinition {
  name: string;
  cues: Record<string, Cue | CueDefinition>;
  extends?: Theme;
  gain?: number;
  room?: number;
  space?: Effect | null;
}

export function defineTheme(definition: ThemeDefinition): Theme {
  const base = definition.extends;
  const cues: Record<string, Cue> = { ...(base?.cues ?? {}) };
  for (const [name, cue] of Object.entries(definition.cues)) cues[name] = defineCue(cue);
  return {
    name: definition.name,
    cues,
    gain: definition.gain ?? base?.gain ?? 1,
    room: definition.room ?? base?.room ?? 1,
    space: definition.space !== undefined ? definition.space : (base?.space ?? defaultSpace),
    __ruido: "theme",
  };
}

export interface Tails {
  readonly tail: number;
  readonly linger: number;
}

function chainTails(effects: readonly Effect[], start: number): Tails {
  let linger = start;
  let tail = start;
  for (const effect of effects) {
    if (effect.mode === "insert") linger += effect.tail;
    else if (effect.mix > 0) tail = Math.max(tail, linger + effect.tail);
  }
  return { tail: Math.max(tail, linger), linger };
}

export function activeSpace(cue: Cue, theme: Theme): Effect | null {
  return theme.space && theme.space.mix * cue.room * theme.room > 0 ? theme.space : null;
}

export function effectTails(cue: Cue, layers: readonly Layer[], space: Effect | null): Tails {
  let tail = 0;
  let groups = 0;
  const seen = new Set<readonly Effect[]>();
  for (const layer of layers) {
    if (!layer.effects?.length || seen.has(layer.effects)) continue;
    seen.add(layer.effects);
    const group = chainTails(layer.effects, 0);
    tail = Math.max(tail, group.tail);
    groups = Math.max(groups, group.linger);
  }
  const chain = chainTails(cue.effects, groups);
  tail = Math.max(tail, chain.tail, space ? chain.linger + space.tail : 0);
  return { tail, linger: chain.linger };
}

export function cueTail(cue: Cue, emphasis: Emphasis, space: Effect | null): number {
  return effectTails(cue, arrange(cue.layers, emphasis), space).tail;
}
