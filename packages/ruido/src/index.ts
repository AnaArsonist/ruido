export { play, start, stopAll, setEnabled, isEnabled, setVolume, getVolume, unlock } from "./core/engine.js";
export { setTheme, getTheme, registerTheme, listThemes } from "./core/registry.js";
export { defineCue, defineTheme, isCue, isTheme, cueLength, type ThemeDefinition } from "./core/cue.js";
export { defineEffect, type Effect, type EffectDefinition, type EffectNodes } from "./core/effect.js";
export { defineLayer, buildChain, type Chain, type ChainOptions } from "./core/layer.js";
export { renderToBuffer, type RenderOptions } from "./core/offline.js";
export { bind, attach, attrs, type SoundParam, type Trigger } from "./core/bind.js";
export { glass } from "./themes/glass.js";
export type {
  BuiltinCue,
  Cue,
  CueDefinition,
  CueName,
  Emphasis,
  EnvelopeOptions,
  FilterOptions,
  Handle,
  KeyTweak,
  Layer,
  LayerBase,
  LayerInput,
  LayerVoice,
  Modulation,
  NoiseColor,
  PlayOptions,
  RenderContext,
  Theme,
  Variation,
} from "./core/types.js";

export const cues = [
  "tap",
  "type",
  "select",
  "toggle",
  "open",
  "close",
  "success",
  "warning",
  "error",
  "notify",
  "loading",
] as const;
