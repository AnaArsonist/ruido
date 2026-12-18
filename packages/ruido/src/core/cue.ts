import { room } from "../effects/reverb.js";
import type { Effect } from "./effect.js";
import type { Cue, CueDefinition, Emphasis, Layer, LayerInput, Theme } from "./types.js";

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

export function defineCue(definition: CueDefinition | Cue): Cue {
  if (isCue(definition)) return definition;
  return {
    layers: flatten(definition.layers),
    gain: definition.gain ?? 1,
    ...(definition.vary ? { vary: definition.vary } : {}),
    room: definition.room ?? 1,
    retrigger: definition.retrigger ?? "replace",
    minInterval: definition.minInterval ?? 0.02,
    effects: definition.effects ?? [],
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
  return Math.max(...layers.map((layer) => (layer.offset + layer.length) * stretch));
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
