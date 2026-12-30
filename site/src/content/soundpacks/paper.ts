import { defineTheme, glass } from "@anaarsonist/ruido";
import { air, impact, knock, noise, struck, thud, tone, type ImpactBand, type ImpactHit } from "@anaarsonist/ruido/layers";
import { room } from "@anaarsonist/ruido/effects";

function hit(centre: number, ring: number, { width = 1.6, at = 0, level = 0 } = {}): ImpactHit {
  const bands = [-3, -2, -1, 0, 1, 2, 3].map((step): ImpactBand => {
    const octaves = step * 0.75;
    return [centre * 2 ** (octaves - 0.375), level - 6 * (octaves / width) ** 2, ring * 2 ** (-octaves * 0.6)];
  });
  return { at, bands: [...bands, [centre * 2 ** 2.625, -80, ring]] };
}

const sheet = { coherence: 0.05, contact: 0.003, spread: 4 };

export const paper = defineTheme({
  name: "paper",
  extends: glass,
  space: room({ decay: 0.22, damping: 0.8, tone: 2400, mix: 0.06 }),
  cues: {
    tap: {
      gain: 1.01,
      room: 0,
      vary: { pitch: 0.02, level: 0.12 },
      layers: [
        impact({ ...sheet, peak: 0.3, hits: [hit(2200, 0.045, { width: 2 }), hit(3800, 0.02, { at: 0.009, level: -8 }), hit(5200, 0.014, { at: 0.024, level: -15 })] }),
        noise({ color: "pink", type: "bandpass", frequency: 1500, q: 0.8, attack: 0.004, decay: 0.07, peak: 0.1, from: "normal" }),
        knock(200, { attack: 0.005, decay: 0.05, peak: 0.05, from: "normal" }),
        thud(170, { decay: 0.05, peak: 0.15, from: "strong" }),
      ],
      release: {
        gain: 1.17,
        room: 0,
        vary: { pitch: 0.02, level: 0.12 },
        layers: [impact({ ...sheet, contact: 0.004, peak: 0.2, hits: [hit(1700, 0.03, { width: 2 }), hit(3400, 0.014, { at: 0.007, level: -10 })] })],
      },
    },
    type: {
      gain: 1.07,
      room: 0,
      minInterval: 0.035,
      vary: { pitch: 0.07, level: 0.2 },
      layers: [
        impact({ ...sheet, contact: 0.001, peak: 0.22, hits: [hit(3200, 0.02, { width: 1.8 }), hit(4400, 0.01, { at: 0.006, level: -10 })] }),
        noise({ color: "brown", type: "bandpass", frequency: 900, q: 1.5, attack: 0.0015, decay: 0.022, peak: 0.3, from: "normal" }),
        knock(180, { decay: 0.02, peak: 0.04, from: "strong" }),
      ],
      keys: {
        Space: {
          gain: 1.08,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.05, level: 0.16 },
          layers: [impact({ ...sheet, contact: 0.0015, peak: 0.22, hits: [hit(2000, 0.02, { width: 1.8 }), hit(2600, 0.016, { at: 0.012, level: -4 })] })],
        },
        Backspace: {
          gain: 1,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.05, level: 0.16 },
          layers: [impact({ ...sheet, contact: 0.002, peak: 0.22, hits: [hit(1500, 0.03, { width: 1.8 })] }), knock(150, { decay: 0.03, peak: 0.04, from: "normal" })],
        },
        Enter: {
          gain: 1.08,
          room: 0,
          vary: { pitch: 0.03, level: 0.1 },
          layers: [impact({ ...sheet, contact: 0.002, peak: 0.24, hits: [hit(1500, 0.036, { width: 1.8 })] }), knock(150, { decay: 0.035, peak: 0.06 })],
        },
      },
    },
    select: {
      gain: 1.07,
      room: 0,
      vary: { pitch: 0.02, level: 0.1 },
      layers: [
        impact({ ...sheet, peak: 0.3, hits: [hit(2800, 0.03), hit(1700, 0.028, { at: 0.014, level: -5 })] }),
        knock(300, { decay: 0.02, peak: 0.03, from: "strong" }),
      ],
    },
    toggle: {
      gain: 1.22,
      room: 0,
      layers: [
        impact({ ...sheet, contact: 0.001, peak: 0.3, hits: [hit(1800, 0.018), hit(3200, 0.016, { at: 0.028, level: -2 })] }),
        knock(280, { decay: 0.03, peak: 0.08 }),
        thud(150, { decay: 0.05, peak: 0.3, from: "strong" }),
      ],
    },
    open: {
      gain: 3.15,
      room: 0.6,
      layers: [
        air(500, 3000, { attack: 0.03, decay: 0.2, peak: 0.3 }),
        noise({ color: "pink", type: "bandpass", frequency: 3600, q: 1, attack: 0.004, decay: 0.04, peak: 0.3, offset: 0.15, from: "normal" }),
        struck({ frequency: 659.25, material: "wood", decay: 0.1, peak: 0.05, offset: 0.16, hardness: 0, from: "strong" }),
      ],
    },
    close: {
      gain: 3.84,
      layers: [
        air(2800, 450, { attack: 0.008, decay: 0.16, peak: 0.3 }),
        thud(240, { decay: 0.05, peak: 0.14, offset: 0.09, from: "normal" }),
        knock(160, { decay: 0.04, peak: 0.05, offset: 0.09, from: "strong" }),
      ],
    },
    success: {
      gain: 1.49,
      room: 1,
      retrigger: "stack",
      layers: [
        struck({ frequency: 587.33, material: "wood", decay: 0.22, peak: 0.1, hardness: 1100, contact: 0.05 }),
        struck({ frequency: 880, material: "wood", decay: 0.3, peak: 0.09, offset: 0.08, hardness: 1100, contact: 0.04 }),
        noise({ color: "pink", type: "bandpass", frequency: 2600, q: 0.9, attack: 0.004, decay: 0.05, peak: 0.12, from: "normal" }),
        struck({ frequency: 1174.66, material: "wood", decay: 0.3, peak: 0.06, offset: 0.16, hardness: 0, from: "strong" }),
      ],
    },
    warning: {
      gain: 1.8,
      room: 1.2,
      layers: [
        struck({ frequency: 659.25, material: "wood", decay: 0.16, peak: 0.1, hardness: 1300, contact: 0.06 }),
        struck({ frequency: 659.25, material: "wood", decay: 0.2, peak: 0.08, offset: 0.14, hardness: 1300, contact: 0.05, from: "normal" }),
        knock(220, { decay: 0.04, peak: 0.12, offset: 0.14, from: "strong" }),
      ],
    },
    error: {
      gain: 0.86,
      layers: [
        struck({ frequency: 277.18, material: "wood", decay: 0.2, peak: 0.16, hardness: 800, contact: 0.08 }),
        struck({ frequency: 233.08, material: "wood", decay: 0.28, peak: 0.16, offset: 0.1, hardness: 800, contact: 0.08 }),
        noise({ color: "pink", type: "lowpass", frequency: 1400, attack: 0.002, decay: 0.06, peak: 0.12, from: "normal" }),
        thud(130, { decay: 0.1, peak: 0.35, offset: 0.1, from: "strong" }),
      ],
    },
    notify: {
      gain: 1.88,
      room: 1.2,
      retrigger: "stack",
      layers: [
        struck({ frequency: 1174.66, material: "marimba", decay: 0.4, peak: 0.07, hardness: 1200, contact: 0.04 }),
        struck({ frequency: 1760, material: "marimba", decay: 0.4, peak: 0.05, offset: 0.1, hardness: 0, from: "normal" }),
        struck({ frequency: 587.33, material: "marimba", decay: 0.5, peak: 0.05, hardness: 0, from: "strong" }),
      ],
    },
    loading: {
      gain: 4.77,
      room: 1.2,
      minInterval: 0,
      layers: [
        noise({ color: "pink", type: "bandpass", frequency: 1800, q: 0.7, attack: 0.35, decay: 0.3, sustain: 0.7, release: 0.5, hold: 1.2, peak: 0.12, tremolo: { rate: 3.1, depth: 0.6 } }),
        noise({ color: "brown", type: "lowpass", frequency: 700, attack: 0.45, decay: 0.3, sustain: 0.7, release: 0.6, hold: 1.2, peak: 0.035, tremolo: { rate: 1.9, depth: 0.4 }, from: "normal" }),
        tone({ frequency: 146.83, attack: 0.5, decay: 0.4, sustain: 0.7, release: 0.7, hold: 1.2, peak: 0.012, from: "strong" }),
      ],
    },
  },
});
