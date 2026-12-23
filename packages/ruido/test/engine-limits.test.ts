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
  resumes = 0;
  autoplayBlocked = false;

  constructor() {
    super();
    TestContext.instance = this;
  }

  resume() {
    this.resumes++;
    if (this.autoplayBlocked) return new Promise<void>(() => {});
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

  it("stops reporting a held sound as playing once it can't start", async () => {
    const { start, setEnabled } = await freshEngine();
    vi.useFakeTimers();

    const blocked = start("loading");
    const audio = TestContext.instance!;
    audio.state = "suspended";
    audio.autoplayBlocked = true;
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
