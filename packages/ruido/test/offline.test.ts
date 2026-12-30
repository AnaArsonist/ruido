import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineCue, defineTheme } from "../src/core/cue";
import { renderToBuffer } from "../src/core/offline";
import type { Emphasis } from "../src/core/types";
import { echo } from "../src/effects/echo";
import { noise } from "../src/layers/noise";
import { tone } from "../src/layers/tone";
import { glass } from "../src/themes/glass";
import { plastic } from "../src/themes/plastic";
import { synth } from "../src/themes/synth";
import { wood } from "../src/themes/wood";
import { FakeContext } from "./fake-audio";

const lengths: number[] = [];
const contexts: FakeOffline[] = [];

class FakeOffline extends FakeContext {
  constructor(_channels: number, length: number, sampleRate: number) {
    super();
    this.sampleRate = sampleRate;
    lengths.push(length);
    contexts.push(this);
  }
  startRendering() {
    return Promise.resolve(this.createBuffer(2, lengths[lengths.length - 1]!, this.sampleRate));
  }
}

const scope = globalThis as unknown as { OfflineAudioContext?: unknown };
let previous: unknown;

beforeEach(() => {
  previous = scope.OfflineAudioContext;
  scope.OfflineAudioContext = FakeOffline;
  lengths.length = 0;
  contexts.length = 0;
});

afterEach(() => {
  scope.OfflineAudioContext = previous;
});

describe("offline length of built-in cues", () => {
  for (const theme of [glass, wood, synth]) {
    it(theme.name, async () => {
      const summary: Record<string, number> = {};
      for (const name of Object.keys(theme.cues)) {
        for (const emphasis of ["subtle", "normal", "strong"] as Emphasis[]) {
          await renderToBuffer(name, { theme, emphasis, sampleRate: 1000 });
          summary[`${name}/${emphasis}`] = lengths[lengths.length - 1]!;
        }
      }
      expect(summary).toMatchSnapshot();
    });
  }
});

describe("offline length with layer effects", () => {
  const theme = defineTheme({ name: "offline-bare", cues: {}, space: null });
  const lengthOf = async (...args: Parameters<typeof renderToBuffer>) => {
    await renderToBuffer(...args);
    return lengths[lengths.length - 1]!;
  };

  it("grows by the layer echo tail", async () => {
    const fx = echo({ time: 0.2, feedback: 0.5 });
    const dry = defineCue({ layers: [tone({ frequency: 440, decay: 0.1 }), tone({ frequency: 880, decay: 0.1 })] });
    const wet = defineCue({
      layers: [tone({ frequency: 440, decay: 0.1 }), tone({ frequency: 880, decay: 0.1, effects: [fx] })],
    });
    const base = await lengthOf(dry, { theme, sampleRate: 1000 });
    expect(Math.abs((await lengthOf(wet, { theme, sampleRate: 1000 })) - base - fx.tail * 1000)).toBeLessThanOrEqual(1);
    expect(await lengthOf(wet, { theme, sampleRate: 1000, tail: false })).toBe(base);
  });

  it("ignores the tail of a layer that does not play at that emphasis", async () => {
    const wet = defineCue({
      layers: [tone({ frequency: 440, decay: 0.1 }), tone({ frequency: 880, decay: 0.05, from: "strong", effects: [echo()] })],
    });
    const dry = defineCue({ layers: [tone({ frequency: 440, decay: 0.1 })] });
    expect(await lengthOf(wet, { theme, sampleRate: 1000, emphasis: "subtle" })).toBe(
      await lengthOf(dry, { theme, sampleRate: 1000, emphasis: "subtle" }),
    );
    expect(await lengthOf(wet, { theme, sampleRate: 1000, emphasis: "strong" })).toBeGreaterThan(
      await lengthOf(dry, { theme, sampleRate: 1000, emphasis: "strong" }),
    );
  });
});

describe("seed", () => {
  const cue = defineCue({
    layers: [tone({ frequency: 440, decay: 0.1 }), noise({ decay: 0.1 })],
    vary: { pitch: 0.05, level: 0.2, time: 0.1 },
  });
  const theme = defineTheme({ name: "offline-seed", cues: {}, space: null });
  const graphOf = async (seed?: number, sound: Parameters<typeof renderToBuffer>[0] = cue, from = theme) => {
    await renderToBuffer(sound, { theme: from, sampleRate: 1000, ...(seed === undefined ? {} : { seed }) });
    return JSON.stringify(contexts[contexts.length - 1]!.nodes.map(({ context: _, connections: __, ...node }) => node));
  };

  it("repeats the same variation for the same seed", async () => {
    expect(await graphOf(1984)).toBe(await graphOf(1984));
    expect(await graphOf(0)).toBe(await graphOf(0));
  });

  it("changes the variation with the seed", async () => {
    expect(await graphOf(1984)).not.toBe(await graphOf(1985));
    expect(await graphOf(0)).not.toBe(await graphOf());
  });

  it("still varies without a seed", async () => {
    expect(await graphOf()).not.toBe(await graphOf());
  });

  it("never reads Math.random in a built-in cue", async () => {
    const random = vi.spyOn(Math, "random");
    for (const from of [glass, wood, synth, plastic]) {
      for (const name of Object.keys(from.cues)) await graphOf(1984, name, from);
    }
    expect(random).not.toHaveBeenCalled();
    random.mockRestore();
  });
});
