const header = `import { defineCue, play } from "@anaarsonist/ruido";
import { tone, fm, noise, struck, knock, tick, click, air, thud } from "@anaarsonist/ruido/layers";
import { reverb, room, hall, echo, saturate } from "@anaarsonist/ruido/effects";
`;

export const PRESETS: Record<string, string> = {
  bell: `${header}
const bell = defineCue({
  effects: [hall({ mix: 0.3 })],
  layers: [
    fm({ frequency: 660, ratio: 3.5, index: 3.5, indexTo: 0.2,
         decay: 1.6, peak: 0.06, vibrato: { rate: 5, depth: 6, delay: 0.3 } }),
    struck({ frequency: 1320, material: "bell", decay: 1.4, peak: 0.04 }),
    noise({ type: "highpass", frequency: 6000, decay: 0.01, peak: 0.08 }),
  ],
});

play(bell);
`,
  pluck: `${header}
const pluck = defineCue({
  gain: 1.6,
  effects: [room({ mix: 0.15 })],
  layers: [
    fm({ frequency: 392, ratio: 1, index: 3, indexTo: 0, indexTime: 0.08,
         attack: 0.001, decay: 0.45, peak: 0.08 }),
    tone({ frequency: 784, waveform: "triangle", decay: 0.2, peak: 0.03 }),
    tick(3000, { decay: 0.003, peak: 0.1 }),
  ],
});

play(pluck);
`,
  zap: `${header}
const zap = defineCue({
  effects: [echo({ time: 0.11, feedback: 0.45, mix: 0.25 })],
  layers: [
    tone({ frequency: 2400, glideTo: 90, glideTime: 0.25, waveform: "sawtooth",
           decay: 0.3, peak: 0.04,
           filter: { frequency: 6000, glideTo: 300, glideTime: 0.25, q: 6 } }),
    noise({ type: "bandpass", frequency: 5000, glideTo: 400, decay: 0.15, peak: 0.08 }),
  ],
});

play(zap);
`,
  drip: `${header}
const drip = defineCue({
  gain: 1.4,
  room: 2,
  layers: [
    tone({ frequency: 500, glideTo: 1500, glideTime: 0.05, attack: 0.002, decay: 0.12, peak: 0.09 }),
    struck({ frequency: 1900, material: "glass", decay: 0.25, peak: 0.025, offset: 0.04, hardness: 0 }),
    knock(220, { decay: 0.02, peak: 0.08 }),
  ],
});

play(drip);
`,
  thump: `${header}
const thump = defineCue({
  gain: 1.5,
  effects: [saturate({ drive: 4, tone: 2500 })],
  layers: [
    tone({ frequency: 150, glideTo: 45, glideTime: 0.12, decay: 0.35, peak: 0.25 }),
    thud(400, { decay: 0.06, peak: 0.35 }),
    click(2200, { peak: 0.15 }),
  ],
});

play(thump);
`,
};
