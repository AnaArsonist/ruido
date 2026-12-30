import { describe, expect, it } from "vitest";
import { impact, renderImpact } from "../src/layers/impact";
import type { RenderContext } from "../src/core/types";
import { asContext, FakeContext } from "./fake-audio";

const bands = [
  [200, -12, 0.04],
  [800, 0, 0.02],
  [3000, -6, 0.008],
] as const;

const settings = { hits: [{ bands }], tune: 1, ceiling: 12000, density: 9, takes: 3, spread: 3, coherence: 0.35, contact: 0.00025, seed: 1 };

const rcFor = (fake: FakeContext, overrides: Partial<RenderContext> = {}): RenderContext => ({
  context: asContext(fake),
  destination: fake.destination as unknown as AudioNode,
  time: 1,
  pitch: 1,
  force: 1,
  stretch: 1,
  held: false,
  random: () => 0,
  noise: () => {
    throw new Error("impact does not use noise");
  },
  ...overrides,
});

describe("impact", () => {
  it("renders the same takes every time, each different, the loudest at full scale", () => {
    const first = renderImpact(settings, 48000);
    const again = renderImpact(settings, 48000);
    expect(first).toHaveLength(3);
    expect(Array.from(first[0]!)).toEqual(Array.from(again[0]!));
    expect(Array.from(first[0]!)).not.toEqual(Array.from(first[1]!));
    const peaks = first.map((take) => take.reduce((max, value) => Math.max(max, Math.abs(value)), 0));
    expect(Math.max(...peaks)).toBeCloseTo(1, 5);
    for (const peak of peaks) expect(peak).toBeGreaterThan(0.3);
  });

  it("lasts as long as its slowest band rings, and a later hit lasts longer", () => {
    expect(impact({ hits: [{ bands }] }).length).toBeCloseTo(0.044);
    expect(impact({ hits: [{ bands }, { at: 0.01, bands }] }).length).toBeCloseTo(0.054);
    expect(impact({ hits: [{ bands }], pitch: -12 }).length).toBeCloseTo(0.044);
    expect(renderImpact(settings, 48000)[0]!.length).toBe(Math.ceil(0.044 * 48000));
  });

  it("moves every band with pitch and leaves the ring times alone", () => {
    const crossings = (take: Float32Array) => {
      let count = 0;
      for (let i = 1; i < take.length; i++) if (take[i - 1]! < 0 !== take[i]! < 0) count++;
      return count;
    };
    const plain = renderImpact(settings, 48000)[0]!;
    const lowered = renderImpact({ ...settings, tune: 0.5 }, 48000)[0]!;
    expect(lowered.length).toBe(plain.length);
    expect(crossings(lowered)).toBeLessThan(crossings(plain) * 0.7);
  });

  it("plays one cached take at the play's pitch and force", () => {
    const fake = new FakeContext();
    const layer = impact({ hits: [{ bands }], peak: 0.5 });
    const voice = layer.render(rcFor(fake, { pitch: 1.25, force: 0.5 }));
    const source = fake.nodes.find((node) => node.type === "buffer") as unknown as AudioBufferSourceNode;
    const amp = fake.nodes.find((node) => node.type === "gain") as unknown as GainNode;
    expect(source.playbackRate.value).toBeCloseTo(1.25);
    expect(amp.gain.value).toBeCloseTo(0.25);
    expect(voice.end).toBeCloseTo(1 + source.buffer!.duration / 1.25);
    expect(voice.release(1.01)).toBe(voice.end);
    const second = layer.render(rcFor(fake));
    const sources = fake.nodes.filter((node) => node.type === "buffer") as unknown as AudioBufferSourceNode[];
    expect(sources[1]!.buffer).toBe(source.buffer);
    second.stop(1.02);
  });
});
