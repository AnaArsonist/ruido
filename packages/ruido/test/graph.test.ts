import { afterEach, describe, expect, it, vi } from "vitest";
import { createBus } from "../src/core/output";
import { renderCue } from "../src/core/render";
import type { Emphasis, PlayOptions } from "../src/core/types";
import { glass } from "../src/themes/glass";
import { synth } from "../src/themes/synth";
import { wood } from "../src/themes/wood";
import { asContext, FakeContext, FakeNode, FakeParam } from "./fake-audio";

const emphases: Emphasis[] = ["subtle", "normal", "strong"];

function describeGraph(fake: FakeContext): unknown[] {
  const params = new Map<FakeParam, string>();
  fake.nodes.forEach((node, index) => {
    for (const [key, value] of Object.entries(node)) if (value instanceof FakeParam) params.set(value, `${index}.${key}`);
  });
  return fake.nodes.map((node) => {
    const fields: Record<string, unknown> = { type: node.type };
    for (const [key, value] of Object.entries(node)) {
      if (key === "context" || key === "connections" || key === "type") continue;
      if (value instanceof FakeParam) fields[key] = { value: value.value, events: value.events };
      else if (value instanceof Float32Array) fields[key] = value.length;
      else if (value && typeof value === "object" && "length" in value) fields[key] = (value as { length: number }).length;
      else fields[key] = value;
    }
    fields.to = node.connections.map((target) =>
      target instanceof FakeNode ? fake.nodes.indexOf(target) : (params.get(target as FakeParam) ?? "?"),
    );
    return fields;
  });
}

function hash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193) >>> 0;
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

function seededRandom() {
  let state = 12345;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe("graph of cues without layer effects", () => {
  afterEach(() => vi.restoreAllMocks());

  for (const theme of [glass, wood, synth]) {
    for (const [name, cue] of Object.entries(theme.cues)) {
      it(`${theme.name}/${name}`, () => {
        const summary: Record<string, string> = {};
        for (const emphasis of emphases) {
          for (const options of [{ emphasis }, { emphasis, pan: -0.4, volume: 0.6, pitch: 3 }] as PlayOptions[]) {
            vi.spyOn(Math, "random").mockImplementation(seededRandom());
            const fake = new FakeContext();
            const context = asContext(fake);
            const rendered = renderCue(context, createBus(context), cue, theme, options, false, 0.01)!;
            rendered.release(0.4);
            rendered.fade(0.5, 0.05);
            const graph = JSON.stringify(describeGraph(fake));
            const key = `${emphasis}${options.pan ? "+pan" : ""}`;
            summary[key] = `${fake.nodes.length} ${hash(graph)} tail=${rendered.tail.toFixed(4)}`;
            vi.restoreAllMocks();
          }
        }
        expect(summary).toMatchSnapshot();
      });
    }
  }
});
