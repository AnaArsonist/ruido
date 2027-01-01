export type AudioContextConstructor = new (options?: AudioContextOptions) => AudioContext;
export type OfflineAudioContextConstructor = new (channels: number, length: number, sampleRate: number) => OfflineAudioContext;

export interface AudioHost {
  AudioContext: AudioContextConstructor;
  OfflineAudioContext: OfflineAudioContextConstructor;
  idleAfter?: number;
  resumeTimeout?: number;
  beforePlay?(context: AudioContext): void;
}

let host: AudioHost | null = null;

export function setAudioHost(next: AudioHost): void {
  host = next;
}

export function audioHost(): AudioHost | null {
  return host;
}

export function audioConstructor(): AudioContextConstructor | null {
  if (host) return host.AudioContext;
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

export function offlineConstructor(): OfflineAudioContextConstructor | null {
  if (host) return host.OfflineAudioContext;
  return (globalThis as unknown as { OfflineAudioContext?: OfflineAudioContextConstructor }).OfflineAudioContext ?? null;
}
