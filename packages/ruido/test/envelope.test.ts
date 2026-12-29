import { describe, expect, it } from "vitest";
import { envelopeLength, envelopeValue, resolveEnvelope, scheduleEnvelope } from "../src/core/envelope";
import { FakeParam } from "./fake-audio";

describe("envelope", () => {
  it("fills defaults and clamps sustain", () => {
    const env = resolveEnvelope({ sustain: 3 });
    expect(env.sustain).toBe(1);
    expect(env.attack).toBeGreaterThan(0);
  });

  it("reaches peak at the end of the attack and falls 60 dB over the decay", () => {
    const env = resolveEnvelope({ attack: 0.01, decay: 0.2, peak: 1 });
    expect(envelopeValue(env, 1, 0)).toBe(0);
    expect(envelopeValue(env, 1, 0.01)).toBeCloseTo(1, 5);
    expect(envelopeValue(env, 1, 0.21)).toBeCloseTo(0.001, 4);
  });

  it("measures percussive and sustained lengths", () => {
    expect(envelopeLength(resolveEnvelope({ attack: 0.01, decay: 0.2 }))).toBeCloseTo(0.21);
    expect(envelopeLength(resolveEnvelope({ attack: 0.1, sustain: 0.5, hold: 1, release: 0.3 }))).toBeCloseTo(1.4);
  });

  it("holds a sustained envelope until released", () => {
    const param = new FakeParam();
    const env = resolveEnvelope({ attack: 0.1, decay: 0.2, sustain: 0.5, release: 0.3, peak: 1 });
    const scheduled = scheduleEnvelope(param as unknown as AudioParam, env, 1, 0, true);
    expect(scheduled.end).toBe(Infinity);
    expect(scheduled.release(2)).toBeCloseTo(2.3);
    expect(scheduled.end).toBeCloseTo(2.3);
    expect(scheduled.release(3)).toBeCloseTo(2.3);
    const last = param.events.at(-1)!;
    expect(last.method).toBe("setTargetAtTime");
    expect(last.args[0]).toBe(0);
  });

  it("carries on from the current level when let go during the attack", () => {
    const env = resolveEnvelope({ attack: 0.4, sustain: 0.5, release: 0.3 });
    const ramps = (end: (scheduled: ReturnType<typeof scheduleEnvelope>) => void) => {
      const param = new FakeParam();
      end(scheduleEnvelope(param as unknown as AudioParam, env, 1, 0, true));
      const cancelled = param.events.findIndex((event) => event.method === "cancelScheduledValues");
      return param.events.slice(cancelled + 1).filter((event) => event.method === "linearRampToValueAtTime");
    };
    for (const end of ["release", "cut"] as const) {
      const [ramp] = ramps((scheduled) => scheduled[end](0.1));
      expect(ramp?.args[0]).toBeCloseTo(0.25);
      expect(ramp?.args[1]).toBe(0.1);
      expect(ramps((scheduled) => scheduled[end](1))).toEqual([]);
    }
  });

  it("releases a sustained one-shot after its hold", () => {
    const param = new FakeParam();
    const env = resolveEnvelope({ attack: 0.1, sustain: 0.5, hold: 0.5, release: 0.2 });
    const scheduled = scheduleEnvelope(param as unknown as AudioParam, env, 1, 1, false);
    expect(scheduled.end).toBeCloseTo(1.8);
  });

  it("ignores release on a percussive envelope", () => {
    const param = new FakeParam();
    const env = resolveEnvelope({ attack: 0.001, decay: 0.1 });
    const scheduled = scheduleEnvelope(param as unknown as AudioParam, env, 1, 0, true);
    expect(scheduled.release(0.01)).toBeCloseTo(0.101);
  });
});
