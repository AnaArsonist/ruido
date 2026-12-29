import type { EnvelopeOptions } from "./types.js";

export interface Envelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  hold: number;
  peak: number;
}

const LN_1000 = Math.log(1000);

export const timeConstant = (seconds: number): number => Math.max(seconds, 1e-4) / LN_1000;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function resolveEnvelope(options: EnvelopeOptions, defaults: EnvelopeOptions = {}): Envelope {
  const pick = (key: keyof EnvelopeOptions, fallback: number) => options[key] ?? defaults[key] ?? fallback;
  return {
    attack: Math.max(0.0005, pick("attack", 0.002)),
    decay: Math.max(0.001, pick("decay", 0.2)),
    sustain: clamp(pick("sustain", 0), 0, 1),
    release: Math.max(0.005, pick("release", 0.15)),
    hold: Math.max(0, pick("hold", 0.4)),
    peak: Math.max(0, pick("peak", 0.2)),
  };
}

export function stretchEnvelope(env: Envelope, stretch: number): Envelope {
  if (stretch === 1) return env;
  return {
    ...env,
    attack: env.attack * stretch,
    decay: env.decay * stretch,
    release: env.release * stretch,
    hold: env.hold * stretch,
  };
}

export function envelopeLength(env: Envelope): number {
  return env.sustain > 0 ? env.attack + env.hold + env.release : env.attack + env.decay;
}

export function envelopeValue(env: Envelope, peak: number, elapsed: number): number {
  if (elapsed <= 0) return 0;
  if (elapsed < env.attack) return (peak * elapsed) / env.attack;
  const target = env.sustain * peak;
  return target + (peak - target) * Math.exp(-(elapsed - env.attack) / timeConstant(env.decay));
}

export interface ScheduledEnvelope {
  readonly end: number;
  release(at: number): number;
  cut(at: number): void;
}

export function scheduleEnvelope(
  param: AudioParam,
  env: Envelope,
  peak: number,
  start: number,
  held: boolean,
): ScheduledEnvelope {
  param.setValueAtTime(0, start);
  param.linearRampToValueAtTime(peak, start + env.attack);
  param.setTargetAtTime(env.sustain * peak, start + env.attack, timeConstant(env.decay));

  let end = env.sustain > 0 ? Infinity : start + env.attack + env.decay;
  let released = false;
  let rampEnd = start + env.attack;

  const cut = (at: number): void => {
    param.cancelScheduledValues(at);
    if (at <= start || at >= rampEnd) return;
    param.linearRampToValueAtTime(envelopeValue(env, peak, at - start), at);
    rampEnd = at;
  };

  const release = (at: number): number => {
    if (released || env.sustain === 0) return end;
    released = true;
    const time = Math.max(at, start);
    cut(time);
    param.setValueAtTime(envelopeValue(env, peak, time - start), time);
    param.setTargetAtTime(0, time, timeConstant(env.release));
    end = time + env.release;
    return end;
  };

  if (!held && env.sustain > 0) release(start + env.attack + env.hold);

  return {
    get end() {
      return end;
    },
    release,
    cut,
  };
}
