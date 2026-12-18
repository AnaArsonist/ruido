import { cueLength } from "./cue.js";
import { finite } from "./layer.js";
import { createBus } from "./output.js";
import { resolveCue } from "./registry.js";
import { renderCue, toEmphasis } from "./render.js";
import type { Cue, CueName, PlayOptions } from "./types.js";

export interface RenderOptions extends PlayOptions {
  sampleRate?: number;
  tail?: boolean;
}

type OfflineConstructor = new (channels: number, length: number, sampleRate: number) => OfflineAudioContext;

export async function renderToBuffer(cue: CueName | Cue, options: RenderOptions = {}): Promise<AudioBuffer> {
  const resolved = resolveCue(cue, options.theme);
  if (!resolved) throw new Error(`ruido: unknown cue "${String(cue)}"`);
  const Offline = (globalThis as unknown as { OfflineAudioContext?: OfflineConstructor }).OfflineAudioContext;
  if (!Offline) throw new Error("ruido: OfflineAudioContext is not available here");

  const sampleRate = options.sampleRate ?? 48000;
  const stretch = Math.max(0.1, finite(options.stretch, 1)) * (1 + (resolved.cue.vary?.time ?? 0));
  const effects = [...resolved.cue.effects, ...(resolved.theme.space ? [resolved.theme.space] : [])];
  const tail = options.tail === false ? 0 : Math.max(0, ...effects.map((effect) => effect.tail));
  const delay = Math.max(0, finite(options.delay, 0));
  const seconds = delay + cueLength(resolved.cue, toEmphasis(options.emphasis), stretch) + tail + 0.05;

  const context = new Offline(2, Math.max(1, Math.ceil(seconds * sampleRate)), sampleRate);
  const bus = createBus(context);
  renderCue(context, bus, resolved.cue, resolved.theme, options, false, delay);
  return context.startRendering();
}
