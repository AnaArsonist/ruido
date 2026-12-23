import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineCue, defineTheme } from "../src/core/cue";
import { acquireSend, defineEffect, releaseSend } from "../src/core/effect";
import { play } from "../src/core/engine";
import { setTheme } from "../src/core/registry";
import { tone } from "../src/layers/tone";
import { asContext, FakeContext, type FakeNode } from "./fake-audio";

class FakeAudio extends FakeContext {
  resume() {
    return Promise.resolve();
  }
  suspend() {
    return Promise.resolve();
  }
}

const scope = window as unknown as { AudioContext?: unknown };

function probe(tail: number) {
  const outputs: FakeNode[] = [];
  const effect = defineEffect({
    kind: "probe",
    mode: "send",
    tail,
    mix: 0.5,
    build(context) {
      const input = context.createGain();
      const output = context.createGain();
      input.connect(output);
      outputs.push(output as unknown as FakeNode);
      return { input, output };
    },
  });
  return { effect, outputs };
}

describe("shared sends", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    scope.AudioContext = FakeAudio;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete scope.AudioContext;
  });

  it("tears an idle send down after its tail and rebuilds it on the next use", () => {
    const fake = new FakeContext();
    const context = asContext(fake);
    const destination = context.createGain();
    const { effect, outputs } = probe(1);
    const first = acquireSend(context, effect, destination);
    expect(acquireSend(context, effect, destination)).toBe(first);
    releaseSend(context, effect);
    vi.advanceTimersByTime(5000);
    expect(outputs[0]!.connections).toContain(destination);
    releaseSend(context, effect);
    vi.advanceTimersByTime(1000);
    expect(outputs[0]!.connections).toContain(destination);
    vi.advanceTimersByTime(1000);
    expect(outputs[0]!.connections).toHaveLength(0);
    const second = acquireSend(context, effect, destination);
    expect(second).not.toBe(first);
    expect(outputs).toHaveLength(2);
    expect(outputs[1]!.connections).toContain(destination);
  });

  it("keeps a send that is picked up again before it goes idle", () => {
    const fake = new FakeContext();
    const context = asContext(fake);
    const destination = context.createGain();
    const { effect, outputs } = probe(1);
    acquireSend(context, effect, destination);
    releaseSend(context, effect);
    vi.advanceTimersByTime(1000);
    acquireSend(context, effect, destination);
    vi.advanceTimersByTime(5000);
    expect(outputs).toHaveLength(1);
    expect(outputs[0]!.connections).toContain(destination);
  });

  it("releases a send once the last voice using it has ended", () => {
    setTheme(defineTheme({ name: "dry", cues: {}, space: null }));
    const { effect, outputs } = probe(1);
    const short = defineCue({ minInterval: 0, layers: [tone({ frequency: 440, decay: 0.05, effects: [effect] })] });
    const long = defineCue({ minInterval: 0, layers: [tone({ frequency: 220, decay: 6, effects: [effect] })] });
    const held = play(long);
    play(short);
    expect(outputs).toHaveLength(1);
    const send = outputs[0]!;
    vi.advanceTimersByTime(4000);
    expect(held.playing).toBe(true);
    expect(send.connections.length).toBeGreaterThan(0);
    vi.advanceTimersByTime(20000);
    expect(held.playing).toBe(false);
    expect(send.connections).toHaveLength(0);
    play(short);
    expect(outputs).toHaveLength(2);
    expect(outputs[1]!.connections.length).toBeGreaterThan(0);
  });
});
