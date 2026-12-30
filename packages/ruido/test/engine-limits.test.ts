import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeContext, type FakeNode, type FakeParam } from "./fake-audio";

interface Tracked {
  faded: boolean;
  disconnected: boolean;
}

const rendered: Tracked[] = [];

vi.mock("../src/core/render", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/core/render")>();
  return {
    ...actual,
    renderCue: (...args: Parameters<typeof actual.renderCue>) => {
      const result = actual.renderCue(...args);
      if (!result) return result;
      const tracked: Tracked = { faded: false, disconnected: false };
      rendered.push(tracked);
      return {
        get end() {
          return result.end;
        },
        tail: result.tail,
        linger: result.linger,
        release: result.release,
        stop: result.stop,
        fade(at: number, duration: number) {
          tracked.faded = true;
          result.fade(at, duration);
        },
        disconnect() {
          tracked.disconnected = true;
          result.disconnect();
        },
      };
    },
  };
});

class TestContext extends FakeContext {
  static instance: TestContext | null = null;
  static initialState: AudioContextState = "running";
  static initiallyBlocked = false;
  resumes = 0;
  autoplayBlocked = false;
  resumeWait: Promise<void> | null = null;

  constructor() {
    super();
    this.state = TestContext.initialState;
    this.autoplayBlocked = TestContext.initiallyBlocked;
    TestContext.instance = this;
  }

  resume() {
    this.resumes++;
    if (this.autoplayBlocked) return new Promise<void>(() => {});
    if (this.resumeWait) {
      return this.resumeWait.then(() => {
        this.state = "running";
      });
    }
    this.state = "running";
    return Promise.resolve();
  }

  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
}

vi.stubGlobal("window", { AudioContext: TestContext, addEventListener() {} });

async function freshEngine() {
  vi.resetModules();
  TestContext.instance = null;
  return import("../src/core/engine");
}

beforeEach(() => {
  rendered.length = 0;
  TestContext.initialState = "running";
  TestContext.initiallyBlocked = false;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("engine limits", () => {
  it("keeps at most 32 voices sounding when a burst goes past the limit", async () => {
    const { start } = await freshEngine();
    for (let i = 0; i < 40; i++) start("success");

    const sounding = rendered.filter((voice) => !voice.faded && !voice.disconnected).length;
    expect(rendered.length).toBe(40);
    expect(sounding).toBeLessThanOrEqual(32);
  });

  it("plays a cue with a pitch, volume, stretch or delay that isn't a finite number", async () => {
    const { play } = await freshEngine();
    const options = [{ pitch: Number.NaN }, { volume: Number.NaN }, { stretch: Number.NaN }, { delay: Number.POSITIVE_INFINITY }];
    const cues = ["tap", "select", "toggle", "open"] as const;
    options.forEach((option, i) => expect(() => play(cues[i]!, option)).not.toThrow());

    const gains = TestContext.instance!.nodes
      .filter((node): node is FakeNode & { gain: FakeParam } => node.type === "gain")
      .map((node) => node.gain.value);
    expect(gains.every(Number.isFinite)).toBe(true);
    expect(rendered.length).toBe(options.length);
  });

  it("measures a cue's minInterval between the times it's due", async () => {
    const { play } = await freshEngine();
    vi.useFakeTimers();
    const heard = [{}, { delay: 0.4 }, { delay: 0.8 }].map((options) => play("tap", options).playing);
    const tooSoon = [{}, { delay: 0.41 }].map((options) => play("tap", options).playing);
    expect(heard).toEqual([true, true, true]);
    expect(tooSoon).toEqual([false, false]);
  });

  it("keeps a voice queued while a previously-running context resumes slowly", async () => {
    const { play } = await freshEngine();
    vi.useFakeTimers();
    play("tap");

    const audio = TestContext.instance!;
    const before = rendered.length;
    audio.state = "suspended";
    let finishResume!: () => void;
    audio.resumeWait = new Promise<void>((resolve) => {
      finishResume = resolve;
    });
    const handle = play("success");

    await vi.advanceTimersByTimeAsync(1000);
    expect(handle.playing).toBe(true);
    expect(rendered.length).toBe(before);

    finishResume();
    await vi.advanceTimersByTimeAsync(0);
    expect(rendered.length).toBe(before + 1);
  });

  it("drops queued voices when a previously-running context never resumes in time", async () => {
    const { play } = await freshEngine();
    vi.useFakeTimers();
    play("tap");

    const audio = TestContext.instance!;
    const before = rendered.length;
    audio.state = "suspended";
    let finishResume!: () => void;
    audio.resumeWait = new Promise<void>((resolve) => {
      finishResume = resolve;
    });
    const handles = [play("success"), play("success"), play("success")];

    await vi.advanceTimersByTimeAsync(5000);
    expect(handles.some((handle) => handle.playing)).toBe(false);

    finishResume();
    await vi.advanceTimersByTimeAsync(0);
    expect(rendered.length).toBe(before);
  });

  it("stops reporting a held sound as playing once it can't start", async () => {
    TestContext.initialState = "suspended";
    TestContext.initiallyBlocked = true;
    const { start, setEnabled } = await freshEngine();
    vi.useFakeTimers();

    const blocked = start("loading");
    const audio = TestContext.instance!;
    const waiting = start("loading");
    await vi.advanceTimersByTimeAsync(1000);
    expect(waiting.playing).toBe(false);

    audio.autoplayBlocked = false;
    const disabled = start("success");
    setEnabled(false);
    await vi.advanceTimersByTimeAsync(10);
    expect(disabled.playing).toBe(false);

    setEnabled(true);
    blocked.stop();
  });
});
