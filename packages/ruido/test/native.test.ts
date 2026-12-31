import { afterEach, expect, it, vi } from "vitest";
import { FakeContext } from "./fake-audio";

const contexts: FakeContext[] = [];

class NativeContext extends FakeContext {
  constructor() {
    super();
    contexts.push(this);
  }
  resume() {
    return Promise.resolve();
  }
}
Object.defineProperty(NativeContext.prototype, "createDynamicsCompressor", { value: undefined, writable: true });

vi.mock("react-native-audio-api", () => ({ AudioContext: NativeContext, OfflineAudioContext: NativeContext }));

afterEach(() => vi.unstubAllGlobals());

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
