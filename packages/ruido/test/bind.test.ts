import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CueDefinition } from "../src/core/types";

const played = vi.hoisted(() => [] as [unknown, Record<string, unknown>][]);

vi.mock("../src/core/engine", () => ({
  play: (cue: unknown, options: Record<string, unknown>) => {
    played.push([cue, options]);
  },
}));

const { attach, attrs, bind, keyKind, triggerOf } = await import("../src/core/bind");
const { defineTheme } = await import("../src/core/cue");
const { registerTheme } = await import("../src/core/registry");
const { tone } = await import("../src/layers/tone");

let unbind: () => void;

beforeEach(() => {
  played.length = 0;
  document.body.innerHTML = "";
  unbind = bind();
});

afterEach(() => unbind());

const html = (markup: string) => {
  document.body.innerHTML = markup;
};

const key = (element: Element, init: KeyboardEventInit) =>
  element.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));

describe("bind", () => {
  it("infers the trigger from the element", () => {
    html(`<button data-ruido></button><input data-ruido><select data-ruido></select><div data-ruido data-ruido-on="hover"></div>`);
    const [button, input, select, div] = [...document.querySelectorAll("[data-ruido]")];
    expect(triggerOf(button!)).toBe("click");
    expect(triggerOf(input!)).toBe("key");
    expect(triggerOf(select!)).toBe("change");
    expect(triggerOf(div!)).toBe("hover");
  });

  it("plays the named cue on click with inherited options", () => {
    html(`<div data-ruido-emphasis="subtle" data-ruido-theme="wood"><button data-ruido="open" data-ruido-volume="0.5">x</button></div>`);
    document.querySelector("button")!.click();
    expect(played).toEqual([["open", { emphasis: "subtle", theme: "wood", volume: 0.5 }]]);
  });

  it("defaults an empty attribute to the trigger's cue", () => {
    html(`<button data-ruido>x</button>`);
    document.querySelector("button")!.click();
    expect(played[0]![0]).toBe("tap");
  });

  it("treats React's boolean attribute as the default cue", () => {
    html(`<input data-ruido="true"><button data-ruido="true">x</button>`);
    key(document.querySelector("input")!, { key: "a" });
    document.querySelector("button")!.click();
    expect(played.map(([cue]) => cue)).toEqual(["type", "tap"]);
  });

  it("falls back to the default cue for a name the theme doesn't have", () => {
    html(`<button data-ruido="nope">x</button>`);
    document.querySelector("button")!.click();
    expect(played[0]![0]).toBe("tap");
  });

  it("lets the innermost marked element decide, once per event", () => {
    html(`<div data-ruido="close"><button data-ruido="open">x</button></div>`);
    document.querySelector("button")!.click();
    expect(played.map(([cue]) => cue)).toEqual(["open"]);
  });

  it("plays only once with two bound roots", () => {
    const second = bind(document.body);
    html(`<button data-ruido>x</button>`);
    document.querySelector("button")!.click();
    second();
    expect(played).toHaveLength(1);
  });

  it("reads the attributes before the click handlers change them", () => {
    html(`<button data-ruido="open" data-ruido-emphasis="subtle">x</button>`);
    const button = document.querySelector("button")!;
    button.addEventListener("click", () => {
      button.setAttribute("data-ruido", "close");
      button.setAttribute("data-ruido-emphasis", "strong");
    });
    button.click();
    button.click();
    expect(played).toEqual([
      ["open", { emphasis: "subtle" }],
      ["close", { emphasis: "strong" }],
    ]);
  });

  it("plays for a button whose click disables or removes it", () => {
    html(`<button data-ruido="success">x</button><button data-ruido="close">y</button>`);
    const [save, dismiss] = [...document.querySelectorAll("button")];
    save!.addEventListener("click", () => (save!.disabled = true));
    dismiss!.addEventListener("click", () => dismiss!.remove());
    save!.click();
    dismiss!.click();
    expect(played.map(([cue]) => cue)).toEqual(["success", "close"]);
  });

  it("plays for a button that unbinds the page before its click gets there", () => {
    unbind();
    html(`<button>x</button>`);
    const button = document.querySelector("button")!;
    const handle = attach(button, "close");
    button.addEventListener("click", () => {
      handle.destroy();
      button.remove();
    });
    button.click();
    expect(played.map(([cue]) => cue)).toEqual(["close"]);
    unbind = bind();
  });

  it("plays after the click handlers and not when they stop the event", () => {
    html(`<button data-ruido>x</button><button data-ruido>y</button>`);
    const [first, second] = [...document.querySelectorAll("button")];
    const before: number[] = [];
    first!.addEventListener("click", () => before.push(played.length));
    second!.addEventListener("click", (event) => event.stopPropagation());
    first!.click();
    second!.click();
    expect(before).toEqual([0]);
    expect(played).toHaveLength(1);
  });

  it("stays quiet for disabled controls and password fields", () => {
    html(`<button data-ruido aria-disabled="true">x</button><input type="password" data-ruido>`);
    document.querySelector("button")!.click();
    key(document.querySelector("input")!, { key: "a" });
    expect(played).toHaveLength(0);
  });

  it("shapes typing by key and skips shortcuts", () => {
    html(`<textarea data-ruido></textarea>`);
    const field = document.querySelector("textarea")!;
    key(field, { key: "a" });
    key(field, { key: " " });
    key(field, { key: "Enter" });
    key(field, { key: "c", metaKey: true });
    key(field, { key: "ArrowLeft" });
    expect(played.map(([cue]) => cue)).toEqual(["type", "type", "type"]);
    expect(played[1]![1].pitch).toBeLessThan(0);
    expect(played[2]![1].emphasis).toBe("strong");
  });

  describe("keys", () => {
    const layers = [tone({ frequency: 440 })];
    const setup = (keys: CueDefinition["keys"], attributes = "") => {
      const theme = defineTheme({ name: "keys", cues: { type: { layers, keys } } });
      registerTheme(theme);
      html(`<input data-ruido data-ruido-theme="keys" value="ab" ${attributes}>`);
      const input = document.querySelector("input")!;
      input.setSelectionRange(2, 2);
      return { input, sounds: theme.cues.type!.keys! };
    };

    it("replaces the sound of a key, unshaped", () => {
      const { input, sounds } = setup({ Backspace: { layers }, Enter: { layers }, Space: { layers }, "?": { layers } });
      for (const name of ["a", "Backspace", "Delete", "Enter", " ", "?"]) key(input, { key: name });
      const options = { theme: "keys" };
      expect(played).toEqual([
        ["type", options],
        [sounds.Backspace, options],
        [sounds.Backspace, options],
        [sounds.Enter, options],
        [sounds.Space, options],
        [sounds["?"], options],
      ]);
    });

    it("tweaks a key on top of its default shape and the element's options", () => {
      const { input } = setup({ a: { pitch: 4, volume: 0.5 }, Enter: { pitch: -7 } }, `data-ruido-pitch="1" data-ruido-volume="0.5"`);
      key(input, { key: "a" });
      key(input, { key: "Enter" });
      expect(played).toEqual([
        ["type", { theme: "keys", pitch: 5, volume: 0.25 }],
        ["type", { theme: "keys", pitch: -6, volume: 0.5, emphasis: "strong" }],
      ]);
    });

    it("uses the lowercase letter for capitals unless they have their own", () => {
      const { input } = setup({ a: { pitch: 1 }, b: { pitch: 2 }, B: { pitch: 3 } });
      for (const name of ["A", "b", "B"]) key(input, { key: name });
      expect(played.map(([, options]) => options.pitch)).toEqual([1, 2, 3]);
    });

    it("stays silent on Backspace with nothing to delete, and on shortcuts", () => {
      const { input } = setup({ Backspace: { layers }, c: { layers } });
      input.value = "";
      key(input, { key: "Backspace" });
      key(input, { key: "c", metaKey: true });
      expect(played).toEqual([]);
    });
  });

  it("plays Enter as a heavier key in a single-line input", () => {
    html(`<input data-ruido>`);
    expect(keyKind(new KeyboardEvent("keydown", { key: "Enter" }), document.querySelector("input")!)).toBe("enter");
  });

  it("plays select on change", () => {
    html(`<select data-ruido><option>a</option><option>b</option></select>`);
    document.querySelector("select")!.dispatchEvent(new Event("change", { bubbles: true }));
    expect(played[0]![0]).toBe("select");
  });

  describe("release", () => {
    const pointer = (element: Element, type: string, pointerId = 1) =>
      element.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId }));
    const DOWN = ["tap", { pitch: -2 }];
    const UP = ["tap", { emphasis: "subtle", pitch: 3 }];

    it("plays a lower press and a lighter, higher release, and nothing on click", () => {
      html(`<button data-ruido data-ruido-release>x</button>`);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      expect(played).toEqual([DOWN]);
      pointer(button, "pointerup");
      button.click();
      expect(played).toEqual([DOWN, UP]);
    });

    it("answers Enter and Space once per press", () => {
      html(`<button data-ruido data-ruido-release="true">x</button>`);
      const button = document.querySelector("button")!;
      key(button, { key: "Enter" });
      key(button, { key: "Enter", repeat: true });
      button.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "Shift" }));
      expect(played).toEqual([DOWN]);
      button.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "Enter" }));
      expect(played).toEqual([DOWN, UP]);
    });

    it("plays the release a cue carries, with nothing shifted", () => {
      const up = { layers: [tone({ frequency: 880 })] };
      const paired = defineTheme({ name: "paired", cues: { tap: { layers: [tone({ frequency: 440 })], release: up } } });
      registerTheme(paired);
      html(`<button data-ruido data-ruido-release data-ruido-theme="paired" data-ruido-pitch="1">x</button>`);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      pointer(button, "pointerup");
      expect(played).toEqual([
        ["tap", { theme: "paired", pitch: 1 }],
        [paired.cues.tap!.release, { theme: "paired", pitch: 1 }],
      ]);
    });

    it("plays a named release cue as written", () => {
      html(`<button data-ruido="tap" data-ruido-release="toggle" data-ruido-emphasis="strong">x</button>`);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      pointer(button, "pointerup");
      expect(played).toEqual([
        ["tap", { emphasis: "strong" }],
        ["toggle", { emphasis: "strong" }],
      ]);
    });

    it("releases outside the element and the bound root, even once the element is gone", () => {
      unbind();
      html(`<main><button data-ruido data-ruido-release>x</button></main><p></p>`);
      const stop = bind(document.querySelector("main")!);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      button.remove();
      pointer(document.querySelector("p")!, "pointerup");
      expect(played).toEqual([DOWN, UP]);
      stop();
      unbind = bind();
    });

    it("has no release after a cancelled, stopped or disabled press, or for another pointer", () => {
      html(`<button data-ruido data-ruido-release>x</button>`);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      pointer(button, "pointerup", 2);
      pointer(button, "pointercancel");
      pointer(button, "pointerup");
      expect(played).toEqual([DOWN]);
      button.addEventListener("pointerdown", (event) => event.stopPropagation(), { once: true });
      pointer(button, "pointerdown");
      pointer(button, "pointerup");
      button.disabled = true;
      pointer(button, "pointerdown");
      pointer(button, "pointerup");
      expect(played).toEqual([DOWN]);
    });

    it("plays one release with two bound roots", () => {
      const second = bind(document.body);
      html(`<button data-ruido data-ruido-release>x</button>`);
      const button = document.querySelector("button")!;
      pointer(button, "pointerdown");
      pointer(button, "pointerup");
      second();
      expect(played).toEqual([DOWN, UP]);
    });

    it("leaves fields, choices and explicit triggers alone", () => {
      html(`<input data-ruido data-ruido-release><input type="checkbox" data-ruido data-ruido-release><button data-ruido data-ruido-on="click" data-ruido-release>x</button>`);
      expect([...document.querySelectorAll("[data-ruido]")].map(triggerOf)).toEqual(["key", "change", "click"]);
    });
  });

  it("stops listening once every caller has unbound", () => {
    unbind();
    html(`<button data-ruido>x</button>`);
    document.querySelector("button")!.click();
    expect(played).toHaveLength(0);
    unbind = bind();
  });
});

describe("attrs and attach", () => {
  it("spells options as data attributes", () => {
    expect(attrs({ cue: "success", emphasis: "strong", on: "press" })).toEqual({
      "data-ruido": "success",
      "data-ruido-on": "press",
      "data-ruido-emphasis": "strong",
    });
  });

  it("spells release as a bare attribute or a cue", () => {
    expect(attrs({ cue: "tap", release: true })).toEqual({ "data-ruido": "tap", "data-ruido-release": "" });
    expect(attrs({ cue: "tap", release: "toggle" })["data-ruido-release"]).toBe("toggle");
    expect(attrs({ cue: "tap", release: false })).toEqual({ "data-ruido": "tap" });
  });

  it("attaches, updates and cleans up an element", () => {
    html(`<button>x</button>`);
    const button = document.querySelector("button")!;
    const handle = attach(button, "toggle");
    button.click();
    handle.update({ cue: "close", emphasis: "subtle" });
    button.click();
    handle.destroy();
    expect(button.hasAttribute("data-ruido")).toBe(false);
    expect(played).toEqual([
      ["toggle", {}],
      ["close", { emphasis: "subtle" }],
    ]);
  });
});
