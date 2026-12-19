import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineCue, defineTheme } from "../src/core/cue";
import { renderToBuffer } from "../src/core/offline";
import type { Emphasis } from "../src/core/types";
import { echo } from "../src/effects/echo";
import { tone } from "../src/layers/tone";
import { glass } from "../src/themes/glass";
import { synth } from "../src/themes/synth";
import { wood } from "../src/themes/wood";
import { FakeContext } from "./fake-audio";

const lengths: number[] = [];

class FakeOffline extends FakeContext {
  constructor(_channels: number, length: number, sampleRate: number) {
    super();
    this.sampleRate = sampleRate;
    lengths.push(length);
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
