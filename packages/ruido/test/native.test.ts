import { afterEach, expect, it, vi } from "vitest";
import { asContext, FakeContext } from "./fake-audio";

const contexts: NativeContext[] = [];

class NativeContext extends FakeContext {
  constructor() {
    super();
    contexts.push(this);
  }
  resumed = 0;
  suspended = 0;
  resumeDelay = 0;
  resume() {
    this.resumed++;
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        this.state = "running";
        resolve();
      }, this.resumeDelay);
    });
  }
  suspend() {
    this.suspended++;
    this.state = "suspended";
    return Promise.resolve();
  }
}

class ColdContext extends NativeContext {
  override state = "suspended";
  override resumeDelay = 1000;
}
Object.defineProperty(NativeContext.prototype, "createDynamicsCompressor", { value: undefined, writable: true });

vi.mock("react-native-audio-api", () => ({ AudioContext: NativeContext, OfflineAudioContext: NativeContext }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
  contexts.length = 0;
});

it("plays a cue in React Native, without DOM events or a compressor", async () => {
  vi.stubGlobal("window", {});
  const { play } = await import("../src/native");
  expect(play("tap").playing).toBe(true);
  expect(contexts).toHaveLength(1);
  const { nodes, destination } = contexts[0]!;
  expect(nodes.some((node) => node.type === "oscillator" || node.type === "buffer")).toBe(true);
  expect(nodes.filter((node) => node.connections.includes(destination))).toHaveLength(1);
});

it("corrects the native nodes that differ from Web Audio", async () => {
  const { nativeHost } = await import("../src/core/native-context");
  const context = new (nativeHost({ AudioContext: NativeContext, OfflineAudioContext: NativeContext }).AudioContext)();

  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 96000, 48000);
  source.loop = true;
  source.start(0, 0.5);
  expect(source.loopEnd).toBe(2);

  const convolver = context.createConvolver();
  expect([convolver.channelCount, convolver.channelCountMode]).toEqual([2, "explicit"]);

  const { frequency } = context.createBiquadFilter();
  frequency.setValueAtTime(1200, 1);
  frequency.setValueAtTime(300, 2);
  expect(frequency.value).toBe(1200);
});

it("keeps the audio engine running between taps and suspends it after a long idle", async () => {
  vi.useFakeTimers();
  const { play } = await import("../src/native");
  play("tap");
  await vi.advanceTimersByTimeAsync(20_000);
  expect(contexts[0]!.suspended).toBe(0);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(contexts[0]!.suspended).toBe(1);
});

it("restarts an audio engine that stopped while the context still reports running", async () => {
  const { play } = await import("../src/native");
  play("tap");
  const { resumed } = contexts[0]!;
  play("select");
  expect(contexts[0]!.state).toBe("running");
  expect(contexts[0]!.resumed).toBe(resumed + 1);
});

it("plays the first cue even when the audio engine starts slowly", async () => {
  vi.useFakeTimers();
  const { setAudioHost } = await import("../src/core/host");
  const { nativeHost } = await import("../src/core/native-context");
  const { play } = await import("../src/core/engine");
  setAudioHost(nativeHost({ AudioContext: ColdContext, OfflineAudioContext: ColdContext }));
  const handle = play("tap");
  const sources = () => contexts[0]!.nodes.filter((node) => node.type === "oscillator" || node.type === "buffer").length;
  expect(sources()).toBe(0);
  await vi.advanceTimersByTimeAsync(1000);
  expect(handle.playing).toBe(true);
  expect(sources()).toBeGreaterThan(0);
});

it("matches the makeup gain of the compressor it replaces", async () => {
  const { createBus } = await import("../src/core/output");
  const { nativeHost } = await import("../src/core/native-context");
  const web = new FakeContext();
  createBus(asContext(web));
  const settings = web.nodes.find((node) => node.type === "compressor") as unknown as DynamicsCompressorNode;
  const native = new (nativeHost({ AudioContext: NativeContext, OfflineAudioContext: NativeContext }).AudioContext)();
  const replacement = native.createDynamicsCompressor() as unknown as GainNode;
  const expected = makeupGain(settings.threshold.value, settings.knee.value, settings.ratio.value);
  expect(replacement.gain.value).toBeCloseTo(expected, 2);
});

function makeupGain(threshold: number, knee: number, ratio: number): number {
  const toLinear = (db: number) => 10 ** (db / 20);
  const toDb = (level: number) => 20 * Math.log10(level);
  const start = toLinear(threshold);
  const end = toLinear(threshold + knee);
  const curve = (level: number, k: number) => start + (1 - Math.exp(-k * (level - start))) / k;
  const slope = (k: number) => (toDb(curve(end * 1.001, k)) - toDb(curve(end, k))) / toDb(1.001);
  let low = 0.1;
  let high = 10_000;
  for (let i = 0; i < 60; i++) {
    const k = Math.sqrt(low * high);
    if (slope(k) < 1 / ratio) high = k;
    else low = k;
  }
  const full = toDb(curve(end, Math.sqrt(low * high))) - (threshold + knee) / ratio;
  return toLinear(-full) ** 0.6;
}
