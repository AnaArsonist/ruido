import type { AudioContextConstructor, AudioHost, OfflineAudioContextConstructor } from "./host.js";

const COMPRESSOR_MAKEUP = 1.551;
const IDLE_AFTER = 30_000;
const RESUME_TIMEOUT = 3000;

type ContextClass = new (...args: any[]) => BaseAudioContext;

function adapt(Base: ContextClass): ContextClass {
  return class extends Base {
    override createDynamicsCompressor(): DynamicsCompressorNode {
      const makeup = this.createGain();
      makeup.gain.value = COMPRESSOR_MAKEUP;
      const param = () => ({ value: 0 });
      return Object.assign(makeup, {
        threshold: param(),
        knee: param(),
        ratio: param(),
        attack: param(),
        release: param(),
        reduction: 0,
      }) as unknown as DynamicsCompressorNode;
    }

    override createBufferSource(): AudioBufferSourceNode {
      const source = super.createBufferSource();
      const start = source.start.bind(source);
      source.start = (...args: Parameters<AudioBufferSourceNode["start"]>) => {
        if (source.loop && !source.loopEnd && source.buffer) source.loopEnd = source.buffer.duration;
        start(...args);
      };
      return source;
    }

    override createConvolver(): ConvolverNode {
      const convolver = super.createConvolver();
      convolver.channelCount = 2;
      convolver.channelCountMode = "explicit";
      return convolver;
    }

    override createBiquadFilter(): BiquadFilterNode {
      const filter = super.createBiquadFilter();
      const { frequency } = filter;
      const schedule = frequency.setValueAtTime.bind(frequency);
      let primed = false;
      frequency.setValueAtTime = (value: number, time: number) => {
        if (!primed) {
          primed = true;
          frequency.value = value;
        }
        return schedule(value, time);
      };
      return filter;
    }

    override createWaveShaper(): WaveShaperNode {
      const shaper = super.createWaveShaper();
      Object.defineProperty(shaper, "oversample", { value: "none", writable: true });
      return shaper;
    }
  };
}

export function nativeHost(audio: { AudioContext: unknown; OfflineAudioContext: unknown }): AudioHost {
  return {
    AudioContext: adapt(audio.AudioContext as ContextClass) as unknown as AudioContextConstructor,
    OfflineAudioContext: adapt(audio.OfflineAudioContext as ContextClass) as unknown as OfflineAudioContextConstructor,
    idleAfter: IDLE_AFTER,
    resumeTimeout: RESUME_TIMEOUT,
    beforePlay: (context) => void context.resume().catch(() => {}),
  };
}
