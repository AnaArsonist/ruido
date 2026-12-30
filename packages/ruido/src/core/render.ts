import { activeSpace, arrange, effectTails, EMPHASIS_GAIN } from "./cue.js";
import { acquireSend, insert, releaseSend, type Effect } from "./effect.js";
import { clamp, finite } from "./layer.js";
import { getNoise, type Bus } from "./output.js";
import { nudge } from "./random.js";
import type { Cue, Emphasis, Layer, PlayOptions, RenderContext, Theme } from "./types.js";

export interface Rendered {
  readonly end: number;
  readonly tail: number;
  readonly linger: number;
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
  random: () => number = Math.random,
): Rendered | null {
  const emphasis = toEmphasis(options.emphasis);
  const layers = arrange(cue.layers, emphasis);
  if (layers.length === 0) return null;

  const { vary } = cue;
  const pitch = 2 ** (finite(options.pitch, 0) / 12) * (vary?.pitch ? nudge(vary.pitch, random) : 1);
  const force = vary?.level ? nudge(vary.level, random) : 1;
  const stretch = Math.max(0.1, finite(options.stretch, 1)) * (vary?.time ? nudge(vary.time, random) : 1);

  const master = context.createGain();
  const level = cue.gain * theme.gain * EMPHASIS_GAIN[emphasis] * clamp(finite(options.volume, 1), 0, 1);
  master.gain.value = level;
  const pan = options.pan ? clamp(options.pan, -1, 1) : 0;
  const space = activeSpace(cue, theme);
  const { tail, linger } = effectTails(cue, layers, space);

  const owned: AudioNode[] = [master];
  const faders: AudioParam[] = [master.gain];
  let used: Effect[] = [];
  const tap = (from: AudioNode, effect: Effect, amount: number, panned: boolean): AudioParam | null => {
    if (amount <= 0) return null;
    const gain = context.createGain();
    gain.gain.value = amount;
    owned.push(gain);
    let node = from.connect(gain);
    if (pan && !panned) {
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      owned.push(panner);
      node = node.connect(panner);
    }
    node.connect(acquireSend(context, effect, bus.input).input);
    used.push(effect);
    return gain.gain;
  };

  let output: AudioNode = master;
  const sends: { effect: Effect; from: AudioNode }[] = [];
  for (const effect of cue.effects) {
    if (effect.mode === "insert") {
      output = insert(context, effect, output);
      owned.push(output);
    } else sends.push({ effect, from: output });
  }
  const chainEnd = output;
  if (pan) {
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    output.connect(panner);
    output = panner;
    owned.push(panner);
  }
  output.connect(bus.input);
  for (const { effect, from } of sends) {
    if (from === chainEnd) tap(output, effect, effect.mix, true);
    else tap(from, effect, effect.mix, false);
  }
  if (space) tap(output, space, space.mix * cue.room * theme.room, true);

  const groups = new Map<readonly Effect[], AudioNode>();
  const destinationOf = (layer: Layer): AudioNode => {
    const effects = layer.effects;
    if (!effects?.length) return master;
    const existing = groups.get(effects);
    if (existing) return existing;
    const input = context.createGain();
    owned.push(input);
    let node: AudioNode = input;
    for (const effect of effects) {
      if (effect.mode === "insert") {
        node = insert(context, effect, node);
        owned.push(node);
        continue;
      }
      const fader = tap(node, effect, effect.mix * level, false);
      if (fader) faders.push(fader);
    }
    node.connect(master);
    groups.set(effects, input);
    return input;
  };

  const base: Omit<RenderContext, "time" | "destination"> = {
    context,
    pitch,
    force,
    stretch,
    held,
    random,
    noise: (color) => getNoise(context, color),
  };
  const voices = layers.map((layer) =>
    layer.render({ ...base, destination: destinationOf(layer), time: startTime + layer.offset * stretch }),
  );

  return {
    get end() {
      return voices.reduce((end, voice) => Math.max(end, voice.end), -Infinity);
    },
    tail,
    linger,
    release(at) {
      return voices.reduce((end, voice) => Math.max(end, voice.release(at)), -Infinity);
    },
    stop(at) {
      for (const voice of voices) voice.stop(at);
    },
    fade(at, duration) {
      for (const param of faders) {
        param.cancelScheduledValues(at);
        param.setValueAtTime(param.value, at);
        param.setTargetAtTime(0, at, duration / 4);
      }
      for (const voice of voices) voice.stop(at + duration);
    },
    disconnect() {
      for (const node of owned) node.disconnect();
      for (const effect of used) releaseSend(context, effect);
      used = [];
    },
  };
}
