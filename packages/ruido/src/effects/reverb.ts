import { defineEffect, type Effect } from "../core/effect.js";
import { seeded } from "../core/random.js";

export interface ReverbOptions {
  decay?: number;
  predelay?: number;
  damping?: number;
  width?: number;
  tone?: number;
  mix?: number;
  seed?: number;
}

const EARLY_TAPS = 10;
const EARLY_WINDOW = 0.045;

export function fillImpulse(
  left: Float32Array,
  right: Float32Array,
  rate: number,
  { decay = 1.2, predelay = 0.01, damping = 0.5, width = 1, seed = 7 }: ReverbOptions,
): void {
  const fall = Math.log(1000) / Math.max(0.05, decay);
  const darken = 1 + damping * 12;
  const start = Math.floor(predelay * rate);
  const channels = [left, right];
  channels.forEach((data, channel) => {
    const random = seeded(seed + channel * 7919);
    let low = 0;
    let energy = 0;
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      const coefficient = Math.exp((-darken * t) / Math.max(0.05, decay));
      low += coefficient * (random() * 2 - 1 - low);
      data[i] = low * Math.exp(-fall * t);
    }
    for (let tap = 0; tap < EARLY_TAPS; tap++) {
      const at = start + Math.floor(random() * EARLY_WINDOW * rate);
      if (at < data.length) data[at] = (data[at] ?? 0) + (random() * 2 - 1) * 0.6 * (1 - tap / EARLY_TAPS);
    }
    for (let i = 0; i < data.length; i++) energy += (data[i] ?? 0) ** 2;
    const scale = energy > 0 ? 1 / Math.sqrt(energy) : 0;
    for (let i = 0; i < data.length; i++) data[i] = (data[i] ?? 0) * scale;
  });
  const blend = Math.min(1, Math.max(0, width));
  for (let i = 0; i < right.length; i++) {
    const l = left[i] ?? 0;
    const r = right[i] ?? 0;
    const mid = (l + r) / 2;
    left[i] = mid + (l - mid) * blend;
    right[i] = mid + (r - mid) * blend;
  }
}

export function reverb(options: ReverbOptions = {}): Effect {
  const decay = options.decay ?? 1.2;
  const predelay = options.predelay ?? 0.01;
  return defineEffect({
    kind: "reverb",
    mode: "send",
    mix: options.mix ?? 0.25,
    tail: decay + predelay,
    build(context) {
      const rate = context.sampleRate;
      const length = Math.max(1, Math.ceil((decay + predelay) * rate));
      const impulse = context.createBuffer(2, length, rate);
      fillImpulse(impulse.getChannelData(0), impulse.getChannelData(1), rate, options);
      const tone = context.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = options.tone ?? 6000;
      tone.Q.value = 0.5;
      const convolver = context.createConvolver();
      convolver.normalize = false;
      convolver.buffer = impulse;
      tone.connect(convolver);
      return { input: tone, output: convolver };
    },
  });
}

export function room(options: ReverbOptions = {}): Effect {
  return reverb({ decay: 0.32, predelay: 0.008, damping: 0.6, tone: 3800, mix: 0.08, ...options });
}

export function hall(options: ReverbOptions = {}): Effect {
  return reverb({ decay: 2.4, predelay: 0.025, damping: 0.45, tone: 5000, mix: 0.22, ...options });
}
