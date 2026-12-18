import { envelopeLength, resolveEnvelope, scheduleEnvelope, stretchEnvelope, type Envelope } from "./envelope.js";
import type { EnvelopeOptions, FilterOptions, Layer, LayerBase, LayerVoice, Modulation, RenderContext } from "./types.js";

const STOP_PADDING = 0.05;
const STOP_FADE = 0.006;
const MODULATION_FADE_IN = 0.12;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

// Web Audio throws on NaN and Infinity, so an option that isn't a finite number falls back to its default
export const finite = (value: number | undefined, fallback: number): number =>
  value !== undefined && Number.isFinite(value) ? value : fallback;

export function clampFrequency(context: BaseAudioContext, frequency: number): number {
  return clamp(frequency, 10, (context.sampleRate / 2) * 0.95);
}

export function glide(
  context: BaseAudioContext,
  param: AudioParam,
  from: number,
  to: number | undefined,
  duration: number,
  start: number,
): void {
  param.setValueAtTime(clampFrequency(context, from), start);
  if (to === undefined) return;
  param.exponentialRampToValueAtTime(clampFrequency(context, to), start + Math.max(0.001, duration));
}

export function modulate(
  rc: RenderContext,
  modulation: Modulation,
  target: AudioParam,
  depth: number,
): OscillatorNode {
  const { context, time } = rc;
  const lfo = context.createOscillator();
  lfo.frequency.value = modulation.rate;
  const amount = context.createGain();
  const onset = time + (modulation.delay ?? 0) * rc.stretch;
  amount.gain.setValueAtTime(0, time);
  amount.gain.setValueAtTime(0, onset);
  amount.gain.linearRampToValueAtTime(depth, onset + MODULATION_FADE_IN);
  lfo.connect(amount).connect(target);
  lfo.start(time);
  return lfo;
}

export function createFilter(rc: RenderContext, filter: FilterOptions, env: Envelope): BiquadFilterNode {
  const { context, time } = rc;
  const node = context.createBiquadFilter();
  node.type = filter.type ?? "lowpass";
  const scale = (filter.track === false ? 1 : rc.pitch) * rc.force;
  const glideTo = filter.glideTo === undefined ? undefined : filter.glideTo * scale;
  const glideTime = (filter.glideTime === undefined ? env.attack + env.decay : filter.glideTime * rc.stretch);
  glide(context, node.frequency, filter.frequency * scale, glideTo, glideTime, time);
  if (filter.q !== undefined) node.Q.value = filter.q;
  return node;
}

export interface ChainOptions extends LayerBase {
  filter?: FilterOptions;
  tremolo?: Modulation;
}

export interface Chain {
  readonly input: AudioNode;
  readonly env: Envelope;
  voice(sources: AudioScheduledSourceNode[]): LayerVoice;
}

export function buildChain(rc: RenderContext, options: ChainOptions, baseEnv: Envelope): Chain {
  const { context, time } = rc;
  const env = stretchEnvelope(baseEnv, rc.stretch);
  const amp = context.createGain();
  const scheduled = scheduleEnvelope(amp.gain, env, env.peak * rc.force, time, rc.held);

  if (options.pan) {
    const panner = context.createStereoPanner();
    panner.pan.value = clamp(options.pan, -1, 1);
    amp.connect(panner).connect(rc.destination);
  } else {
    amp.connect(rc.destination);
  }

  let input: AudioNode = amp;
  const modulators: AudioScheduledSourceNode[] = [];

  if (options.tremolo && options.tremolo.depth > 0) {
    const depth = clamp(options.tremolo.depth, 0, 1);
    const tremolo = context.createGain();
    tremolo.gain.value = 1 - depth / 2;
    modulators.push(modulate(rc, options.tremolo, tremolo.gain, depth / 2));
    tremolo.connect(input);
    input = tremolo;
  }

  if (options.filter) {
    const filter = createFilter(rc, options.filter, env);
    filter.connect(input);
    input = filter;
  }

  return {
    input,
    env,
    voice(sources) {
      const all = [...sources, ...modulators];
      const stopAt = (at: number) => {
        for (const source of all) {
          try {
            source.stop(at);
          } catch {}
        }
      };
      if (Number.isFinite(scheduled.end)) stopAt(scheduled.end + STOP_PADDING);
      return {
        get end() {
          return scheduled.end;
        },
        release(at) {
          const end = scheduled.release(at);
          if (Number.isFinite(end)) stopAt(end + STOP_PADDING);
          return end;
        },
        stop(at) {
          amp.gain.cancelScheduledValues(at);
          amp.gain.setTargetAtTime(0, at, STOP_FADE);
          stopAt(at + STOP_FADE * 8);
        },
      };
    },
  };
}

export function defineLayer(
  kind: string,
  options: LayerBase,
  defaults: EnvelopeOptions,
  render: (rc: RenderContext, env: Envelope) => LayerVoice,
): Layer {
  const env = resolveEnvelope(options, defaults);
  return {
    kind,
    offset: Math.max(0, options.offset ?? 0),
    length: envelopeLength(env),
    ...(options.from ? { from: options.from } : {}),
    render: (rc) => render(rc, env),
  };
}
