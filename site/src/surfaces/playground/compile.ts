import * as core from "@anaarsonist/ruido";
import { isCue, type Cue, type PlayOptions } from "@anaarsonist/ruido";
import * as effects from "@anaarsonist/ruido/effects";
import * as layers from "@anaarsonist/ruido/layers";
import * as themes from "@anaarsonist/ruido/themes";

const IMPORTS = /^\s*import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?\s*$/gm;

export interface Compiled {
  cue: Cue;
  options: PlayOptions;
}

export function compile(source: string): Compiled {
  let captured: Compiled | null = null;
  const capture = (cue: unknown, options: PlayOptions = {}) => {
    if (!isCue(cue)) throw new Error("play() needs a cue made with defineCue()");
    captured = { cue, options };
    return { playing: false, release() {}, stop() {} };
  };
  const scope: Record<string, unknown> = { ...core, ...layers, ...effects, ...themes, play: capture, start: capture };
  const names = Object.keys(scope).filter((name) => /^[A-Za-z_$][\w$]*$/.test(name));
  const body = source.replace(IMPORTS, "");
  new Function(...names, `"use strict";\n${body}`)(...names.map((name) => scope[name]));
  if (!captured) throw new Error("End with play(yourCue) so the playground knows what to render.");
  return captured;
}
