import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const played: unknown[] = [];
const release = vi.fn();
const start = vi.fn((_cue: unknown, _options: unknown) => ({ playing: true, release, stop() {} }));
vi.mock("../src/core/engine", () => ({
  play: (cue: unknown) => played.push(cue),
  start: (cue: unknown, options: unknown) => start(cue, options),
}));

const { hold, sound } = await import("../src/svelte");

describe("svelte adapter", () => {
  let button: HTMLButtonElement;

  beforeEach(() => {
    played.length = 0;
    release.mockClear();
    start.mockClear();
    button = document.createElement("button");
    document.body.append(button);
  });

  afterEach(() => button.remove());

  it("attaches a sound and cleans up", () => {
    const detach = sound({ cue: "open", emphasis: "subtle" })(button);
    button.click();
    expect(button.getAttribute("data-ruido-emphasis")).toBe("subtle");
    expect(played).toEqual(["open"]);
    detach();
    expect(button.hasAttribute("data-ruido")).toBe(false);
  });

  it("attaches the default sound", () => {
    const detach = sound()(button);
    button.click();
    expect(played).toEqual(["tap"]);
    detach();
  });

  it("still works as an action", () => {
    const action = sound(button, "open");
    button.click();
    action.update("close");
    button.click();
    expect(played).toEqual(["open", "close"]);
    action.destroy();
    expect(button.hasAttribute("data-ruido")).toBe(false);
  });

  it("holds as an attachment and lets go when detached", () => {
    const detach = hold({ cue: "loading", volume: 0.5 })(button);
    button.dispatchEvent(new Event("pointerdown"));
    expect(start).toHaveBeenCalledWith("loading", { volume: 0.5 });
    expect(release).not.toHaveBeenCalled();
    detach();
    expect(release).toHaveBeenCalledTimes(1);
    button.dispatchEvent(new Event("pointerdown"));
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("still holds as an action", () => {
    const action = hold(button);
    button.dispatchEvent(new Event("pointerdown"));
    button.dispatchEvent(new Event("pointerup"));
    expect(start).toHaveBeenCalledWith("loading", {});
    expect(release).toHaveBeenCalledTimes(1);
    action.destroy();
  });
});
