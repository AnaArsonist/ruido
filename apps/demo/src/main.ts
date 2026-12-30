import {
  bind,
  cues,
  glass,
  play,
  renderToBuffer,
  setEnabled,
  setTheme,
  setVolume,
  start,
  type Emphasis,
  type Handle,
  type Theme,
} from "@anaarsonist/ruido";
import { plastic, synth, wood } from "@anaarsonist/ruido/themes";
import { initPlayground } from "./playground";

const themes: Theme[] = [glass, wood, synth, plastic];
const emphases: Emphasis[] = ["subtle", "normal", "strong"];

const jobs: Record<(typeof cues)[number], string> = {
  tap: "Buttons and links",
  type: "Keystrokes in a field",
  select: "Options, tabs, lists",
  toggle: "Switches and checkboxes",
  open: "Menus, drawers, dialogs",
  close: "Dismissing and closing",
  success: "Confirmed completion",
  warning: "Done, but needs a look",
  error: "Failure or refusal",
  notify: "Something arrived",
  loading: "Hold: sustained while busy",
};

const state = { theme: glass, emphasis: "normal" as Emphasis };

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;

function segmented<T>(container: HTMLElement, items: T[], label: (item: T) => string, initial: T, onChange: (item: T) => void) {
  const buttons = items.map((item) => {
    const button = document.createElement("button");
    button.textContent = label(item);
    button.setAttribute("role", "radio");
    button.setAttribute("data-ruido", "select");
    button.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-checked", String(other === button));
      onChange(item);
    });
    button.setAttribute("aria-checked", String(item === initial));
    container.append(button);
    return button;
  });
}

function drawWave(canvas: HTMLCanvasElement, buffer: AudioBuffer) {
  const context = canvas.getContext("2d")!;
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const step = Math.max(1, Math.floor(left.length / width));
  let loudest = 0;
  for (let i = 0; i < left.length; i++) loudest = Math.max(loudest, Math.abs(((left[i] ?? 0) + (right[i] ?? 0)) / 2));
  const scale = loudest > 0 ? 1 / loudest : 1;
  const style = getComputedStyle(canvas);
  context.fillStyle = style.getPropertyValue("--wave").trim() || "#fff";
  const middle = height / 2;
  for (let x = 0; x < width; x++) {
    let min = 0;
    let max = 0;
    for (let i = x * step; i < Math.min(left.length, (x + 1) * step); i++) {
      const value = (((left[i] ?? 0) + (right[i] ?? 0)) / 2) * scale;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    const top = middle - max * middle * 0.95;
    const bottom = middle - min * middle * 0.95;
    context.fillRect(x, top, 1, Math.max(1, bottom - top));
  }
}

function peakDb(buffer: AudioBuffer): number {
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const value of buffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(value));
  }
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

const cards = new Map<string, { canvas: HTMLCanvasElement; meta: HTMLElement }>();

function buildCards() {
  const grid = $<HTMLDivElement>("#cues");
  for (const name of cues) {
    const card = document.createElement("button");
    card.className = "card";
    card.innerHTML = `<div class="card-head"><strong>${name}</strong><span class="meta"></span></div><canvas width="320" height="72"></canvas><p>${jobs[name]}</p>`;
    const canvas = card.querySelector("canvas")!;
    const meta = card.querySelector<HTMLElement>(".meta")!;
    cards.set(name, { canvas, meta });

    if (name === "loading") {
      card.classList.add("hold");
      let handle: Handle | null = null;
      const release = () => {
        handle?.release();
        handle = null;
        card.classList.remove("active");
      };
      card.addEventListener("pointerdown", () => {
        handle?.release();
        handle = start("loading", { theme: state.theme, emphasis: state.emphasis });
        card.classList.add("active");
      });
      card.addEventListener("pointerup", release);
      card.addEventListener("pointerleave", release);
      card.addEventListener("pointercancel", release);
    } else {
      card.addEventListener("click", () => {
        play(name, { theme: state.theme, emphasis: state.emphasis });
        card.classList.remove("flash");
        void card.offsetWidth;
        card.classList.add("flash");
      });
    }
    grid.append(card);
  }
}

let renderToken = 0;

async function renderCards() {
  const token = ++renderToken;
  for (const name of cues) {
    const card = cards.get(name);
    if (!card) continue;
    const buffer = await renderToBuffer(name, { theme: state.theme, emphasis: state.emphasis, sampleRate: 22050 });
    if (token !== renderToken) return;
    drawWave(card.canvas, buffer);
    const db = peakDb(buffer);
    card.meta.textContent = `${Math.round(buffer.duration * 1000)} ms · ${Number.isFinite(db) ? db.toFixed(1) : "−∞"} dB`;
  }
}

function syncForm() {
  const form = $<HTMLDivElement>("#form");
  form.setAttribute("data-ruido-theme", state.theme.name);
  form.setAttribute("data-ruido-emphasis", state.emphasis);
  document.documentElement.dataset.theme = state.theme.name;
}

function init() {
  setVolume(0.8);
  bind();
  buildCards();
  const playground = initPlayground({ theme: () => state.theme, emphasis: () => state.emphasis, draw: drawWave, peakDb });

  segmented($("#themes"), themes, (theme) => theme.name, state.theme, (theme) => {
    state.theme = theme;
    setTheme(theme);
    syncForm();
    void renderCards();
    void playground.refresh();
  });
  segmented($("#emphasis"), emphases, (emphasis) => emphasis, state.emphasis, (emphasis) => {
    state.emphasis = emphasis;
    syncForm();
    void renderCards();
    void playground.refresh();
  });

  $<HTMLInputElement>("#volume").addEventListener("input", (event) => {
    setVolume(Number((event.target as HTMLInputElement).value));
  });

  const mute = $<HTMLButtonElement>("#mute");
  mute.addEventListener("click", () => {
    const muted = mute.getAttribute("aria-pressed") !== "true";
    mute.setAttribute("aria-pressed", String(muted));
    mute.textContent = muted ? "Sound off" : "Sound on";
    setEnabled(!muted);
  });

  const panel = $<HTMLDivElement>("#panel");
  $("#open-panel").addEventListener("click", () => (panel.hidden = false));
  $("#close-panel").addEventListener("click", () => (panel.hidden = true));

  syncForm();
  void renderCards();
}

init();
