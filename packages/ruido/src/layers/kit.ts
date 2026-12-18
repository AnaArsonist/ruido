import type { Layer, LayerBase, NoiseColor } from "../core/types.js";
import { noise } from "./noise.js";
import { tone } from "./tone.js";

export type KitOptions = LayerBase & { q?: number; color?: NoiseColor };

const KNOCK_DROP = 1.6;
const KNOCK_DROP_TIME = 0.018;

export function knock(frequency: number, options: LayerBase = {}): Layer {
  return tone({
    attack: 0.001,
    decay: 0.03,
    peak: 0.2,
    ...options,
    frequency: frequency * KNOCK_DROP,
    glideTo: frequency,
    glideTime: KNOCK_DROP_TIME,
  });
}

export function tick(frequency: number, options: KitOptions = {}): Layer {
  return noise({ type: "bandpass", q: 1.2, attack: 0.0008, decay: 0.005, peak: 0.25, ...options, frequency });
}

export function click(frequency: number, options: KitOptions = {}): Layer[] {
  const peak = options.peak ?? 0.3;
  return [
    noise({ type: "bandpass", q: 8, attack: 0.0008, decay: 0.006, ...options, peak, frequency }),
    noise({ type: "bandpass", q: 2, attack: 0.0008, decay: 0.006, ...options, peak: peak * 0.5, frequency: frequency * 0.66 }),
  ];
}

export function air(from: number, to: number, options: KitOptions = {}): Layer {
  const decay = options.decay ?? 0.2;
  return noise({
    type: "bandpass",
    q: 1.4,
    attack: 0.012,
    peak: 0.2,
    color: "pink",
    ...options,
    decay,
    frequency: from,
    glideTo: to,
    glideTime: options.attack !== undefined ? options.attack + decay : 0.012 + decay,
  });
}

export function thud(frequency: number, options: KitOptions = {}): Layer {
  return noise({ type: "lowpass", q: 0.7, attack: 0.001, decay: 0.05, peak: 0.3, color: "brown", ...options, frequency });
}
