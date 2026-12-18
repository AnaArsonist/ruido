import { glass } from "../themes/glass.js";
import { isCue, isTheme } from "./cue.js";
import type { Cue, CueName, Theme } from "./types.js";

const themes = new Map<string, Theme>([[glass.name, glass]]);
let current: Theme = glass;

export function registerTheme(theme: Theme): void {
  themes.set(theme.name, theme);
}

export function setTheme(theme: string | Theme): void {
  if (isTheme(theme)) {
    registerTheme(theme);
    current = theme;
    return;
  }
  const found = themes.get(theme);
  if (found) current = found;
}

export function getTheme(name?: string | Theme): Theme {
  if (name === undefined) return current;
  if (isTheme(name)) {
    if (!themes.has(name.name)) registerTheme(name);
    return name;
  }
  return themes.get(name) ?? current;
}

export function listThemes(): string[] {
  return [...themes.keys()];
}

export interface Resolved {
  cue: Cue;
  key: unknown;
  theme: Theme;
}

export function resolveCue(cue: CueName | Cue, theme?: string | Theme): Resolved | null {
  const active = getTheme(theme);
  if (isCue(cue)) return { cue, key: cue, theme: active };
  if (typeof cue !== "string") return null;
  const found = Object.prototype.hasOwnProperty.call(active.cues, cue) ? active.cues[cue] : undefined;
  return found ? { cue: found, key: cue, theme: active } : null;
}
