import { describe, expect, it } from "vitest";
import { cueTail, defineCue, defineTheme } from "../src/core/cue";
import { defineEffect } from "../src/core/effect";
import { createBus } from "../src/core/output";
import { renderCue } from "../src/core/render";
import type { Cue, PlayOptions, Theme } from "../src/core/types";
import { echo } from "../src/effects/echo";
import { reverb } from "../src/effects/reverb";
import { saturate } from "../src/effects/saturate";
import { click, knock } from "../src/layers/kit";
import { struck } from "../src/layers/struck";
import { tone } from "../src/layers/tone";
import { glass } from "../src/themes/glass";
import { asContext, FakeContext, type FakeNode, type FakeParam } from "./fake-audio";

type GainNode = FakeNode & { gain: FakeParam };

const bare = defineTheme({ name: "bare", cues: {}, space: null });
const count = (fake: FakeContext, type: string) => fake.nodes.filter((n) => n.type === type).length;

function render(cue: Cue, options: PlayOptions = {}, theme: Theme = bare) {
  const fake = new FakeContext();
  const context = asContext(fake);
  const rendered = renderCue(context, createBus(context), cue, theme, options, false, 0)!;
  return { fake, rendered };
}

function probe(kind: string, mode: "send" | "insert", tail = 0, mix?: number) {
  const inputs: FakeNode[] = [];
  const effect = defineEffect({
    kind,
    mode,
    tail,
    ...(mix !== undefined ? { mix } : {}),
    build(context) {
      const input = context.createGain();
      const output = context.createGain();
      input.connect(output);
      inputs.push(input as unknown as FakeNode);
      return { input, output };
    },
  });
  return { effect, inputs };
}

function feeders(fake: FakeContext, target: FakeNode): FakeNode[] {
  return fake.nodes.filter((node) => node.connections.includes(target));
}

function upstream(fake: FakeContext, target: FakeNode): FakeNode[] {
  const seen = new Set<FakeNode>();
  const visit = (node: FakeNode) => {
    for (const from of feeders(fake, node)) {
      if (seen.has(from)) continue;
      seen.add(from);
      visit(from);
    }
  };
  visit(target);
  return [...seen];
}

describe("layer effects", () => {
  it("passes one effects array to every part of a helper", () => {
    const fx = [saturate()];
    const parts = [
      ...struck({ frequency: 800, shimmer: 4, effects: fx }),
      ...click(2000, { effects: fx }),
      knock(200, { effects: fx }),
    ];
    expect(parts.every((layer) => layer.effects === fx)).toBe(true);
    expect("effects" in tone({ frequency: 1 })).toBe(false);
    expect("effects" in tone({ frequency: 1, effects: [] })).toBe(false);
    expect(struck({ frequency: 800 }).every((layer) => !("effects" in layer))).toBe(true);
  });

  it("builds one chain per struck call, not per partial", () => {
    const cue = defineCue({ layers: [struck({ frequency: 800, material: "bell", shimmer: 3, effects: [saturate()] })] });
    const { fake } = render(cue, { emphasis: "strong" });
    expect(count(fake, "shaper")).toBe(2);
  });

  it("builds one chain per click call and one per separate call", () => {
    const fx = [saturate()];
    const { fake } = render(defineCue({ layers: [click(2000, { effects: fx })] }));
    expect(count(fake, "shaper")).toBe(2);
    const twice = render(defineCue({ layers: [click(2000, { effects: [saturate()] }), click(3000, { effects: [saturate()] })] }));
    expect(count(twice.fake, "shaper")).toBe(3);
  });

  it("scales a layer send by cue gain, theme gain, emphasis and volume, and fades it", () => {
    const theme = defineTheme({ name: "loud", cues: {}, space: null, gain: 1.5 });
    const fx = echo({ mix: 0.5 });
    const cue = defineCue({ gain: 2, layers: [tone({ frequency: 440, effects: [fx] })] });
    const { fake, rendered } = render(cue, { volume: 0.5, emphasis: "strong" }, theme);
    const expected = 0.5 * 2 * 1.5 * 1.12 * 0.5;
    const sendGain = fake.nodes.find(
      (n) => n.type === "gain" && Math.abs((n as GainNode).gain.value - expected) < 1e-9,
    ) as GainNode;
    expect(sendGain).toBeDefined();
    expect(rendered.tail).toBeCloseTo(fx.tail);
    rendered.fade(0.2, 0.05);
    expect(sendGain.gain.events.map((e) => e.method)).toEqual(["cancelScheduledValues", "setValueAtTime", "setTargetAtTime"]);
    expect(count(fake, "delay")).toBe(2);
  });

  it("shares one send instance per effect per context", () => {
    const fake = new FakeContext();
    const context = asContext(fake);
    const bus = createBus(context);
    const cue = defineCue({ layers: [tone({ frequency: 440, effects: [echo()] })] });
    renderCue(context, bus, cue, bare, {}, false, 0);
    renderCue(context, bus, cue, bare, {}, false, 0);
    expect(count(fake, "delay")).toBe(2);
  });

  it("builds nothing for a from:'strong' layer with effects at subtle", () => {
    const dry = defineCue({ layers: [tone({ frequency: 440 }), tone({ frequency: 880, from: "strong" })] });
    const wet = defineCue({
      layers: [tone({ frequency: 440 }), tone({ frequency: 880, from: "strong", effects: [saturate(), echo()] })],
    });
    const a = render(dry, { emphasis: "subtle" });
    const b = render(wet, { emphasis: "subtle" });
    expect(b.fake.nodes.map((n) => n.type)).toEqual(a.fake.nodes.map((n) => n.type));
    expect(b.rendered.tail).toBe(0);
    expect(cueTail(wet, "subtle", null)).toBe(0);
    expect(cueTail(wet, "strong", null)).toBeGreaterThan(0);
    expect(count(render(wet, { emphasis: "strong" }).fake, "shaper")).toBe(2);
  });

  it("runs layer effects in list order, with each send tapping at its position", () => {
    const first = probe("a", "insert");
    const second = probe("b", "insert");
    const early = probe("early", "send", 0, 0.3);
    const late = probe("late", "send", 0, 0.7);
    const cue = defineCue({
      layers: [tone({ frequency: 440, effects: [early.effect, first.effect, late.effect, second.effect] })],
    });
    const { fake } = render(cue);
    const firstIn = first.inputs[0]!;
    const secondIn = second.inputs[0]!;
    const earlyIn = early.inputs[0]!;
    const lateIn = late.inputs[0]!;
    expect(upstream(fake, secondIn)).toContain(firstIn);
    expect(upstream(fake, firstIn)).not.toContain(secondIn);
    expect(upstream(fake, earlyIn)).not.toContain(firstIn);
    expect(upstream(fake, lateIn)).toContain(firstIn);
    expect(upstream(fake, lateIn)).not.toContain(secondIn);
    const swapped = render(defineCue({ layers: [tone({ frequency: 440, effects: [first.effect, early.effect] })] }));
    expect(upstream(swapped.fake, early.inputs[1]!)).toContain(first.inputs[1]);
  });

  it("allows the same kind several times, each as its own stage", () => {
    const cue = defineCue({
      layers: [tone({ frequency: 440, effects: [saturate({ drive: 2 }), saturate({ drive: 6 }), echo(), echo({ time: 0.3 })] })],
    });
    const { fake } = render(cue);
    expect(count(fake, "shaper")).toBe(3);
    expect(count(fake, "delay")).toBe(4);
  });

  it("keeps the cue chain positional too", () => {
    const grit = probe("grit", "insert");
    const tap = probe("tap", "send", 0, 0.5);
    const cue = defineCue({ effects: [tap.effect, grit.effect], layers: [tone({ frequency: 440 })] });
    const { fake } = render(cue);
    expect(upstream(fake, tap.inputs[0]!)).not.toContain(grit.inputs[0]);
    const after = render(defineCue({ effects: [grit.effect, tap.effect], layers: [tone({ frequency: 440 })] }));
    expect(upstream(after.fake, tap.inputs[1]!)).toContain(grit.inputs[1]);
  });

  it("pans every send by the play pan", () => {
    const layerSend = probe("layer", "send", 0, 0.5);
    const cueSend = probe("cue", "send", 0, 0.5);
    const grit = probe("grit", "insert");
    const cue = defineCue({
      effects: [cueSend.effect, grit.effect],
      layers: [tone({ frequency: 440, effects: [layerSend.effect] })],
    });
    const { fake } = render(cue, { pan: 0.5 });
    for (const send of [layerSend, cueSend]) {
      const feeding = feeders(fake, send.inputs[0]!);
      expect(feeding.map((n) => n.type)).toEqual(["panner"]);
    }
    const dry = render(cue);
    expect(count(dry.fake, "panner")).toBe(0);
  });

  it("adds insert tails along the chain into linger and tail", () => {
    const ring = probe("ring", "insert", 0.5);
    const wash = probe("wash", "send", 0.25, 0.5);
    const cue = defineCue({
      effects: [ring.effect],
      layers: [
        tone({ frequency: 440, effects: [ring.effect, wash.effect] }),
        tone({ frequency: 220, effects: [ring.effect, ring.effect] }),
      ],
    });
    const { rendered } = render(cue);
    expect(rendered.linger).toBeCloseTo(1.5);
    expect(rendered.tail).toBeCloseTo(1.5);
    const spaced = render(cue, {}, defineTheme({ name: "spaced", cues: {}, space: reverb({ decay: 1, predelay: 0 }) }));
    expect(spaced.rendered.tail).toBeCloseTo(2.5);
    expect(cueTail(cue, "normal", reverb({ decay: 1, predelay: 0 }))).toBeCloseTo(2.5);
  });

  it("stops every source and disconnects every chain node", () => {
    const cue = defineCue({
      layers: [struck({ frequency: 900, effects: [saturate(), echo()] }), knock(200, { effects: [echo()] })],
    });
    const { fake, rendered } = render(cue, { emphasis: "strong", pan: 0.3 }, glass);
    const before = new Set(fake.nodes.filter((n) => n.connections.length > 0));
    rendered.disconnect();
    for (const n of fake.nodes.filter((n) => n.type === "oscillator" || n.type === "buffer") as unknown as {
      stopped: number[];
    }[]) {
      expect(n.stopped.length).toBeGreaterThan(0);
    }
    const sendInputs = fake.nodes.filter(
      (n) => n.type === "filter" && n.connections.some((c) => (c as FakeNode).type === "delay"),
    );
    for (const input of sendInputs) expect(feeders(fake, input)).toHaveLength(0);
    expect(fake.nodes.filter((n) => before.has(n) && n.connections.length === 0).length).toBeGreaterThan(0);
  });

  it("leaves a cue without layer effects untouched by the feature", () => {
    const cue = glass.cues.success!;
    expect(cue.layers.every((layer) => !("effects" in layer))).toBe(true);
    const { rendered } = render(cue, {}, glass);
    expect(rendered.linger).toBe(0);
  });
});
