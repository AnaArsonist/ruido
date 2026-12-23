import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineCue } from "../src/core/cue";
import { defineEffect } from "../src/core/effect";
import { play } from "../src/core/engine";
import { tone } from "../src/layers/tone";
import { FakeContext } from "./fake-audio";

const contexts: FakeContext[] = [];

class FakeAudio extends FakeContext {
  constructor() {
    super();
    contexts.push(this);
  }
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

const scope = window as unknown as { AudioContext?: unknown };

describe("engine cleanup", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    scope.AudioContext = FakeAudio;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete scope.AudioContext;
  });

  it("keeps a voice connected until its insert tails have rung out", () => {
    let input: { connections: unknown[] } | null = null;
    const ring = defineEffect({
      kind: "ring",
      mode: "insert",
      tail: 2,
      build(context) {
        const node = context.createGain();
        input = node as unknown as { connections: unknown[] };
        return { input: node, output: node };
      },
    });
    const cue = defineCue({ minInterval: 0, layers: [tone({ frequency: 440, decay: 0.05, effects: [ring] })] });
    play(cue);
    expect(contexts).toHaveLength(1);
    expect(input).not.toBeNull();
    const live = () => contexts[0]!.nodes.filter((node) => node.type === "gain" && node.connections.length > 0).length;
    const connected = live();
    vi.advanceTimersByTime(1000);
    expect(live()).toBe(connected);
    vi.advanceTimersByTime(2000);
    expect(live()).toBeLessThan(connected);
  });
});
