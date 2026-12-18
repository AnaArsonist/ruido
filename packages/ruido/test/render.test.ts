import { describe, expect, it } from "vitest";
import { cueLength } from "../src/core/cue";
import { createBus } from "../src/core/output";
import { renderCue } from "../src/core/render";
import type { Emphasis } from "../src/core/types";
import { fillImpulse } from "../src/effects/reverb";
import { glass } from "../src/themes/glass";
import { synth } from "../src/themes/synth";
import { wood } from "../src/themes/wood";
import { asContext, FakeContext, type FakeNode } from "./fake-audio";

const themes = [glass, wood, synth];
const emphases: Emphasis[] = ["subtle", "normal", "strong"];

describe("rendering", () => {
  for (const theme of themes) {
    for (const [name, cue] of Object.entries(theme.cues)) {
      it(`${theme.name}/${name} renders at every emphasis, held or not`, () => {
        for (const emphasis of emphases) {
          for (const held of [false, true]) {
            const fake = new FakeContext();
            const context = asContext(fake);
            const rendered = renderCue(context, createBus(context), cue, theme, { emphasis, pitch: 2, pan: -0.3 }, held, 0.01);
            expect(rendered).not.toBeNull();
            const end = rendered!.end;
            if (!held) {
              expect(Number.isFinite(end)).toBe(true);
              expect(end).toBeLessThan(0.01 + cueLength(cue, emphasis, 1.2) + 0.1);
            }
            const released = rendered!.release(0.5);
            expect(Number.isFinite(released)).toBe(true);
            rendered!.fade(0.6, 0.05);
            rendered!.disconnect();
          }
        }
      });
    }
  }

  it("stops every source it starts", () => {
    const fake = new FakeContext();
    const context = asContext(fake);
    renderCue(context, createBus(context), glass.cues.success!, glass, {}, false, 0);
    const sources = fake.nodes.filter((node) => node.type === "oscillator" || node.type === "buffer") as unknown as {
      started: number[];
      stopped: number[];
    }[];
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
      expect(source.started.length).toBe(1);
      expect(source.stopped.length).toBeGreaterThan(0);
    }
  });

  it("applies volume after the master compressor", () => {
    const fake = new FakeContext();
    const bus = createBus(asContext(fake), 0.4);
    const chain: string[] = [];
    let node = bus.input as unknown as FakeNode;
    while (node) {
      chain.push(node.type);
      node = node.connections[0] as FakeNode;
    }
    expect(chain).toEqual(["gain", "highpass", "compressor", "shaper", "gain", "destination"]);
    expect(bus.level.gain.value).toBe(0.4);
    expect(bus.input.gain.value).toBe(1);
  });

  it("shares one send effect per context", () => {
    const fake = new FakeContext();
    const context = asContext(fake);
    const bus = createBus(context);
    renderCue(context, bus, glass.cues.tap!, glass, {}, false, 0);
    renderCue(context, bus, glass.cues.select!, glass, {}, false, 0);
    expect(fake.nodes.filter((node) => node.type === "convolver")).toHaveLength(1);
  });

  it("builds a normalised stereo impulse", () => {
    const left = new Float32Array(4800);
    const right = new Float32Array(4800);
    fillImpulse(left, right, 48000, { decay: 0.1, predelay: 0.005 });
    const energy = (data: Float32Array) => data.reduce((sum, value) => sum + value * value, 0);
    expect(energy(left)).toBeGreaterThan(0.5);
    expect(left.slice(0, 200).every((value) => value === 0)).toBe(true);
    expect(left).not.toEqual(right);
  });
});
