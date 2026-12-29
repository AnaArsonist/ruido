import { sharedSend } from "./effect.js";
import { clamp, finite } from "./layer.js";
import { createBus, getNoise, type Bus } from "./output.js";
import { getTheme, resolveCue, type Resolved } from "./registry.js";
import { renderCue, type Rendered } from "./render.js";
import type { Cue, CueName, Handle, PlayOptions } from "./types.js";

const LEAD = 0.004;
const MAX_VOICES = 32;
const REPLACE_FADE = 0.05;
const STEAL_FADE = 0.02;
const CLEANUP_PADDING = 0.25;
const RESUME_TIMEOUT = 300;
const SLOW_RESUME_TIMEOUT = 3000;
const IDLE_MIN = 1500;

interface Voice {
  key: unknown;
  rendered: Rendered;
  ended: boolean;
  fading?: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

let context: AudioContext | null = null;
let bus: Bus | null = null;
let enabled = true;
let volume = 1;
let armed = false;
let blocked = false;
let hasRun = false;
let tailUntil = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const active = new Set<Voice>();
const latest = new Map<unknown, Voice>();
const lastPlayed = new Map<unknown, number[]>();

type AudioContextConstructor = new (options?: AudioContextOptions) => AudioContext;

function audioConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function arm(): void {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const wake = () => {
    if (!blocked || !enabled || !context || context.state === "running") return;
    context.resume().then(
      () => {
        if (context?.state === "running") {
          blocked = false;
          hasRun = true;
        }
      },
      () => {},
    );
  };
  for (const type of ["pointerdown", "keydown", "touchend"]) {
    window.addEventListener(type, wake, { capture: true, passive: true });
  }
}

function getContext(): AudioContext | null {
  if (context && context.state !== "closed") return context;
  const Constructor = audioConstructor();
  if (!Constructor) return null;
  try {
    context = new Constructor({ latencyHint: "interactive" });
  } catch {
    return null;
  }
  bus = null;
  active.clear();
  latest.clear();
  blocked = false;
  hasRun = false;
  arm();
  return context;
}

function getBus(audio: AudioContext): Bus {
  if (!bus) bus = createBus(audio, volume);
  return bus;
}

function whenRunning(audio: AudioContext, timeout = hasRun ? SLOW_RESUME_TIMEOUT : RESUME_TIMEOUT): Promise<boolean> {
  if (audio.state === "running") {
    hasRun = true;
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let settled = false;
    const settle = (running: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (running) {
        hasRun = true;
      } else {
        blocked = true;
      }
      resolve(running);
    };
    const timer = setTimeout(() => settle(false), timeout);
    audio.resume().then(
      () => settle(audio.state === "running"),
      () => settle(false),
    );
  });
}

function clearIdle(): void {
  if (idleTimer !== undefined) clearTimeout(idleTimer);
  idleTimer = undefined;
}

function scheduleIdle(): void {
  clearIdle();
  const audio = context;
  if (!audio || active.size > 0) return;
  const wait = Math.max(IDLE_MIN, (tailUntil - audio.currentTime + 0.5) * 1000);
  idleTimer = setTimeout(() => {
    idleTimer = undefined;
    if (active.size === 0 && audio.state === "running") {
      hasRun = true;
      audio.suspend().catch(() => {});
    }
  }, wait);
}

function finish(voice: Voice): void {
  if (voice.ended) return;
  voice.ended = true;
  if (voice.timer !== undefined) clearTimeout(voice.timer);
  voice.rendered.disconnect();
  active.delete(voice);
  if (latest.get(voice.key) === voice) latest.delete(voice.key);
  if (active.size === 0) scheduleIdle();
}

function finishAt(voice: Voice, end: number): void {
  const audio = context;
  if (!audio || !Number.isFinite(end)) return;
  if (voice.timer !== undefined) clearTimeout(voice.timer);
  const { tail, linger } = voice.rendered;
  tailUntil = Math.max(tailUntil, end + tail);
  voice.timer = setTimeout(() => finish(voice), Math.max(0, end + linger - audio.currentTime + CLEANUP_PADDING) * 1000);
}

function fadeVoice(voice: Voice, at: number, duration: number): void {
  if (voice.ended) return;
  voice.fading = true;
  voice.rendered.fade(at, duration);
  finishAt(voice, at + duration);
}

function startVoice(audio: AudioContext, resolved: Resolved, options: PlayOptions, held: boolean): Voice | null {
  clearIdle();
  const output = getBus(audio);
  const at = audio.currentTime + LEAD + Math.max(0, finite(options.delay, 0));

  if (resolved.cue.retrigger === "replace") {
    const previous = latest.get(resolved.key);
    if (previous) fadeVoice(previous, at, REPLACE_FADE);
  }
  let oldest: Voice | undefined;
  let sounding = 0;
  for (const voice of active) {
    if (voice.fading) continue;
    oldest ??= voice;
    sounding++;
  }
  if (oldest && sounding >= MAX_VOICES) fadeVoice(oldest, at, STEAL_FADE);

  const rendered = renderCue(audio, output, resolved.cue, resolved.theme, options, held, at);
  if (!rendered) return null;
  const voice: Voice = { key: resolved.key, rendered, ended: false };
  active.add(voice);
  latest.set(resolved.key, voice);
  finishAt(voice, rendered.end);
  return voice;
}

class VoiceHandle implements Handle {
  private voice: Voice | null = null;
  private releasedEarly = false;
  private cancelled = false;

  get playing(): boolean {
    if (this.cancelled) return false;
    return this.voice ? !this.voice.ended : true;
  }

  attach(voice: Voice | null): void {
    if (!voice) {
      this.cancelled = true;
      return;
    }
    this.voice = voice;
    if (this.releasedEarly) this.release();
  }

  get isCancelled(): boolean {
    return this.cancelled;
  }

  release(): void {
    const voice = this.voice;
    if (!voice) {
      this.releasedEarly = true;
      return;
    }
    if (voice.ended || !context) return;
    finishAt(voice, voice.rendered.release(context.currentTime + LEAD));
  }

  stop(): void {
    this.cancelled = true;
    const voice = this.voice;
    if (!voice || voice.ended || !context) return;
    fadeVoice(voice, context.currentTime, STEAL_FADE);
  }
}

const silent: Handle = Object.freeze({ playing: false, release() {}, stop() {} });

function trigger(cue: CueName | Cue, options: PlayOptions, held: boolean): Handle {
  if (!enabled) return silent;
  const resolved = resolveCue(cue, options.theme);
  if (!resolved) return silent;
  const audio = getContext();
  if (!audio) return silent;

  if (!held && resolved.cue.minInterval > 0) {
    const gap = resolved.cue.minInterval * 1000;
    const time = now();
    const due = time + Math.max(0, finite(options.delay, 0)) * 1000;
    const recent = (lastPlayed.get(resolved.key) ?? []).filter((at) => time - at < gap);
    if (recent.some((at) => Math.abs(due - at) < gap)) return silent;
    lastPlayed.set(resolved.key, [...recent, due]);
  }

  const handle = new VoiceHandle();
  const go = (running = true) => {
    if (handle.isCancelled) return;
    handle.attach(running && enabled ? startVoice(audio, resolved, options, held) : null);
  };
  if (audio.state === "running") {
    hasRun = true;
    go();
  } else void whenRunning(audio).then(go);
  return handle;
}

export function play(cue: CueName | Cue = "tap", options: PlayOptions = {}): Handle {
  return trigger(cue, options, false);
}

export function start(cue: CueName | Cue, options: PlayOptions = {}): Handle {
  return trigger(cue, options, true);
}

export function stopAll(): void {
  const audio = context;
  if (!audio) return;
  for (const voice of [...active]) fadeVoice(voice, audio.currentTime, STEAL_FADE);
}

export function setEnabled(value: boolean): void {
  enabled = Boolean(value);
  if (!enabled) stopAll();
}

export function isEnabled(): boolean {
  return enabled;
}

export function setVolume(value: number): void {
  if (!Number.isFinite(value)) return;
  volume = clamp(value, 0, 1);
  if (context && bus) bus.level.gain.setTargetAtTime(volume, context.currentTime, 0.02);
}

export function getVolume(): number {
  return volume;
}

export async function unlock(): Promise<boolean> {
  const audio = getContext();
  if (!audio) return false;
  const running = await whenRunning(audio, 2000);
  if (!running) return false;
  blocked = false;
  const output = getBus(audio);
  getNoise(audio, "white");
  getNoise(audio, "pink");
  const { space } = getTheme();
  if (space) sharedSend(audio, space, output.input);
  return true;
}
