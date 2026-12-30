import { defineTheme, glass, type Layer } from "@anaarsonist/ruido";
import { knock, noise, thud, tone } from "@anaarsonist/ruido/layers";
import { reverb } from "@anaarsonist/ruido/effects";

interface Part {
  decay?: number;
  peak?: number;
  offset?: number;
  from?: "normal" | "strong";
}

const placed = ({ offset, from }: Part) => ({ ...(offset ? { offset } : {}), ...(from ? { from } : {}) });

const SHELL = [
  [1, 1, 1],
  [0.62, 0.4, 1.3],
  [1.43, 0.45, 0.7],
  [1.92, 0.28, 0.5],
  [2.75, 0.16, 0.35],
] as const;

function snap(frequency: number, { decay = 0.013, peak = 0.16, edge = 1, ...rest }: Part & { edge?: number } = {}): Layer[] {
  const at = placed(rest);
  return [
    ...SHELL.map(([ratio, level, length]) =>
      tone({ ...at, frequency: frequency * ratio, attack: 0.0005, decay: decay * length, peak: peak * level }),
    ),
    noise({ ...at, type: "bandpass", frequency: frequency * 2.2, q: 0.7, attack: 0.0005, decay: decay * 0.4, peak: peak * 1.6 * edge }),
  ];
}

function tok(frequency: number, { decay = 0.1, peak = 0.12, touch = 1, ...rest }: Part & { touch?: number } = {}): Layer[] {
  const at = placed(rest);
  return [
    tone({ ...at, frequency, attack: 0.001, decay, peak }),
    tone({ ...at, frequency: frequency * 2.64, attack: 0.001, decay: decay * 0.3, peak: peak * 0.22 }),
    noise({ ...at, type: "bandpass", frequency: frequency * 1.9, q: 1.6, attack: 0.0005, decay: 0.008, peak: peak * 2.4 * touch }),
  ];
}

export const acrylic = defineTheme({
  name: "acrylic",
  extends: glass,
  space: reverb({ decay: 0.22, predelay: 0.004, damping: 0.7, tone: 3600, mix: 0.05 }),
  cues: {
    tap: {
      gain: 0.9,
      room: 0,
      vary: { pitch: 0.035, level: 0.14 },
      layers: [
        snap(1900),
        knock(140, { decay: 0.022, peak: 0.05, from: "normal" }),
        tone({ frequency: 760, attack: 0.0005, decay: 0.026, peak: 0.05, from: "strong" }),
        thud(170, { decay: 0.05, peak: 0.3, from: "strong" }),
      ],
    },
    type: {
      gain: 0.72,
      room: 0,
      minInterval: 0.035,
      vary: { pitch: 0.07, level: 0.2 },
      layers: [
        snap(2450, { decay: 0.008, peak: 0.12, edge: 0.7 }),
        knock(180, { decay: 0.018, peak: 0.03, from: "normal" }),
        knock(120, { decay: 0.03, peak: 0.08, from: "strong" }),
      ],
    },
    select: {
      gain: 0.78,
      room: 0,
      vary: { pitch: 0.03, level: 0.1 },
      layers: [
        snap(3100, { decay: 0.009, peak: 0.15, edge: 1.3 }),
        tone({ frequency: 1240, attack: 0.0005, decay: 0.014, peak: 0.05, from: "normal" }),
        knock(200, { decay: 0.02, peak: 0.08, from: "strong" }),
      ],
    },
    toggle: {
      gain: 0.77,
      room: 0,
      vary: { pitch: 0.025, level: 0.1 },
      layers: [
        snap(1500, { decay: 0.01, peak: 0.09, edge: 0.6 }),
        snap(2700, { decay: 0.012, peak: 0.16, edge: 1.2, offset: 0.026 }),
        knock(170, { decay: 0.022, peak: 0.05, offset: 0.026, from: "normal" }),
        thud(160, { decay: 0.05, peak: 0.3, offset: 0.026, from: "strong" }),
      ],
    },
    open: {
      gain: 0.85,
      room: 0.6,
      vary: { pitch: 0.02, level: 0.08 },
      layers: [
        snap(1250, { decay: 0.014, peak: 0.1, edge: 0.6 }),
        snap(2350, { decay: 0.024, peak: 0.15, edge: 0.9, offset: 0.055 }),
        noise({ color: "pink", type: "bandpass", frequency: 1700, q: 1.2, attack: 0.004, decay: 0.05, peak: 0.06, offset: 0.055, from: "normal" }),
        knock(220, { decay: 0.024, peak: 0.06, from: "strong" }),
      ],
    },
    close: {
      gain: 1.26,
      room: 0.4,
      vary: { pitch: 0.02, level: 0.08 },
      layers: [
        snap(2350, { decay: 0.01, peak: 0.1, edge: 0.8 }),
        snap(1100, { decay: 0.02, peak: 0.16, edge: 0.6, offset: 0.045 }),
        knock(140, { decay: 0.028, peak: 0.07, offset: 0.045, from: "normal" }),
        thud(150, { decay: 0.06, peak: 0.34, offset: 0.045, from: "strong" }),
      ],
    },
    success: {
      gain: 1.43,
      room: 1,
      retrigger: "stack",
      layers: [
        tok(783.99, { decay: 0.09 }),
        tok(1174.66, { decay: 0.14, peak: 0.11, offset: 0.085 }),
        tok(1567.98, { decay: 0.16, peak: 0.07, touch: 0.6, offset: 0.17, from: "strong" }),
        knock(196, { decay: 0.03, peak: 0.1, from: "strong" }),
      ],
    },
    warning: {
      gain: 1.38,
      room: 0.6,
      layers: [
        tok(587.33, { decay: 0.1, peak: 0.13 }),
        tok(587.33, { decay: 0.12, peak: 0.11, offset: 0.14, from: "normal" }),
        knock(146.83, { decay: 0.04, peak: 0.12, from: "strong" }),
      ],
    },
    error: {
      gain: 0.91,
      room: 0.3,
      layers: [
        tok(293.66, { decay: 0.1, peak: 0.18, touch: 0.5 }),
        tok(233.08, { decay: 0.15, peak: 0.18, touch: 0.5, offset: 0.1 }),
        thud(300, { decay: 0.04, peak: 0.3, from: "normal" }),
        thud(160, { decay: 0.08, peak: 0.4, offset: 0.1, from: "strong" }),
      ],
    },
    notify: {
      gain: 1.55,
      room: 1.6,
      retrigger: "stack",
      layers: [
        tok(1174.66, { decay: 0.16, peak: 0.1 }),
        tok(1567.98, { decay: 0.24, peak: 0.08, touch: 0.7, offset: 0.1, from: "normal" }),
        tone({ frequency: 587.33, attack: 0.002, decay: 0.2, peak: 0.05, from: "strong" }),
      ],
    },
    loading: {
      gain: 1.25,
      room: 0.5,
      minInterval: 0,
      layers: [
        noise({ color: "pink", type: "bandpass", frequency: 520, q: 1, attack: 0.3, decay: 0.4, sustain: 0.75, release: 0.4, hold: 1.2, peak: 0.5, tremolo: { rate: 6.5, depth: 0.45 } }),
        tone({ frequency: 220, waveform: "triangle", attack: 0.4, decay: 0.4, sustain: 0.7, release: 0.5, hold: 1.2, peak: 0.02, filter: { frequency: 700, q: 0.5 } }),
        noise({ color: "pink", type: "bandpass", frequency: 1500, q: 1.6, attack: 0.5, decay: 0.3, sustain: 0.7, release: 0.4, hold: 1.2, peak: 0.12, tremolo: { rate: 3.25, depth: 0.5 }, from: "normal" }),
        tone({ frequency: 110, attack: 0.5, decay: 0.5, sustain: 0.7, release: 0.6, hold: 1.2, peak: 0.035, from: "strong" }),
      ],
    },
  },
});
