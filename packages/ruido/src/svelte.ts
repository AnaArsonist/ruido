import { attach, type SoundParam } from "./core/bind.js";
import { play, start } from "./core/engine.js";
import type { Cue, CueName, Handle, PlayOptions } from "./core/types.js";

type HoldParam = CueName | ({ cue: CueName | Cue } & PlayOptions);

interface Action<Param> {
  update(param: Param): void;
  destroy(): void;
}

function isElement(value: unknown): value is Element {
  return typeof value === "object" && value !== null && "nodeType" in value;
}

export function sound(param?: SoundParam): (node: Element) => () => void;
export function sound(node: Element, param?: SoundParam): Action<SoundParam>;
export function sound(target?: Element | SoundParam, param?: SoundParam): Action<SoundParam> | ((node: Element) => () => void) {
  if (isElement(target)) return attach(target, param);
  return (node) => attach(node, target).destroy;
}

export function hold(param?: HoldParam): (node: HTMLElement) => () => void;
export function hold(node: HTMLElement, param?: HoldParam): Action<HoldParam>;
export function hold(target?: HTMLElement | HoldParam, param?: HoldParam): Action<HoldParam> | ((node: HTMLElement) => () => void) {
  if (isElement(target)) return holdOn(target, param);
  return (node) => holdOn(node, target).destroy;
}

function holdOn(node: HTMLElement, param: HoldParam = "loading"): Action<HoldParam> {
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
