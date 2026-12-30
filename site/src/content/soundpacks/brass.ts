import { defineTheme, glass } from "@anaarsonist/ruido";
import { air, fm, impact, knock, struck, thud, tone, type ImpactBand, type ImpactHit } from "@anaarsonist/ruido/layers";
import { reverb } from "@anaarsonist/ruido/effects";

function hit(centre: number, ring: number, { width = 1.6, at = 0, level = 0 } = {}): ImpactHit {
  const bands = [-3, -2, -1, 0, 1, 2, 3].map((step): ImpactBand => {
    const octaves = step * 0.75;
    return [centre * 2 ** (octaves - 0.375), level - 6 * (octaves / width) ** 2, ring * 2 ** (-octaves * 0.6)];
  });
  return { at, bands: [...bands, [centre * 2 ** 2.625, -80, ring]] };
}

const tink = { coherence: 0.5, contact: 0.0001, spread: 2.5 };

const modes = (list: readonly (readonly [frequency: number, level: number, decay: number])[], at = 0): ImpactHit => ({
  at,
  bands: list.flatMap(([frequency, level, decay]): ImpactBand[] => [
    [frequency, level, decay],
    [frequency * 1.006, -80, decay],
  ]),
});

export const brass = defineTheme({
  name: "brass",
  extends: glass,
  space: reverb({ decay: 1.4, predelay: 0.02, damping: 0.45, tone: 5200, mix: 0.12 }),
  cues: {
    tap: {
      gain: 1.18,
      room: 0,
      vary: { pitch: 0.008, level: 0.1 },
      layers: [
        impact({ ...tink, peak: 0.3, hits: [hit(4200, 0.03, { width: 1.5 }), hit(3600, 0.02, { width: 1.5, at: 0.006, level: -10 }), modes([[1174.66, -12, 0.05], [3242, -5, 0.07], [4781, -8, 0.05], [7283, -12, 0.03]])] }),
        knock(294, { attack: 0.005, decay: 0.045, peak: 0.08, from: "normal" }),
        knock(147, { decay: 0.04, peak: 0.1, from: "strong" }),
      ],
      release: {
        gain: 1.27,
        room: 0,
        vary: { pitch: 0.008, level: 0.1 },
        layers: [impact({ ...tink, contact: 0.0008, peak: 0.2, hits: [hit(3000, 0.02, { width: 1.5 }), modes([[4781, -6, 0.035]])] })],
      },
    },
    type: {
      gain: 1.52,
      room: 0,
      minInterval: 0.035,
      vary: { pitch: 0.05, level: 0.2 },
      layers: [
        impact({ ...tink, peak: 0.2, hits: [hit(3600, 0.016, { width: 1.4 })] }),
        fm({ frequency: 2349.32, ratio: 3.5, index: 1.5, indexTo: 0, indexTime: 0.01, attack: 0.001, decay: 0.02, peak: 0.03, from: "normal" }),
        knock(300, { decay: 0.02, peak: 0.04, from: "strong" }),
      ],
      keys: {
        Space: {
          gain: 1.18,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.04, level: 0.16 },
          layers: [
            impact({ ...tink, peak: 0.2, hits: [hit(2600, 0.02, { width: 1.4 }), hit(2200, 0.018, { width: 1.4, at: 0.011, level: -5 })] }),
            fm({ frequency: 1567.98, ratio: 3.5, index: 1.5, indexTo: 0, indexTime: 0.012, attack: 0.001, decay: 0.026, peak: 0.03, from: "normal" }),
          ],
        },
        Backspace: {
          gain: 1.13,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.04, level: 0.16 },
          layers: [impact({ ...tink, peak: 0.2, hits: [hit(2000, 0.024, { width: 1.4 })] }), knock(200, { decay: 0.025, peak: 0.05, from: "normal" })],
        },
        Enter: {
          gain: 1.21,
          room: 0,
          vary: { pitch: 0.03, level: 0.1 },
          layers: [impact({ ...tink, peak: 0.22, hits: [hit(2000, 0.026, { width: 1.4 })] }), knock(200, { decay: 0.03, peak: 0.07 })],
        },
      },
    },
    select: {
      gain: 1.71,
      room: 0,
      vary: { pitch: 0.008, level: 0.08 },
      layers: [
        impact({ ...tink, peak: 0.26, hits: [hit(5000, 0.02, { width: 1.4 }), modes([[1760, -12, 0.04], [4858, -5, 0.05], [7163, -9, 0.03]])] }),
        knock(440, { decay: 0.02, peak: 0.1, from: "strong" }),
      ],
    },
    toggle: {
      gain: 1.08,
      room: 0,
      layers: [
        impact({ ...tink, peak: 0.3, hits: [hit(2400, 0.022, { width: 1.5 }), hit(3800, 0.022, { width: 1.5, at: 0.02, level: -2 }), modes([[4085, -7, 0.05], [6024, -11, 0.03]], 0.02)] }),
        knock(370, { decay: 0.03, peak: 0.1 }),
        knock(185, { decay: 0.04, peak: 0.16, from: "strong" }),
      ],
    },
    open: {
      gain: 1.34,
      room: 0.6,
      layers: [
        air(900, 3600, { attack: 0.03, decay: 0.18, peak: 0.14 }),
        struck({ frequency: 880, material: "bell", decay: 0.2, peak: 0.06, offset: 0.05, hardness: 2000, contact: 0.03 }),
        struck({ frequency: 1174.66, material: "bell", decay: 0.2, peak: 0.04, offset: 0.12, hardness: 0, from: "strong" }),
      ],
    },
    close: {
      gain: 1.38,
      layers: [
        air(3200, 800, { attack: 0.01, decay: 0.16, peak: 0.13 }),
        struck({ frequency: 587.33, material: "bell", decay: 0.14, peak: 0.07, offset: 0.03, hardness: 1600, contact: 0.03 }),
        thud(240, { decay: 0.06, peak: 0.2, offset: 0.03, from: "strong" }),
      ],
    },
    success: {
      gain: 1.53,
      room: 1.2,
      retrigger: "stack",
      layers: [
        struck({ frequency: 880, material: "bell", decay: 0.5, peak: 0.07, hardness: 2400, contact: 0.04 }),
        struck({ frequency: 1174.66, material: "bell", decay: 0.55, peak: 0.06, offset: 0.09, hardness: 0 }),
        struck({ frequency: 1479.98, material: "bell", decay: 0.6, peak: 0.045, offset: 0.18, hardness: 0, from: "strong" }),
        fm({ frequency: 293.66, ratio: 1, index: 0.6, attack: 0.03, decay: 0.6, peak: 0.03, from: "strong" }),
      ],
    },
    warning: {
      gain: 2.02,
      room: 0.9,
      layers: [
        fm({ frequency: 739.99, ratio: 1.41, index: 2.2, indexTo: 0.3, indexTime: 0.2, decay: 0.28, peak: 0.07 }),
        fm({ frequency: 739.99, ratio: 1.41, index: 2.2, indexTo: 0.3, indexTime: 0.2, decay: 0.3, peak: 0.055, offset: 0.15, from: "normal" }),
        struck({ frequency: 369.99, material: "bell", decay: 0.3, peak: 0.05, offset: 0.15, hardness: 0, from: "strong" }),
      ],
    },
    error: {
      gain: 1.06,
      layers: [
        struck({ frequency: 369.99, material: "metal", decay: 0.2, peak: 0.12, hardness: 1400, contact: 0.06 }),
        struck({ frequency: 311.13, material: "metal", decay: 0.28, peak: 0.12, offset: 0.1, hardness: 1400, contact: 0.06 }),
        thud(320, { decay: 0.05, peak: 0.16, from: "normal" }),
        tone({ frequency: 155.56, attack: 0.005, decay: 0.35, peak: 0.08, offset: 0.1, from: "strong" }),
      ],
    },
    notify: {
      gain: 1.26,
      room: 1.5,
      retrigger: "stack",
      layers: [
        struck({ frequency: 1760, material: "bell", decay: 0.8, peak: 0.06, hardness: 2600, contact: 0.03, shimmer: 6 }),
        struck({ frequency: 1760, material: "bell", decay: 0.7, peak: 0.04, offset: 0.22, hardness: 2000, contact: 0.02, from: "normal" }),
        struck({ frequency: 880, material: "bell", decay: 0.9, peak: 0.04, hardness: 0, from: "strong" }),
      ],
    },
    loading: {
      gain: 2.21,
      room: 1.6,
      minInterval: 0,
      layers: [
        fm({ frequency: 293.66, ratio: 2, index: 0.8, attack: 0.4, decay: 0.4, sustain: 0.7, release: 0.8, hold: 1.2, peak: 0.04, tremolo: { rate: 2.2, depth: 0.35 } }),
        fm({ frequency: 440, ratio: 3, index: 0.5, attack: 0.5, decay: 0.4, sustain: 0.6, release: 0.9, hold: 1.2, peak: 0.025, tremolo: { rate: 3.1, depth: 0.4, delay: 0.1 } }),
        tone({ frequency: 880, attack: 0.6, decay: 0.4, sustain: 0.5, release: 0.9, hold: 1.2, peak: 0.012, from: "normal" }),
        tone({ frequency: 146.83, attack: 0.6, decay: 0.5, sustain: 0.7, release: 0.9, hold: 1.2, peak: 0.02, from: "strong" }),
      ],
    },
  },
});
