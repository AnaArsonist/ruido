import { buildChain, defineLayer, glide, modulate } from "../core/layer.js";
import { timeConstant } from "../core/envelope.js";
import type { FilterOptions, Layer, LayerBase, Modulation } from "../core/types.js";

export interface FmOptions extends LayerBase {
  frequency: number;
  ratio?: number;
  index?: number;
  indexTo?: number;
  indexTime?: number;
  waveform?: "sine" | "triangle" | "square" | "sawtooth";
  modulatorWaveform?: "sine" | "triangle" | "square" | "sawtooth";
  glideTo?: number;
  glideTime?: number;
  vibrato?: Modulation;
  tremolo?: Modulation;
  filter?: FilterOptions;
}

export function fm(options: FmOptions): Layer {
  const ratio = options.ratio ?? 2;
  const index = options.index ?? 2;

  return defineLayer("fm", options, {}, (rc, baseEnv) => {
    const chain = buildChain(rc, options, baseEnv);
    const { context, time } = rc;
    const frequency = options.frequency * rc.pitch;
    const glideTo = options.glideTo === undefined ? undefined : options.glideTo * rc.pitch;
    const glideTime = options.glideTime === undefined ? chain.env.attack + chain.env.decay : options.glideTime * rc.stretch;

    const carrier = context.createOscillator();
    carrier.type = options.waveform ?? "sine";
    glide(context, carrier.frequency, frequency, glideTo, glideTime, time);

    const modulator = context.createOscillator();
    modulator.type = options.modulatorWaveform ?? "sine";
    glide(context, modulator.frequency, frequency * ratio, glideTo === undefined ? undefined : glideTo * ratio, glideTime, time);

    const deviation = context.createGain();
    const brightness = Math.sqrt(rc.force);
    const peakDeviation = index * frequency * ratio * brightness;
    deviation.gain.setValueAtTime(peakDeviation, time);
    if (options.indexTo !== undefined) {
      const indexTime = (options.indexTime ?? chain.env.decay) * rc.stretch;
      deviation.gain.setTargetAtTime(options.indexTo * frequency * ratio * brightness, time, timeConstant(indexTime));
    }

    modulator.connect(deviation).connect(carrier.frequency);
    const sources: AudioScheduledSourceNode[] = [carrier, modulator];
    if (options.vibrato && options.vibrato.depth > 0) {
      sources.push(modulate(rc, options.vibrato, carrier.detune, options.vibrato.depth));
      sources.push(modulate(rc, options.vibrato, modulator.detune, options.vibrato.depth));
    }
    carrier.connect(chain.input);
    carrier.start(time);
    modulator.start(time);
    return chain.voice(sources);
  });
}
