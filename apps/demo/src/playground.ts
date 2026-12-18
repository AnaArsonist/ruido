import * as core from "@anaarsonist/ruido";
import { isCue, play, renderToBuffer, type Cue, type Emphasis, type PlayOptions, type Theme } from "@anaarsonist/ruido";
import * as effects from "@anaarsonist/ruido/effects";
import * as layers from "@anaarsonist/ruido/layers";
import * as themes from "@anaarsonist/ruido/themes";

const header = `import { defineCue, play } from "@anaarsonist/ruido";
import { tone, fm, noise, struck, knock, tick, click, air, thud } from "@anaarsonist/ruido/layers";
import { reverb, room, hall, echo, saturate } from "@anaarsonist/ruido/effects";
`;

export const presets: Record<string, string> = {
  bell: `${header}
const bell = defineCue({
  effects: [hall({ mix: 0.3 })],
  layers: [
    fm({ frequency: 660, ratio: 3.5, index: 3.5, indexTo: 0.2,
         decay: 1.6, peak: 0.06, vibrato: { rate: 5, depth: 6, delay: 0.3 } }),
    struck({ frequency: 1320, material: "bell", decay: 1.4, peak: 0.04 }),
    noise({ type: "highpass", frequency: 6000, decay: 0.01, peak: 0.08 }),
  ],
});

play(bell);
`,
  pluck: `${header}
const pluck = defineCue({
  gain: 1.6,
  effects: [room({ mix: 0.15 })],
  layers: [
    fm({ frequency: 392, ratio: 1, index: 3, indexTo: 0, indexTime: 0.08,
         attack: 0.001, decay: 0.45, peak: 0.08 }),
    tone({ frequency: 784, waveform: "triangle", decay: 0.2, peak: 0.03 }),
    tick(3000, { decay: 0.003, peak: 0.1 }),
  ],
});

play(pluck);
`,
  zap: `${header}
const zap = defineCue({
  effects: [echo({ time: 0.11, feedback: 0.45, mix: 0.25 })],
  layers: [
    tone({ frequency: 2400, glideTo: 90, glideTime: 0.25, waveform: "sawtooth",
           decay: 0.3, peak: 0.04,
           filter: { frequency: 6000, glideTo: 300, glideTime: 0.25, q: 6 } }),
    noise({ type: "bandpass", frequency: 5000, glideTo: 400, decay: 0.15, peak: 0.08 }),
  ],
});

play(zap);
`,
  drip: `${header}
const drip = defineCue({
  gain: 1.4,
  room: 2,
  layers: [
    tone({ frequency: 500, glideTo: 1500, glideTime: 0.05, attack: 0.002, decay: 0.12, peak: 0.09 }),
    struck({ frequency: 1900, material: "glass", decay: 0.25, peak: 0.025, offset: 0.04, hardness: 0 }),
    knock(220, { decay: 0.02, peak: 0.08 }),
  ],
});

play(drip);
`,
  thump: `${header}
const thump = defineCue({
  gain: 1.5,
  effects: [saturate({ drive: 4, tone: 2500 })],
  layers: [
    tone({ frequency: 150, glideTo: 45, glideTime: 0.12, decay: 0.35, peak: 0.25 }),
    thud(400, { decay: 0.06, peak: 0.35 }),
    click(2200, { peak: 0.15 }),
  ],
});

play(thump);
`,
};

const STORAGE_KEY = "ruido:playground";
const IMPORTS = /^\s*import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?\s*$/gm;

interface Captured {
  cue: Cue;
  options: PlayOptions;
}

export function compile(source: string): Captured {
  let captured: Captured | null = null;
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

interface PlaygroundState {
  theme: () => Theme;
  emphasis: () => Emphasis;
  draw: (canvas: HTMLCanvasElement, buffer: AudioBuffer) => void;
  peakDb: (buffer: AudioBuffer) => number;
}

export function initPlayground({ theme, emphasis, draw, peakDb }: PlaygroundState) {
  const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
  const editor = $<HTMLTextAreaElement>("#custom-code");
  const canvas = $<HTMLCanvasElement>("#custom-wave");
  const meta = $<HTMLElement>("#custom-meta");
  const error = $<HTMLPreElement>("#custom-error");
  const presetBar = $<HTMLDivElement>("#presets");

  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { preset: string; code: string } | null;
    } catch {
      return null;
    }
  })();
  let preset = saved && presets[saved.preset] ? saved.preset : "bell";
  editor.value = saved?.code ?? presets[preset]!;

  let current: Captured | null = null;
  let token = 0;

  const showError = (message: string | null) => {
    error.hidden = message === null;
    error.textContent = message ?? "";
    editor.classList.toggle("invalid", message !== null);
  };

  const refresh = async () => {
    const mine = ++token;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset, code: editor.value }));
    try {
      const next = compile(editor.value);
      const buffer = await renderToBuffer(next.cue, { emphasis: emphasis(), theme: theme(), ...next.options, sampleRate: 22050 });
      if (mine !== token) return;
      current = next;
      draw(canvas, buffer);
      const db = peakDb(buffer);
      meta.textContent = `${next.cue.layers.length} layers · ${Math.round(buffer.duration * 1000)} ms · ${Number.isFinite(db) ? db.toFixed(1) : "−∞"} dB`;
      showError(null);
    } catch (problem) {
      if (mine !== token) return;
      showError(problem instanceof Error ? problem.message : String(problem));
    }
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), 150);
  };

  const playCurrent = () => {
    if (!current) return;
    play(current.cue, { emphasis: emphasis(), theme: theme(), ...current.options });
  };

  const buttons = Object.keys(presets).map((name) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(name === preset));
    button.addEventListener("click", () => {
      preset = name;
      for (const other of buttons) other.setAttribute("aria-checked", String(other === button));
      editor.value = presets[name]!;
      void refresh().then(playCurrent);
    });
    presetBar.append(button);
    return button;
  });

  editor.addEventListener("input", schedule);
  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      clearTimeout(timer);
      void refresh().then(playCurrent);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const { selectionStart, selectionEnd, value } = editor;
      editor.value = `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}`;
      editor.selectionStart = editor.selectionEnd = selectionStart + 2;
      schedule();
    }
  });

  $("#custom-play").addEventListener("click", playCurrent);
  $("#custom-reset").addEventListener("click", () => {
    editor.value = presets[preset]!;
    void refresh();
  });

  void refresh();
  return { refresh };
}
