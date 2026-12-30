type Event = { method: string; args: number[] };

export class FakeParam {
  value: number;
  events: Event[] = [];
  constructor(value = 0) {
    this.value = value;
  }
  private record(method: string, ...args: number[]) {
    for (const arg of args) if (!Number.isFinite(arg)) throw new Error(`${method} got non-finite ${arg}`);
    this.events.push({ method, args });
    return this;
  }
  setValueAtTime(value: number, time: number) {
    return this.record("setValueAtTime", value, time);
  }
  linearRampToValueAtTime(value: number, time: number) {
    return this.record("linearRampToValueAtTime", value, time);
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    if (value <= 0) throw new Error("exponential ramp to non-positive value");
    return this.record("exponentialRampToValueAtTime", value, time);
  }
  setTargetAtTime(value: number, time: number, constant: number) {
    if (constant <= 0) throw new Error("time constant must be positive");
    return this.record("setTargetAtTime", value, time, constant);
  }
  cancelScheduledValues(time: number) {
    return this.record("cancelScheduledValues", time);
  }
}

export class FakeNode {
  connections: unknown[] = [];
  constructor(readonly context: FakeContext, readonly type: string) {
    context.nodes.push(this);
  }
  connect<T>(target: T): T {
    this.connections.push(target);
    return target;
  }
  disconnect() {
    this.connections = [];
  }
}

class FakeSource extends FakeNode {
  started: number[] = [];
  stopped: number[] = [];
  onended: (() => void) | null = null;
  start(time = 0) {
    this.started.push(time);
  }
  stop(time = 0) {
    if (this.started.length === 0) throw new Error("stop before start");
    this.stopped.push(time);
  }
}

export class FakeContext {
  nodes: FakeNode[] = [];
  sampleRate = 48000;
  currentTime = 0;
  state = "running";
  destination = new FakeNode(this, "destination");

  createGain() {
    return Object.assign(new FakeNode(this, "gain"), { gain: new FakeParam(1) });
  }
  createOscillator() {
    return Object.assign(new FakeSource(this, "oscillator"), {
      type: "sine",
      frequency: new FakeParam(440),
      detune: new FakeParam(0),
    });
  }
  createBufferSource() {
    const source = Object.assign(new FakeSource(this, "buffer"), { buffer: null, loop: false });
    Object.defineProperty(source, "playbackRate", { value: new FakeParam(1), enumerable: false });
    return source;
  }
  createBiquadFilter() {
    return Object.assign(new FakeNode(this, "filter"), {
      type: "lowpass",
      frequency: new FakeParam(350),
      Q: new FakeParam(1),
    });
  }
  createStereoPanner() {
    return Object.assign(new FakeNode(this, "panner"), { pan: new FakeParam(0) });
  }
  createConvolver() {
    return Object.assign(new FakeNode(this, "convolver"), { buffer: null, normalize: true });
  }
  createWaveShaper() {
    return Object.assign(new FakeNode(this, "shaper"), { curve: null, oversample: "none" });
  }
  createDynamicsCompressor() {
    return Object.assign(new FakeNode(this, "compressor"), {
      threshold: new FakeParam(),
      knee: new FakeParam(),
      ratio: new FakeParam(),
      attack: new FakeParam(),
      release: new FakeParam(),
    });
  }
  createDelay() {
    return Object.assign(new FakeNode(this, "delay"), { delayTime: new FakeParam() });
  }
  createChannelMerger() {
    return new FakeNode(this, "merger");
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { length, sampleRate, numberOfChannels: channels, duration: length / sampleRate, getChannelData: (i: number) => data[i]! };
  }
}

export const asContext = (fake: FakeContext) => fake as unknown as BaseAudioContext;
