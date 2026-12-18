import { buildChain, defineLayer } from "../core/layer.js";
import type { Layer, LayerBase, Modulation, NoiseColor } from "../core/types.js";

export interface NoiseOptions extends LayerBase {
  color?: NoiseColor;
  type?: BiquadFilterType;
  frequency?: number;
  q?: number;
  glideTo?: number;
  glideTime?: number;
  track?: boolean;
  tremolo?: Modulation;
}

export function noise(options: NoiseOptions = {}): Layer {
  const filter =
    options.frequency === undefined
      ? undefined
      : {
          type: options.type ?? "bandpass",
          frequency: options.frequency,
          ...(options.q !== undefined ? { q: options.q } : {}),
          ...(options.glideTo !== undefined ? { glideTo: options.glideTo } : {}),
          ...(options.glideTime !== undefined ? { glideTime: options.glideTime } : {}),
          ...(options.track !== undefined ? { track: options.track } : {}),
        };

  return defineLayer("noise", options, { decay: 0.02 }, (rc, baseEnv) => {
    const chain = buildChain(rc, { ...options, ...(filter ? { filter } : {}) }, baseEnv);
    const buffer = rc.noise(options.color ?? "white");
    const source = rc.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(chain.input);
    source.start(rc.time, rc.random() * buffer.duration);
    return chain.voice([source]);
  });
}
