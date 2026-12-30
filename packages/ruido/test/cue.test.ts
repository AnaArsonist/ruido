import { describe, expect, it } from "vitest";
import { arrange, cueLength, defaultSpace, defineCue, defineTheme, isCue } from "../src/core/cue";
import { reverb } from "../src/effects/reverb";
import { struck } from "../src/layers/struck";
import { tone } from "../src/layers/tone";
import { glass } from "../src/themes/glass";

describe("cues", () => {
  it("flattens nested layer groups", () => {
    const cue = defineCue({ layers: [tone({ frequency: 440 }), [struck({ frequency: 880, hardness: 0 })]] });
    expect(cue.layers.length).toBeGreaterThan(2);
    expect(cue.layers.every((layer) => typeof layer.render === "function")).toBe(true);
  });

  it("arranges layers by emphasis", () => {
    const base = tone({ frequency: 440 });
    const ornament = tone({ frequency: 880, from: "normal" });
    const accent = tone({ frequency: 220, from: "strong" });
    const layers = [base, ornament, accent];
    expect(arrange(layers, "subtle")).toEqual([base]);
    expect(arrange(layers, "normal")).toEqual([base, ornament]);
    expect(arrange(layers, "strong")).toEqual(layers);
  });

  it("measures a cue from its latest layer", () => {
    const cue = defineCue({ layers: [tone({ frequency: 440, decay: 0.2, attack: 0.01, offset: 0.1 })] });
    expect(cueLength(cue)).toBeCloseTo(0.31);
    expect(cueLength(cue, "strong", 2)).toBeCloseTo(0.62);
  });

  it("keeps a cue object as it is", () => {
    const cue = defineCue({ layers: [tone({ frequency: 440 })] });
    expect(defineCue(cue)).toBe(cue);
  });

  it("finishes key sounds, including on a cue spread from a theme", () => {
    const layers = [tone({ frequency: 440 })];
    const tweak = { pitch: 2 };
    const cue = defineCue({ ...glass.cues.type!, keys: { Enter: { layers, gain: 2 }, a: tweak } });
    expect(isCue(cue.keys!.Enter)).toBe(true);
    expect(cue.keys!.a).toBe(tweak);
    expect(cue.layers).toEqual(glass.cues.type!.layers);
    expect(defineCue(cue)).toBe(cue);
  });

  it("finishes a release sound, including on a cue spread from a theme", () => {
    const layers = [tone({ frequency: 440 })];
    const cue = defineCue({ ...glass.cues.tap!, release: { layers, gain: 0.5 } });
    expect(isCue(cue.release)).toBe(true);
    expect(cue.release!.gain).toBe(0.5);
    expect(cue.layers).toEqual(glass.cues.tap!.layers);
    expect(defineCue(cue)).toBe(cue);
  });
});

describe("themes", () => {
  it("extends a base theme and overrides single cues", () => {
    const custom = defineTheme({
      name: "custom",
      extends: glass,
      cues: { tap: { layers: [tone({ frequency: 1000 })] }, ping: { layers: [tone({ frequency: 2000 })] } },
    });
    expect(custom.cues.tap).not.toBe(glass.cues.tap);
    expect(custom.cues.success).toBe(glass.cues.success);
    expect(custom.cues.ping).toBeDefined();
    expect(custom.space).toBe(glass.space);
  });

  it("uses the shared default room unless told otherwise", () => {
    expect(defineTheme({ name: "a", cues: {} }).space).toBe(defaultSpace);
    expect(defineTheme({ name: "b", cues: {}, space: null }).space).toBeNull();
    const hall = reverb({ decay: 2 });
    expect(defineTheme({ name: "c", cues: {}, space: hall }).space).toBe(hall);
  });

  it("gives every built-in cue to the default theme", () => {
    for (const name of ["tap", "type", "select", "toggle", "open", "close", "success", "warning", "error", "notify", "loading"]) {
      expect(glass.cues[name], name).toBeDefined();
    }
  });
});
