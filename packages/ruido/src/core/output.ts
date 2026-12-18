import { seeded } from "./random.js";
import type { NoiseColor } from "./types.js";

export interface Bus {
  readonly input: GainNode;
  readonly level: GainNode;
}

const SUBSONIC_HZ = 35;
const CLIP_KNEE = 0.75;
const CLIP_POINTS = 2049;
const NOISE_SECONDS = 2;

function softClip(level: number): number {
  const over = Math.abs(level) - CLIP_KNEE;
  if (over <= 0) return level;
  const shoulder = 1 - CLIP_KNEE;
  return Math.sign(level) * (CLIP_KNEE + shoulder * Math.tanh(over / shoulder));
}

export function createBus(context: BaseAudioContext, volume = 1): Bus {
  const input = context.createGain();
  const level = context.createGain();
  level.gain.value = volume;

  const subsonic = context.createBiquadFilter();
  subsonic.type = "highpass";
  subsonic.frequency.value = SUBSONIC_HZ;
  subsonic.Q.value = 0.5;

  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 8;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.002;
  compressor.release.value = 0.12;

  const clip = context.createWaveShaper();
  clip.curve = Float32Array.from({ length: CLIP_POINTS }, (_, i) => softClip((2 * i) / (CLIP_POINTS - 1) - 1));

  input.connect(subsonic).connect(compressor).connect(clip).connect(level).connect(context.destination);
  return { input, level };
}

const noiseCache = new WeakMap<BaseAudioContext, Map<NoiseColor, AudioBuffer>>();
const NOISE_SEEDS: Record<NoiseColor, number> = { white: 1, pink: 2, brown: 3 };

export function fillNoise(data: Float32Array, color: NoiseColor, seed = NOISE_SEEDS[color]): void {
  const random = seeded(seed);
  if (color === "white") {
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    return;
  }
  if (color === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < data.length; i++) {
      const white = random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return;
  }
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
}

export function getNoise(context: BaseAudioContext, color: NoiseColor): AudioBuffer {
  let cache = noiseCache.get(context);
  if (!cache) noiseCache.set(context, (cache = new Map()));
  const cached = cache.get(color);
  if (cached) return cached;
  const length = Math.max(1, Math.floor(NOISE_SECONDS * context.sampleRate));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  fillNoise(buffer.getChannelData(0), color);
  cache.set(color, buffer);
  return buffer;
}
