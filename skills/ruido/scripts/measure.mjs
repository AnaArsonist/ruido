#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const USAGE = `Usage: measure.mjs [module] [options]

Renders ruido cues offline and prints how long, how loud and how bright each
one is next to the built-in cue that does the same job.

  module               A JS or TS file that exports themes (defineTheme) or
                       cues (defineCue). Leave it out to print the built-ins.

  --emphasis <level>   subtle, normal, strong or all. Default: normal.
  --cue <a,b>          Only these cue names.
  --like <map>         The built-in a custom cue should sit next to:
                       --like coin=success,whoosh=open, or --like success for all.
  --ref <theme>        Built-in theme to compare with: glass, wood, synth. Default: glass.
  --all                Include cues a theme inherits unchanged from a built-in.
  --wav <dir>          Write each rendered cue as a WAV file for listening.
  --json               Print JSON instead of a table.
`;

const EMPHASES = ["subtle", "normal", "strong"];
const WINDOW_SECONDS = 0.05;
const HEARD_DROP_DB = 30;
const SILENCE = 0.001;
const LOW_HZ = 200;

function fail(message, code = 1) {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseArgs(argv) {
  const options = { emphasis: "normal", ref: "glass", all: false, json: false, cue: null, like: {}, likeAll: null, wav: null, module: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined) fail(`${arg} needs a value\n\n${USAGE}`);
      return next;
    };
    if (arg === "--help" || arg === "-h") {
      process.stdout.write(USAGE);
      process.exit(0);
    } else if (arg === "--emphasis") options.emphasis = value();
    else if (arg === "--cue") options.cue = value().split(",").map((name) => name.trim()).filter(Boolean);
    else if (arg === "--ref") options.ref = value();
    else if (arg === "--wav") options.wav = value();
    else if (arg === "--all") options.all = true;
    else if (arg === "--json") options.json = true;
    else if (arg === "--like") {
      for (const pair of value().split(",")) {
        const [name, target] = pair.split("=").map((part) => part.trim());
        if (target) options.like[name] = target;
        else options.likeAll = name;
      }
    } else if (arg.startsWith("--")) fail(`Unknown option ${arg}\n\n${USAGE}`);
    else if (options.module) fail(`Only one module at a time (got ${options.module} and ${arg})`);
    else options.module = arg;
  }
  if (options.emphasis !== "all" && !EMPHASES.includes(options.emphasis)) fail(`--emphasis must be subtle, normal, strong or all`);
  return options;
}

function resolveFrom(directories, request) {
  for (const directory of directories) {
    try {
      return createRequire(join(directory, "noop.js")).resolve(request);
    } catch {}
  }
  return null;
}

async function loadAudio(directories) {
  const entry = resolveFrom(directories, "node-web-audio-api");
  if (!entry) {
    fail(
      [
        "measure needs an offline Web Audio implementation, and node-web-audio-api is not installed.",
        "Add it to the project as a dev dependency, then run this again:",
        "",
        "  npm install --save-dev node-web-audio-api",
        "  (or: bun add -d node-web-audio-api · pnpm add -D node-web-audio-api · yarn add -D node-web-audio-api)",
      ].join("\n"),
      2,
    );
  }
  const audio = await import(pathToFileURL(entry).href);
  const Offline = audio.OfflineAudioContext ?? audio.default?.OfflineAudioContext;
  if (!Offline) fail("node-web-audio-api did not export OfflineAudioContext", 2);
  globalThis.OfflineAudioContext = Offline;
}

async function loadRuido(directories) {
  const manifestPath = resolveFrom(directories, "@anaarsonist/ruido/package.json");
  if (!manifestPath) fail("Could not find @anaarsonist/ruido in node_modules. Install it in the project first.", 2);
  const root = dirname(manifestPath);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const entry = (subpath) => pathToFileURL(join(root, manifest.exports[subpath].import)).href;
  const core = await import(entry("."));
  const themes = await import(entry("./themes"));
  return { core, builtins: { glass: themes.glass, wood: themes.wood, synth: themes.synth }, version: manifest.version };
}

async function loadModule(path) {
  try {
    return await import(pathToFileURL(path).href);
  } catch (error) {
    const code = error && error.code;
    const typescript = /\.(ts|tsx|mts|cts)$/.test(path);
    const hint =
      typescript && (code === "ERR_UNKNOWN_FILE_EXTENSION" || code === "ERR_MODULE_NOT_FOUND" || code === "ERR_UNSUPPORTED_DIR_IMPORT" || error instanceof SyntaxError)
        ? "\n\nThis runtime could not load the TypeScript file as it is. Run the script with the project's TypeScript runner instead, for example:\n  npx tsx measure.mjs <module>\n  bun measure.mjs <module>"
        : "\n\nKeep cues and themes in a module that imports only from @anaarsonist/ruido, so it loads outside the app.";
    fail(`Could not import ${path}:\n${error && error.message ? error.message : error}${hint}`);
  }
}

function fft(real, imaginary) {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
    }
  }
  for (let length = 2; length <= size; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const stepReal = Math.cos(angle);
    const stepImaginary = Math.sin(angle);
    for (let start = 0; start < size; start += length) {
      let currentReal = 1;
      let currentImaginary = 0;
      for (let k = 0; k < length / 2; k++) {
        const a = start + k;
        const b = a + length / 2;
        const tr = real[b] * currentReal - imaginary[b] * currentImaginary;
        const ti = real[b] * currentImaginary + imaginary[b] * currentReal;
        real[b] = real[a] - tr;
        imaginary[b] = imaginary[a] - ti;
        real[a] += tr;
        imaginary[a] += ti;
        const nextReal = currentReal * stepReal - currentImaginary * stepImaginary;
        currentImaginary = currentReal * stepImaginary + currentImaginary * stepReal;
        currentReal = nextReal;
      }
    }
  }
}

function spectrum(mono, sampleRate) {
  let size = 1;
  while (size < mono.length && size < 2 ** 18) size <<= 1;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  const count = Math.min(mono.length, size);
  for (let i = 0; i < count; i++) real[i] = mono[i];
  fft(real, imaginary);
  let total = 0;
  let weighted = 0;
  let low = 0;
  for (let bin = 1; bin < size / 2; bin++) {
    const frequency = (bin * sampleRate) / size;
    if (frequency < 20 || frequency > 20000) continue;
    const power = real[bin] ** 2 + imaginary[bin] ** 2;
    total += power;
    weighted += power * frequency;
    if (frequency < LOW_HZ) low += power;
  }
  return total > 0 ? { centroid: weighted / total, low: low / total } : { centroid: 0, low: 0 };
}

const toDb = (power) => (power > 0 ? 10 * Math.log10(power) : -Infinity);

function analyse(buffer) {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const length = left.length;
  const sampleRate = buffer.sampleRate;
  const mono = new Float32Array(length);
  let peak = 0;
  let lastAudible = -1;
  for (let i = 0; i < length; i++) {
    const magnitude = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (magnitude > peak) peak = magnitude;
    if (magnitude > SILENCE) lastAudible = i;
    mono[i] = (left[i] + right[i]) / 2;
  }
  if (peak === 0) return { silent: true };

  const size = Math.max(1, Math.min(length, Math.round(WINDOW_SECONDS * sampleRate)));
  const levels = new Float64Array(length);
  let sum = 0;
  let loudest = 0;
  for (let i = 0; i < length; i++) {
    sum += (left[i] ** 2 + right[i] ** 2) / 2;
    if (i >= size) sum -= (left[i - size] ** 2 + right[i - size] ** 2) / 2;
    const level = Math.max(0, sum) / size;
    levels[i] = level;
    if (level > loudest) loudest = level;
  }
  const floor = loudest / 10 ** (HEARD_DROP_DB / 10);
  let heardUntil = 0;
  for (let i = length - 1; i >= 0; i--) {
    if (levels[i] > floor) {
      heardUntil = Math.max(0, i - size);
      break;
    }
  }
  const { centroid, low } = spectrum(mono, sampleRate);
  return {
    silent: false,
    heard: heardUntil / sampleRate,
    tail: (lastAudible + 1) / sampleRate,
    peak: 20 * Math.log10(peak),
    loud: toDb(loudest),
    bright: centroid,
    low,
  };
}

function encodeWav(buffer) {
  const channels = Math.min(2, buffer.numberOfChannels);
  const frames = buffer.length;
  const bytes = Buffer.alloc(44 + frames * channels * 2);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(36 + frames * channels * 2, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(buffer.sampleRate, 24);
  bytes.writeUInt32LE(buffer.sampleRate * channels * 2, 28);
  bytes.writeUInt16LE(channels * 2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(frames * channels * 2, 40);
  const data = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (let channel = 0; channel < channels; channel++) {
      const sample = Math.max(-1, Math.min(1, data[channel][i]));
      bytes.writeInt16LE(Math.round(sample * 32767), at);
      at += 2;
    }
  }
  return bytes;
}

async function renderSteady(core, cue, theme, emphasis) {
  const random = Math.random;
  Math.random = () => 0.5;
  try {
    return await core.renderToBuffer(cue, { theme, emphasis });
  } finally {
    Math.random = random;
  }
}

const signed = (value, digits = 1) => `${value >= 0 ? "+" : ""}${value.toFixed(digits)}`;
const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function table(rows) {
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => String(row[column]).length)));
  return rows.map((row) => row.map((cell, column) => String(cell).padEnd(widths[column])).join("  ").trimEnd()).join("\n");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const modulePath = options.module ? resolve(options.module) : null;
  if (modulePath && !existsSync(modulePath)) fail(`No such file: ${modulePath}`);

  const scriptDirectory = dirname(fileURLToPath(import.meta.url));
  const directories = [...(modulePath ? [dirname(modulePath)] : []), process.cwd(), scriptDirectory];
  await loadAudio(directories);
  const { core, builtins, version } = await loadRuido(directories);

  const reference = builtins[options.ref];
  if (!reference) fail(`--ref must be glass, wood or synth`);
  const builtinCues = new Set(Object.values(builtins).flatMap((theme) => Object.values(theme.cues)));

  const groups = [];
  if (modulePath) {
    const exported = await loadModule(modulePath);
    const loose = [];
    for (const [name, value] of Object.entries(exported)) {
      if (core.isTheme(value)) {
        const cues = Object.entries(value.cues).filter(([, cue]) => options.all || !builtinCues.has(cue));
        groups.push({ label: `theme "${value.name}"`, slug: value.name, theme: value, cues });
      } else if (core.isCue(value)) loose.push([name, value]);
    }
    if (loose.length) groups.push({ label: "cues", slug: "cue", theme: core.getTheme(), cues: loose });
    if (groups.length === 0) {
      fail(`${options.module} exports no ruido themes or cues (found: ${Object.keys(exported).join(", ") || "nothing"}).\nExport the result of defineTheme() or defineCue().`);
    }
  } else {
    for (const theme of Object.values(builtins)) groups.push({ label: `theme "${theme.name}"`, slug: theme.name, theme, cues: Object.entries(theme.cues) });
  }

  const emphases = options.emphasis === "all" ? EMPHASES : [options.emphasis];
  const referenceCache = new Map();
  const referenceFor = async (name, emphasis) => {
    const target = options.like[name] ?? (Object.hasOwn(reference.cues, name) ? name : options.likeAll);
    if (!target || !Object.hasOwn(reference.cues, target)) return null;
    const key = `${target}:${emphasis}`;
    if (!referenceCache.has(key)) referenceCache.set(key, analyse(await renderSteady(core, reference.cues[target], reference, emphasis)));
    return { name: target, ...referenceCache.get(key) };
  };

  if (options.wav) mkdirSync(resolve(options.wav), { recursive: true });

  const results = [];
  for (const group of groups) {
    for (const [name, cue] of group.cues) {
      if (options.cue && !options.cue.includes(name)) continue;
      const notes = [];
      if (cue.layers.length > 0 && cue.layers.every((layer) => layer.from)) notes.push("every layer has `from`, so it is silent at subtle emphasis");
      for (const emphasis of emphases) {
        const buffer = await renderSteady(core, cue, group.theme, emphasis);
        const stats = analyse(buffer);
        const row = { group: group.label, cue: name, emphasis, gain: cue.gain, notes: [...notes], ...stats };
        if (stats.silent) {
          if (notes.length === 0) row.notes.push(`silent at ${emphasis}`);
        } else {
          const ref = await referenceFor(name, emphasis);
          if (ref && !ref.silent) {
            row.reference = ref.name;
            row.difference = stats.loud - ref.loud;
            row.brightReference = ref.bright;
            if (modulePath && Math.abs(row.difference) > 1 && emphasis === "normal") row.suggestedGain = round(cue.gain * 10 ** (-row.difference / 20));
          }
          if (modulePath && stats.peak > -3) row.notes.push("peak is into the output's soft clipper: lower gain or layer peaks");
          if (modulePath && stats.low > 0.8) row.notes.push(`${Math.round(stats.low * 100)}% of the energy is under ${LOW_HZ} Hz: phone and laptop speakers will barely play it`);
        }
        if (options.wav) {
          const file = join(resolve(options.wav), `${group.slug}-${name}${emphases.length > 1 ? `-${emphasis}` : ""}.wav`.replace(/[^\w.-]+/g, "-"));
          writeFileSync(file, encodeWav(buffer));
          row.wav = file;
        }
        results.push(row);
      }
    }
  }

  if (results.length === 0) {
    fail(options.cue ? `No cue named ${options.cue.join(", ")} here.` : "Nothing to measure: every cue is inherited unchanged from a built-in theme. Pass --all to include them.");
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ ruido: version, reference: reference.name, results }, null, 2)}\n`);
    return;
  }

  const lines = [`ruido ${version} · compared with ${reference.name} · loud = loudest ${WINDOW_SECONDS * 1000} ms, dB RMS`, ""];
  for (const group of groups) {
    const rows = results.filter((row) => row.group === group.label);
    if (rows.length === 0) continue;
    lines.push(group.label);
    const cells = [["cue", "emphasis", "heard", "tail", "peak", "loud", "vs built-in", "bright", `<${LOW_HZ}Hz`, "gain"]];
    for (const row of rows) {
      if (row.silent) {
        cells.push([row.cue, row.emphasis, "silent", "", "", "", "", "", "", String(row.gain)]);
        continue;
      }
      const versus = row.reference ? `${signed(row.difference)} dB (${row.reference})` : "no match: --like";
      const gain = row.suggestedGain !== undefined ? `${row.gain} → try ${row.suggestedGain}` : String(row.gain);
      cells.push([
        row.cue,
        row.emphasis,
        `${row.heard.toFixed(2)}s`,
        `${row.tail.toFixed(2)}s`,
        row.peak.toFixed(1),
        row.loud.toFixed(1),
        versus,
        `${Math.round(row.bright)}Hz`,
        `${Math.round(row.low * 100)}%`,
        gain,
      ]);
    }
    lines.push(table(cells));
    const seen = new Set();
    for (const row of rows) {
      for (const note of row.notes) {
        const text = `! ${row.cue}: ${note}`;
        if (!seen.has(text)) lines.push(text);
        seen.add(text);
      }
    }
    lines.push("");
  }
  if (options.wav) lines.push(`WAV files written to ${resolve(options.wav)}`);
  process.stdout.write(`${lines.join("\n")}\n`);
}

await main();
