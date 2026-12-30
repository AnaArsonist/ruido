import { defineTheme, glass } from "@anaarsonist/ruido";
import { air, impact, knock, noise, struck, thud, tone, type ImpactBand, type ImpactHit } from "@anaarsonist/ruido/layers";
import { reverb } from "@anaarsonist/ruido/effects";

function hit(centre: number, ring: number, { width = 1.6, at = 0, level = 0 } = {}): ImpactHit {
  const bands = [-3, -2, -1, 0, 1, 2, 3].map((step): ImpactBand => {
    const octaves = step * 0.75;
    return [centre * 2 ** (octaves - 0.375), level - 6 * (octaves / width) ** 2, ring * 2 ** (-octaves * 0.6)];
  });
  return { at, bands: [...bands, [centre * 2 ** 2.625, -80, ring]] };
}

const pad = { coherence: 0.6, contact: 0.004, spread: 2 };

export const felt = defineTheme({
  name: "felt",
  extends: glass,
  space: reverb({ decay: 0.7, predelay: 0.012, damping: 0.7, tone: 2600, mix: 0.12 }),
  cues: {
    tap: {
      gain: 0.68,
      room: 0,
      vary: { pitch: 0.01, level: 0.1 },
      layers: [
        impact({ ...pad, peak: 0.3, hits: [hit(520, 0.06, { width: 1.3 }), hit(380, 0.05, { width: 1.3, at: 0.008, level: -9 })] }),
        struck({ frequency: 698.46, material: "marimba", attack: 0.006, decay: 0.07, peak: 0.04, hardness: 0, from: "normal" }),
        noise({ color: "brown", type: "lowpass", frequency: 900, attack: 0.004, decay: 0.07, peak: 0.12, from: "normal" }),
        knock(150, { attack: 0.006, decay: 0.06, peak: 0.05, from: "normal" }),
        knock(175, { attack: 0.004, decay: 0.05, peak: 0.1, from: "strong" }),
      ],
      release: {
        gain: 1.21,
        room: 0,
        vary: { pitch: 0.01, level: 0.1 },
        layers: [impact({ ...pad, contact: 0.005, peak: 0.2, hits: [hit(620, 0.04, { width: 1.3 })] })],
      },
    },
    type: {
      gain: 0.67,
      room: 0,
      minInterval: 0.035,
      vary: { pitch: 0.06, level: 0.2 },
      layers: [
        impact({ ...pad, contact: 0.002, peak: 0.2, hits: [hit(700, 0.022, { width: 1.4 })] }),
        knock(230, { attack: 0.004, decay: 0.03, peak: 0.05, from: "normal" }),
        tone({ frequency: 698.46, attack: 0.003, decay: 0.03, peak: 0.03, from: "strong" }),
      ],
      keys: {
        Space: {
          gain: 0.57,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.05, level: 0.16 },
          layers: [impact({ ...pad, contact: 0.003, peak: 0.2, hits: [hit(480, 0.035, { width: 1.4 })] }), knock(160, { attack: 0.003, decay: 0.03, peak: 0.04, from: "normal" })],
        },
        Backspace: {
          gain: 0.55,
          room: 0,
          minInterval: 0.035,
          vary: { pitch: 0.05, level: 0.16 },
          layers: [impact({ ...pad, contact: 0.003, peak: 0.2, hits: [hit(380, 0.045, { width: 1.4 })] }), knock(120, { attack: 0.003, decay: 0.035, peak: 0.05, from: "normal" })],
        },
        Enter: {
          gain: 0.52,
          room: 0,
          vary: { pitch: 0.03, level: 0.1 },
          layers: [impact({ ...pad, contact: 0.003, peak: 0.22, hits: [hit(380, 0.05, { width: 1.4 })] }), knock(120, { attack: 0.003, decay: 0.04, peak: 0.07 })],
        },
      },
    },
    select: {
      gain: 1.3,
      room: 0,
      vary: { pitch: 0.008, level: 0.08 },
      layers: [
        impact({ ...pad, contact: 0.003, peak: 0.26, hits: [hit(900, 0.045, { width: 1.2 })] }),
        struck({ frequency: 880, material: "marimba", attack: 0.005, decay: 0.05, peak: 0.06, hardness: 0, from: "normal" }),
        noise({ color: "brown", type: "lowpass", frequency: 1200, attack: 0.004, decay: 0.05, peak: 0.08, from: "normal" }),
        knock(220, { attack: 0.003, decay: 0.03, peak: 0.1, from: "strong" }),
      ],
    },
    toggle: {
      gain: 0.64,
      room: 0,
      layers: [
        impact({ ...pad, contact: 0.003, peak: 0.3, hits: [hit(420, 0.04, { width: 1.3 }), hit(640, 0.035, { width: 1.3, at: 0.03, level: -3 })] }),
        thud(140, { decay: 0.05, peak: 0.3, from: "strong" }),
      ],
    },
    open: {
      gain: 1.32,
      room: 0.6,
      layers: [
        air(300, 1400, { attack: 0.04, decay: 0.2, peak: 0.2, color: "brown" }),
        struck({ frequency: 523.25, material: "marimba", attack: 0.008, decay: 0.14, peak: 0.07, offset: 0.05, hardness: 0 }),
        struck({ frequency: 698.46, material: "marimba", attack: 0.008, decay: 0.16, peak: 0.06, offset: 0.12, hardness: 0, from: "normal" }),
        tone({ frequency: 261.63, attack: 0.02, decay: 0.16, peak: 0.04, offset: 0.05, from: "strong" }),
      ],
    },
    close: {
      gain: 1.27,
      layers: [
        air(1300, 300, { attack: 0.01, decay: 0.16, peak: 0.2, color: "brown" }),
        struck({ frequency: 440, material: "marimba", attack: 0.008, decay: 0.12, peak: 0.08, offset: 0.03, hardness: 0 }),
        thud(160, { decay: 0.07, peak: 0.25, offset: 0.03, from: "strong" }),
      ],
    },
    success: {
      gain: 1.38,
      room: 1.2,
      retrigger: "stack",
      layers: [
        struck({ frequency: 523.25, material: "marimba", attack: 0.006, decay: 0.35, peak: 0.09, hardness: 700, contact: 0.03 }),
        struck({ frequency: 698.46, material: "marimba", attack: 0.006, decay: 0.4, peak: 0.08, offset: 0.08, hardness: 0 }),
        struck({ frequency: 880, material: "marimba", attack: 0.006, decay: 0.4, peak: 0.07, offset: 0.16, hardness: 0, from: "strong" }),
        tone({ frequency: 174.61, attack: 0.04, decay: 0.4, peak: 0.04, from: "strong" }),
      ],
    },
    warning: {
      gain: 1.43,
      room: 0.8,
      layers: [
        struck({ frequency: 440, material: "marimba", attack: 0.006, decay: 0.25, peak: 0.1, hardness: 800, contact: 0.04 }),
        struck({ frequency: 440, material: "marimba", attack: 0.006, decay: 0.28, peak: 0.08, offset: 0.15, hardness: 0, from: "normal" }),
        tone({ frequency: 220, attack: 0.01, decay: 0.25, peak: 0.05, offset: 0.15, from: "strong" }),
      ],
    },
    error: {
      gain: 1.02,
      layers: [
        struck({ frequency: 349.23, material: "marimba", attack: 0.006, decay: 0.2, peak: 0.13, hardness: 600, contact: 0.05 }),
        struck({ frequency: 293.66, material: "marimba", attack: 0.006, decay: 0.26, peak: 0.13, offset: 0.1, hardness: 0 }),
        thud(300, { decay: 0.05, peak: 0.16, from: "normal" }),
        tone({ frequency: 146.83, attack: 0.008, decay: 0.3, peak: 0.08, offset: 0.1, from: "strong" }),
      ],
    },
    notify: {
      gain: 1.63,
      room: 1.4,
      retrigger: "stack",
      layers: [
        struck({ frequency: 1046.5, material: "marimba", attack: 0.006, decay: 0.5, peak: 0.07, hardness: 900, contact: 0.03 }),
        struck({ frequency: 1567.98, material: "marimba", attack: 0.006, decay: 0.5, peak: 0.05, offset: 0.1, hardness: 0, from: "normal" }),
        tone({ frequency: 523.25, attack: 0.03, decay: 0.5, peak: 0.035, from: "strong" }),
      ],
    },
    loading: {
      gain: 1.21,
      room: 1.4,
      minInterval: 0,
      layers: [
        tone({ frequency: 174.61, waveform: "triangle", attack: 0.4, decay: 0.4, sustain: 0.7, release: 0.7, hold: 1.2, peak: 0.04, tremolo: { rate: 2.6, depth: 0.3 }, filter: { frequency: 800, q: 0.5 } }),
        tone({ frequency: 261.63, waveform: "triangle", detune: -4, attack: 0.5, decay: 0.4, sustain: 0.6, release: 0.8, hold: 1.2, peak: 0.05, tremolo: { rate: 1.9, depth: 0.35 }, filter: { frequency: 1000, q: 0.5 } }),
        tone({ frequency: 349.23, attack: 0.6, decay: 0.4, sustain: 0.5, release: 0.8, hold: 1.2, peak: 0.03, from: "normal" }),
        tone({ frequency: 87.31, attack: 0.6, decay: 0.5, sustain: 0.7, release: 0.9, hold: 1.2, peak: 0.04, from: "strong" }),
      ],
    },
  },
});
