import type { Effect } from "./effect.js";

export type Emphasis = "subtle" | "normal" | "strong";

export type NoiseColor = "white" | "pink" | "brown";

export interface EnvelopeOptions {
  attack?: number;
  decay?: number;
  sustain?: number;
  release?: number;
  hold?: number;
  peak?: number;
}

export interface LayerBase extends EnvelopeOptions {
  offset?: number;
  from?: "normal" | "strong";
  pan?: number;
  effects?: readonly Effect[];
}

export interface FilterOptions {
  type?: BiquadFilterType;
  frequency: number;
  q?: number;
  glideTo?: number;
  glideTime?: number;
  track?: boolean;
}

export interface Modulation {
  rate: number;
  depth: number;
  delay?: number;
}

export interface RenderContext {
  context: BaseAudioContext;
  destination: AudioNode;
  time: number;
  pitch: number;
  force: number;
  stretch: number;
  held: boolean;
  random: () => number;
  noise: (color: NoiseColor) => AudioBuffer;
}

export interface LayerVoice {
  readonly end: number;
  release(at: number): number;
  stop(at: number): void;
}

export interface Layer {
  readonly kind: string;
  readonly offset: number;
  readonly length: number;
  readonly from?: "normal" | "strong";
  readonly effects?: readonly Effect[];
  render(rc: RenderContext): LayerVoice;
}

export type LayerInput = Layer | readonly LayerInput[];

export interface Variation {
  pitch?: number;
  level?: number;
  time?: number;
}

export interface KeyTweak {
  pitch?: number;
  emphasis?: Emphasis;
  volume?: number;
}

export interface CueDefinition {
  layers: readonly LayerInput[];
  gain?: number;
  vary?: Variation;
  room?: number;
  retrigger?: "replace" | "stack";
  minInterval?: number;
  effects?: readonly Effect[];
  keys?: Readonly<Record<string, KeyTweak | CueDefinition | Cue>>;
  release?: CueDefinition | Cue;
}

export interface Cue {
  readonly layers: readonly Layer[];
  readonly gain: number;
  readonly vary?: Variation;
  readonly room: number;
  readonly retrigger: "replace" | "stack";
  readonly minInterval: number;
  readonly effects: readonly Effect[];
  readonly keys?: Readonly<Record<string, KeyTweak | Cue>>;
  readonly release?: Cue;
  readonly __ruido: "cue";
}

export interface Theme {
  readonly name: string;
  readonly cues: Readonly<Record<string, Cue>>;
  readonly gain: number;
  readonly room: number;
  readonly space: Effect | null;
  readonly __ruido: "theme";
}

export type BuiltinCue =
  | "tap"
  | "type"
  | "select"
  | "toggle"
  | "open"
  | "close"
  | "success"
  | "warning"
  | "error"
  | "notify"
  | "loading";

export type CueName = BuiltinCue | (string & {});

export interface PlayOptions {
  emphasis?: Emphasis;
  volume?: number;
  pitch?: number;
  pan?: number;
  theme?: string | Theme;
  delay?: number;
  stretch?: number;
}

export interface Handle {
  readonly playing: boolean;
  release(): void;
  stop(): void;
}
