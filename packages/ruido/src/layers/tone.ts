import { buildChain, defineLayer, glide, modulate } from "../core/layer.js";
import type { FilterOptions, Layer, LayerBase, Modulation } from "../core/types.js";

export interface ToneOptions extends LayerBase {
  frequency: number;
  waveform?: "sine" | "triangle" | "square" | "sawtooth";
  detune?: number;
  glideTo?: number;
  glideTime?: number;
  vibrato?: Modulation;
  tremolo?: Modulation;
  filter?: FilterOptions;
}

export function tone(options: ToneOptions): Layer {
  return defineLayer("tone", options, {}, (rc, baseEnv) => {
    const chain = buildChain(rc, options, baseEnv);
    const { context, time } = rc;
    const oscillator = context.createOscillator();
    oscillator.type = options.waveform ?? "sine";
    const glideTime = options.glideTime === undefined ? chain.env.attack + chain.env.decay : options.glideTime * rc.stretch;
    glide(
      context,
      oscillator.frequency,
      options.frequency * rc.pitch,
      options.glideTo === undefined ? undefined : options.glideTo * rc.pitch,
      glideTime,
      time,
    );
    if (options.detune) oscillator.detune.value = options.detune;
    const sources: AudioScheduledSourceNode[] = [oscillator];
    if (options.vibrato && options.vibrato.depth > 0) {
      sources.push(modulate(rc, options.vibrato, oscillator.detune, options.vibrato.depth));
    }
    oscillator.connect(chain.input);
    oscillator.start(time);
    return chain.voice(sources);
  });
}
