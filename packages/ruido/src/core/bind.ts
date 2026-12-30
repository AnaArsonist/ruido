import { isCue } from "./cue.js";
import { play } from "./engine.js";
import { resolveCue } from "./registry.js";
import type { Cue, CueName, Emphasis, KeyTweak, PlayOptions } from "./types.js";

export type Trigger = "click" | "press" | "change" | "key" | "hover" | "focus";

const TRIGGERS: readonly Trigger[] = ["click", "press", "change", "key", "hover", "focus"];
const SELECTOR = "[data-ruido]";
const TEXT_TYPES = new Set(["", "text", "search", "email", "url", "tel", "number"]);
const CHOICE_TYPES = new Set(["radio", "checkbox", "range", "color", "date", "time", "datetime-local", "month", "week", "file"]);

export type KeyKind = "printable" | "space" | "delete" | "enter";

function isPassword(element: Element): boolean {
  return element instanceof HTMLInputElement && element.type === "password";
}

export function isTextEntry(element: Element): boolean {
  if (element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) return TEXT_TYPES.has(element.type) || element.type === "password";
  return element instanceof HTMLElement && element.isContentEditable;
}

export function isChoice(element: Element): boolean {
  if (element instanceof HTMLSelectElement) return true;
  return element instanceof HTMLInputElement && CHOICE_TYPES.has(element.type);
}

export function triggerOf(element: Element): Trigger {
  const explicit = element.getAttribute("data-ruido-on");
  if (explicit && TRIGGERS.includes(explicit as Trigger)) return explicit as Trigger;
  if (isTextEntry(element)) return "key";
  if (isChoice(element)) return "change";
  return element.hasAttribute("data-ruido-release") ? "press" : "click";
}

function isEmptyField(element: Element): boolean {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return element.value.length === 0 || (element.selectionStart === 0 && element.selectionEnd === 0);
  }
  return element instanceof HTMLElement && element.textContent === "";
}

export function keyKind(event: KeyboardEvent, element: Element): KeyKind | null {
  if (event.isComposing || event.key === "Process" || event.key === "Dead") return null;
  const deleting = event.key === "Backspace" || event.key === "Delete";
  if ((event.metaKey || event.ctrlKey) && !deleting) return null;
  if (event.repeat && !deleting) return null;
  if (deleting) return event.key === "Backspace" && isEmptyField(element) ? null : "delete";
  if (event.key === " ") return "space";
  if (event.key === "Enter") return "enter";
  return event.key.length === 1 ? "printable" : null;
}

const KEY_SHAPES: Record<KeyKind, PlayOptions> = {
  printable: {},
  space: { pitch: -1.5 },
  delete: { pitch: -3 },
  enter: { emphasis: "strong", pitch: -1 },
};

function keyNames(key: string): string[] {
  if (key === " ") return [key, "Space"];
  if (key === "Delete") return [key, "Backspace"];
  return key.length === 1 ? [key, key.toLowerCase()] : [key];
}

function keySound(cue: CueName, key: string, theme: PlayOptions["theme"]): KeyTweak | Cue | undefined {
  const keys = resolveCue(cue, theme)?.cue.keys;
  if (!keys) return undefined;
  const name = keyNames(key).find((candidate) => Object.prototype.hasOwnProperty.call(keys, candidate));
  return name === undefined ? undefined : keys[name];
}

function inherited(element: Element, attribute: string): string | null {
  return element.closest(`[${attribute}]`)?.getAttribute(attribute) ?? null;
}

export function optionsFor(element: Element): PlayOptions {
  const options: PlayOptions = {};
  const emphasis = inherited(element, "data-ruido-emphasis");
  if (emphasis) options.emphasis = emphasis as Emphasis;
  const theme = inherited(element, "data-ruido-theme");
  if (theme) options.theme = theme;
  const volume = Number.parseFloat(element.getAttribute("data-ruido-volume") ?? "");
  if (Number.isFinite(volume)) options.volume = volume;
  const pitch = Number.parseFloat(element.getAttribute("data-ruido-pitch") ?? "");
  if (Number.isFinite(pitch)) options.pitch = pitch;
  return options;
}

function isDisabled(element: Element): boolean {
  return element.matches(":disabled") || element.closest('[aria-disabled="true"]') !== null;
}

const UNSET = new Set(["", "true"]);

function cueOf(value: string, fallback: CueName, theme: PlayOptions["theme"]): CueName {
  if (UNSET.has(value)) return fallback;
  return resolveCue(value, theme) ? value : fallback;
}

const DEFAULT_CUE: Record<Trigger, CueName> = {
  click: "tap",
  press: "tap",
  change: "select",
  key: "type",
  hover: "select",
  focus: "select",
};

const PRESS_PITCH = -2;
const RELEASE_PITCH = 3;

type Held = Map<number | string, () => void>;

function pressId(event: Event): number | string {
  return "key" in event ? (event as KeyboardEvent).key : (event as PointerEvent).pointerId;
}

const pending = new WeakMap<Event, () => void>();

function prepare(
  event: Event,
  root: ParentNode,
  trigger: Trigger,
  extra?: ((element: Element) => PlayOptions | null) | null,
  held?: Held,
  key?: string,
): void {
  if (pending.has(event)) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const element = target.closest(SELECTOR);
  if (!element || !(root as Node).contains(element)) return;
  if (triggerOf(element) !== trigger || isDisabled(element) || isPassword(element)) return;
  const preset = extra ? extra(element) : {};
  if (preset === null) return;
  const name = element.getAttribute("data-ruido")?.trim() ?? "";
  const base = optionsFor(element);
  const cue = cueOf(name, DEFAULT_CUE[trigger], base.theme);
  const own = key === undefined ? undefined : keySound(cue, key, base.theme);
  if (isCue(own)) {
    pending.set(event, () => play(own, base));
    return;
  }
  const shape: PlayOptions = { ...preset, ...own };
  const merged: PlayOptions = { ...shape, ...base };
  if (shape.emphasis && base.emphasis !== "subtle") merged.emphasis = shape.emphasis;
  if (shape.pitch !== undefined) merged.pitch = shape.pitch + (base.pitch ?? 0);
  if (shape.volume !== undefined) merged.volume = shape.volume * (base.volume ?? 1);
  const release = held ? element.getAttribute("data-ruido-release")?.trim() : undefined;
  if (!held || release === undefined) {
    pending.set(event, () => play(cue, merged));
    return;
  }
  const pitch = merged.pitch ?? 0;
  const named = !UNSET.has(release) && resolveCue(release, merged.theme) !== null;
  const designed = named ? undefined : resolveCue(cue, merged.theme)?.cue.release;
  const shifted = !named && !designed;
  const down = shifted ? { ...merged, pitch: pitch + PRESS_PITCH } : merged;
  const up: PlayOptions = shifted ? { ...merged, emphasis: "subtle", pitch: pitch + RELEASE_PITCH } : merged;
  pending.set(event, () => {
    held.set(pressId(event), () => play(named ? release : (designed ?? cue), up));
    play(cue, down);
  });
}

function listen(root: ParentNode): () => void {
  const target = root as unknown as EventTarget;
  const page = root.ownerDocument ?? target;
  const held: Held = new Map();
  const flush = (event: Event) => {
    const run = pending.get(event);
    if (!run) return;
    pending.delete(event);
    run();
  };
  const press = (event: Event) => {
    held.delete(pressId(event));
    prepare(event, root, "press", null, held);
  };
  const cancel = (event: Event) => {
    held.delete(pressId(event));
  };
  const release = (event: Event) => {
    const run = held.get(pressId(event));
    cancel(event);
    run?.();
  };
  const endings: [string, (event: Event) => void][] = [
    ["pointerup", release],
    ["pointercancel", cancel],
    ["keyup", release],
  ];
  const listeners: [string, (event: Event) => void][] = [
    ["click", (event) => prepare(event, root, "click")],
    ["pointerdown", press],
    [
      "keydown",
      (event) => {
        const keyboard = event as KeyboardEvent;
        const shape = (element: Element) => {
          const kind = keyKind(keyboard, element);
          return kind ? KEY_SHAPES[kind] : null;
        };
        prepare(keyboard, root, "key", shape, undefined, keyboard.key);
        if ((keyboard.key === "Enter" || keyboard.key === " ") && !keyboard.repeat) press(keyboard);
      },
    ],
    ["change", (event) => prepare(event, root, "change")],
    ["focusin", (event) => prepare(event, root, "focus")],
    [
      "pointerover",
      (event) => {
        const pointer = event as PointerEvent;
        if (pointer.pointerType && pointer.pointerType !== "mouse") return;
        prepare(pointer, root, "hover", (element) => {
          const from = pointer.relatedTarget;
          return from instanceof Node && element.contains(from) ? null : {};
        });
      },
    ],
  ];
  for (const [type, listener] of listeners) {
    target.addEventListener(type, listener, { capture: true, passive: true });
    target.addEventListener(type, flush, { passive: true });
  }
  for (const [type, listener] of endings) page.addEventListener(type, listener, { capture: true, passive: true });
  return () => {
    for (const [type, listener] of listeners) target.removeEventListener(type, listener, { capture: true });
    setTimeout(() => {
      for (const [type] of listeners) target.removeEventListener(type, flush);
    });
    for (const [type, listener] of endings) page.removeEventListener(type, listener, { capture: true });
    held.clear();
  };
}

const bound = new WeakMap<ParentNode, { count: number; teardown: () => void }>();

export function bind(root?: ParentNode): () => void {
  const scope = root ?? (typeof document !== "undefined" ? document : undefined);
  if (!scope) return () => {};
  const existing = bound.get(scope);
  if (existing) existing.count++;
  else bound.set(scope, { count: 1, teardown: listen(scope) });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const entry = bound.get(scope);
    if (!entry) return;
    entry.count--;
    if (entry.count === 0) {
      entry.teardown();
      bound.delete(scope);
    }
  };
}

export type SoundParam =
  | CueName
  | {
      cue?: CueName;
      on?: Trigger;
      release?: CueName | boolean;
      emphasis?: Emphasis;
      theme?: string;
      volume?: number;
      pitch?: number;
    };

export function attrs(param: SoundParam = "tap"): Record<string, string> {
  const value = typeof param === "string" ? { cue: param } : param;
  const result: Record<string, string> = { "data-ruido": value.cue ?? "" };
  if (value.on) result["data-ruido-on"] = value.on;
  if (value.release) result["data-ruido-release"] = value.release === true ? "" : value.release;
  if (value.emphasis) result["data-ruido-emphasis"] = value.emphasis;
  if (value.theme) result["data-ruido-theme"] = value.theme;
  if (value.volume !== undefined) result["data-ruido-volume"] = String(value.volume);
  if (value.pitch !== undefined) result["data-ruido-pitch"] = String(value.pitch);
  return result;
}

const ATTRIBUTES = ["data-ruido", "data-ruido-on", "data-ruido-release", "data-ruido-emphasis", "data-ruido-theme", "data-ruido-volume", "data-ruido-pitch"];

export function attach(element: Element, param: SoundParam = "tap"): { update(param: SoundParam): void; destroy(): void } {
  const apply = (next: SoundParam) => {
    for (const name of ATTRIBUTES) element.removeAttribute(name);
    for (const [name, value] of Object.entries(attrs(next))) element.setAttribute(name, value);
  };
  apply(param);
  const unbind = bind();
  return {
    update: apply,
    destroy() {
      unbind();
      for (const name of ATTRIBUTES) element.removeAttribute(name);
    },
  };
}
