import { attach, type SoundParam } from "./core/bind.js";
import { play, start } from "./core/engine.js";
import type { Cue, CueName, Handle, PlayOptions } from "./core/types.js";

export function sound(
  node: Element,
  param: SoundParam = "tap",
): { update(param: SoundParam): void; destroy(): void } {
  return attach(node, param);
}

export function hold(
  node: HTMLElement,
  param: CueName | ({ cue: CueName | Cue } & PlayOptions) = "loading",
): { update(param: CueName | ({ cue: CueName | Cue } & PlayOptions)): void; destroy(): void } {
  let current = param;
  let handle: Handle | null = null;
  const resolve = () => (typeof current === "string" ? { cue: current, options: {} } : (({ cue, ...options }) => ({ cue, options }))(current));
  const down = () => {
    handle?.release();
    const { cue, options } = resolve();
    handle = start(cue, options);
  };
  const up = () => {
    handle?.release();
    handle = null;
  };
  node.addEventListener("pointerdown", down);
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) node.addEventListener(type, up);
  return {
    update(next) {
      current = next;
    },
    destroy() {
      up();
      node.removeEventListener("pointerdown", down);
      for (const type of ["pointerup", "pointercancel", "pointerleave"]) node.removeEventListener(type, up);
    },
  };
}

export { play, type SoundParam };
