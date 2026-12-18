import { defineEffect, type Effect } from "../core/effect.js";

export interface SaturateOptions {
  drive?: number;
  tone?: number;
  mix?: number;
}

const CURVE_POINTS = 2049;

export function saturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const amount = Math.max(0.01, drive);
  const norm = Math.tanh(amount);
  return Float32Array.from({ length: CURVE_POINTS }, (_, i) => {
    const x = (2 * i) / (CURVE_POINTS - 1) - 1;
    return Math.tanh(amount * x) / norm;
  });
}

export function saturate(options: SaturateOptions = {}): Effect {
  const drive = options.drive ?? 2;
  return defineEffect({
    kind: "saturate",
    mode: "insert",
    mix: options.mix ?? 1,
    build(context) {
      const shaper = context.createWaveShaper();
      shaper.curve = saturationCurve(drive);
      shaper.oversample = "2x";
      const tone = context.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = options.tone ?? 8000;
      const trim = context.createGain();
      trim.gain.value = 1 / Math.sqrt(Math.max(1, drive));
      shaper.connect(tone).connect(trim);
      return { input: shaper, output: trim };
    },
  });
}
