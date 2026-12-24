import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const played = vi.hoisted(() => [] as [unknown, Record<string, unknown>][]);

vi.mock("../src/core/engine", () => ({
  play: (cue: unknown, options: Record<string, unknown>) => {
    played.push([cue, options]);
  },
}));

const { attach, attrs, bind, keyKind, triggerOf } = await import("../src/core/bind");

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

  it("plays Enter as a heavier key in a single-line input", () => {
    html(`<input data-ruido>`);
    expect(keyKind(new KeyboardEvent("keydown", { key: "Enter" }), document.querySelector("input")!)).toBe("enter");
  });

  it("plays select on change", () => {
    html(`<select data-ruido><option>a</option><option>b</option></select>`);
    document.querySelector("select")!.dispatchEvent(new Event("change", { bubbles: true }));
    expect(played[0]![0]).toBe("select");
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
