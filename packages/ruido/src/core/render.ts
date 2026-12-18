import { arrange, EMPHASIS_GAIN } from "./cue.js";
import { insert, sharedSend, type Effect } from "./effect.js";
import { clamp, finite } from "./layer.js";
import { getNoise, type Bus } from "./output.js";
import { nudge } from "./random.js";
import type { Cue, Emphasis, PlayOptions, RenderContext, Theme } from "./types.js";

export interface Rendered {
  readonly end: number;
  readonly tail: number;
  release(at: number): number;
  stop(at: number): void;
  fade(at: number, duration: number): void;
  disconnect(): void;
}

const EMPHASES: readonly Emphasis[] = ["subtle", "normal", "strong"];

export function toEmphasis(value: unknown): Emphasis {
  return EMPHASES.includes(value as Emphasis) ? (value as Emphasis) : "normal";
}

export function renderCue(
  context: BaseAudioContext,
  bus: Bus,
  cue: Cue,
  theme: Theme,
  options: PlayOptions,
  held: boolean,
  startTime: number,
): Rendered | null {
  const emphasis = toEmphasis(options.emphasis);
  const layers = arrange(cue.layers, emphasis);
  if (layers.length === 0) return null;

  const { vary } = cue;
  const pitch = 2 ** (finite(options.pitch, 0) / 12) * (vary?.pitch ? nudge(vary.pitch) : 1);
  const force = vary?.level ? nudge(vary.level) : 1;
  const stretch = Math.max(0.1, finite(options.stretch, 1)) * (vary?.time ? nudge(vary.time) : 1);

  const master = context.createGain();
  const level = cue.gain * theme.gain * EMPHASIS_GAIN[emphasis] * clamp(finite(options.volume, 1), 0, 1);
  master.gain.value = level;

  const owned: AudioNode[] = [master];
  let output: AudioNode = master;
  for (const effect of cue.effects) {
    if (effect.mode !== "insert") continue;
    output = insert(context, effect, output);
    owned.push(output);
  }
  if (options.pan) {
    const panner = context.createStereoPanner();
    panner.pan.value = clamp(options.pan, -1, 1);
    output.connect(panner);
    output = panner;
    owned.push(panner);
  }
  output.connect(bus.input);

  let tail = 0;
  const send = (effect: Effect, amount: number) => {
    if (amount <= 0) return;
    const gain = context.createGain();
    gain.gain.value = amount;
    output.connect(gain).connect(sharedSend(context, effect, bus.input).input);
    owned.push(gain);
    tail = Math.max(tail, effect.tail);
  };
  for (const effect of cue.effects) if (effect.mode === "send") send(effect, effect.mix);
  if (theme.space) send(theme.space, theme.space.mix * cue.room * theme.room);

  const base: Omit<RenderContext, "time"> = {
    context,
    destination: master,
    pitch,
    force,
    stretch,
    held,
    random: Math.random,
    noise: (color) => getNoise(context, color),
  };
  const voices = layers.map((layer) => layer.render({ ...base, time: startTime + layer.offset * stretch }));

  return {
    get end() {
      return Math.max(...voices.map((voice) => voice.end));
    },
    tail,
    release(at) {
      return Math.max(...voices.map((voice) => voice.release(at)));
    },
    stop(at) {
      for (const voice of voices) voice.stop(at);
    },
    fade(at, duration) {
      master.gain.cancelScheduledValues(at);
      master.gain.setValueAtTime(master.gain.value, at);
      master.gain.setTargetAtTime(0, at, duration / 4);
      for (const voice of voices) voice.stop(at + duration);
    },
    disconnect() {
      for (const node of owned) node.disconnect();
    },
  };
}
