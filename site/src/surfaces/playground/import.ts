import { materials } from "@anaarsonist/ruido/layers";
import { EFFECT_KINDS, EFFECT_PARAMS, HELPER_DEFAULTS, LIBRARY_DEFAULTS, PART_SPECS, sanitize, SPACE_KINDS, type EffectKind, type Pack, type PartKind } from "./model";

type Token = { type: "name" | "number" | "string" | "mark"; text: string; value?: string | number };
type Fields = Record<string, unknown>;

class Invocation {
  constructor(
    readonly name: string,
    readonly args: unknown[],
  ) {}
}

class Unknown {
  constructor(readonly name: string) {}
}

export interface Imported {
  pack: Pack;
  omitted: string[];
}

export class ImportError extends Error {}

const TOKEN = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|([A-Za-z_$][\w$]*)|((?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)|("(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|`(?:[^`\\]|\\[\s\S])*`)|([\s\S])/gu;
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", "\n": "" };

function unquote(text: string): string {
  return text.slice(1, -1).replace(/\\(?:u([\da-fA-F]{4})|x([\da-fA-F]{2})|([\s\S]))/g, (_, unicode: string, hex: string, plain: string) =>
    plain === undefined ? String.fromCharCode(parseInt(unicode ?? hex, 16)) : (ESCAPES[plain] ?? plain),
  );
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  for (const [, name, number, string, mark] of source.matchAll(TOKEN)) {
    if (name) tokens.push({ type: "name", text: name });
    else if (number) tokens.push({ type: "number", text: number, value: Number(number.replaceAll("_", "")) });
    else if (string) tokens.push({ type: "string", text: string, value: unquote(string) });
    else if (mark) tokens.push({ type: "mark", text: mark });
  }
  return tokens;
}

const isFields = (value: unknown): value is Fields => typeof value === "object" && value !== null && Object.getPrototypeOf(value) === null;
const emptyFields = (): Fields => Object.create(null) as Fields;

class Parser {
  at = 0;

  constructor(
    readonly tokens: Token[],
    readonly scope: Map<string, unknown>,
  ) {}

  is(text: string): boolean {
    const token = this.tokens[this.at];
    return token !== undefined && token.type !== "string" && token.text === text;
  }

  take(text: string): boolean {
    if (!this.is(text)) return false;
    this.at++;
    return true;
  }

  expect(text: string): void {
    if (!this.take(text)) throw new ImportError(`expected ${text}`);
  }

  expression(): unknown {
    let left = this.term();
    while (this.is("+") || this.is("-")) {
      const sign = this.tokens[this.at++]!.text;
      const right = this.term();
      left = typeof left === "number" && typeof right === "number" ? (sign === "+" ? left + right : left - right) : new Unknown("expression");
    }
    while (this.take("as") || this.take("satisfies")) this.at++;
    return left;
  }

  term(): unknown {
    let left = this.unary();
    while (this.is("*") || this.is("/")) {
      const sign = this.tokens[this.at++]!.text;
      const right = this.unary();
      left = typeof left === "number" && typeof right === "number" ? (sign === "*" ? left * right : left / right) : new Unknown("expression");
    }
    return left;
  }

  unary(): unknown {
    if (this.take("-")) {
      const value = this.unary();
      return typeof value === "number" ? -value : new Unknown("expression");
    }
    return this.primary();
  }

  primary(): unknown {
    const token = this.tokens[this.at++];
    if (!token) throw new ImportError("unexpected end");
    if (token.type === "number" || token.type === "string") return token.value;
    if (token.type === "name") return this.named(token.text);
    if (token.text === "[") return this.list("]");
    if (token.text === "{") return this.object();
    if (token.text === "(") {
      const value = this.expression();
      this.expect(")");
      return value;
    }
    throw new ImportError(`unexpected ${token.text}`);
  }

  named(name: string): unknown {
    if (name === "true") return true;
    if (name === "false") return false;
    if (name === "null") return null;
    if (name === "undefined") return undefined;
    let value: unknown = this.scope.has(name) ? this.scope.get(name) : new Unknown(name);
    let path = name;
    while (this.is(".") || this.is("(")) {
      if (this.take("(")) {
        value = new Invocation(path, this.list(")"));
        continue;
      }
      this.at++;
      const key = this.tokens[this.at++]?.text ?? "";
      path = `${path}.${key}`;
      value = isFields(value) && key in value ? value[key] : new Unknown(path);
    }
    return value;
  }

  spread(): boolean {
    if (!this.is(".")) return false;
    this.at++;
    this.expect(".");
    this.expect(".");
    return true;
  }

  list(end: string): unknown[] {
    const items: unknown[] = [];
    while (!this.take(end)) {
      if (this.spread()) {
        const value = this.expression();
        if (Array.isArray(value)) items.push(...(value as unknown[]));
        else items.push(value);
      } else items.push(this.expression());
      if (!this.is(end)) this.expect(",");
    }
    return items;
  }

  object(): Fields {
    const fields = emptyFields();
    while (!this.take("}")) {
      if (this.spread()) {
        const value = this.expression();
        if (isFields(value)) Object.assign(fields, value);
        else if (value instanceof Unknown) fields[`...${value.name}`] = value;
      } else {
        const token = this.tokens[this.at++];
        if (!token || token.type === "mark") throw new ImportError("expected a key");
        const key = String(token.value ?? token.text);
        fields[key] = this.take(":") ? this.expression() : this.named(token.text);
      }
      if (!this.is("}")) this.expect(",");
    }
    return fields;
  }
}

function findThemes(source: string): Fields[] {
  const tokens = tokenize(source);
  const scope = new Map<string, unknown>();
  const themes: Fields[] = [];
  const parser = new Parser(tokens, scope);
  let depth = 0;
  let failed = false;

  const read = (start: number): unknown => {
    parser.at = start;
    try {
      return parser.expression();
    } catch (problem) {
      if (!(problem instanceof ImportError)) throw problem;
      if (tokens[start]?.text === "defineTheme") failed = true;
      parser.at = start;
      return undefined;
    }
  };

  while (parser.at < tokens.length) {
    const token = tokens[parser.at]!;
    if (token.type === "mark") {
      if ("([{".includes(token.text)) depth++;
      else if (")]}".includes(token.text)) depth = Math.max(0, depth - 1);
    }
    const declares = depth === 0 && token.type === "name" && ["const", "let", "var"].includes(token.text);
    const exportsDefault = depth === 0 && token.text === "default" && token.type === "name";
    if (!declares && !exportsDefault) {
      parser.at++;
      continue;
    }
    let start = parser.at + 1;
    const name = tokens[start]?.text ?? "";
    if (declares) {
      while (start < tokens.length && !["=", ";"].includes(tokens[start]!.text)) start++;
      if (tokens[start]?.text !== "=") {
        parser.at = start;
        continue;
      }
      start++;
    }
    const value = read(start);
    if (value === undefined) continue;
    if (declares) scope.set(name, value);
    if (value instanceof Invocation && value.name === "defineTheme" && isFields(value.args[0])) themes.push(value.args[0]);
  }
  if (!themes.length && failed) throw new ImportError("Can't read this pack");
  return themes;
}

const KINDS = new Set<string>(PART_SPECS.map((spec) => spec.kind));
const KIT = new Set<PartKind>(["knock", "tick", "click", "thud", "air"]);
const WAVEFORMS = ["sine", "triangle", "square", "sawtooth"];
const FILTERS = ["lowpass", "bandpass", "highpass"];
const COLORS = ["white", "pink", "brown"];
const FROM = ["normal", "strong"];
const MATERIALS = Object.keys(materials);

const LAYER_DEFAULTS: Record<PartKind, Fields> = {
  tone: { attack: 0.002, decay: 0.2, peak: 0.2, waveform: "sine" },
  fm: { attack: 0.002, decay: 0.2, peak: 0.2, waveform: "sine", ratio: 2, index: 2 },
  noise: { attack: 0.002, decay: 0.02, peak: 0.2, type: "bandpass", color: "white" },
  struck: { attack: 0.0025, decay: 0.4, peak: 0.1, material: "glass" },
  knock: { ...HELPER_DEFAULTS.knock, peak: 0.2 },
  tick: { ...HELPER_DEFAULTS.tick, peak: 0.25 },
  click: { ...HELPER_DEFAULTS.click, peak: 0.3 },
  thud: { ...HELPER_DEFAULTS.thud, peak: 0.3 },
  air: { ...HELPER_DEFAULTS.air, peak: 0.2 },
};

const NUMBERS = ["offset", "attack", "decay", "peak", "pan"];
const LAYER_NUMBERS: Record<PartKind, string[]> = {
  tone: ["frequency", "glideTo"],
  fm: ["frequency", "glideTo", "ratio", "index"],
  noise: ["frequency", "glideTo", "q"],
  struck: ["frequency"],
  knock: [],
  tick: ["q"],
  click: ["q"],
  thud: ["q"],
  air: [],
};
const LAYER_CHOICES: Record<PartKind, Record<string, string[]>> = {
  tone: { waveform: WAVEFORMS },
  fm: { waveform: WAVEFORMS },
  noise: { type: FILTERS, color: COLORS },
  struck: { material: MATERIALS },
  knock: {},
  tick: {},
  click: {},
  thud: {},
  air: {},
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function nameOf(value: unknown): string {
  if (value instanceof Invocation) return `${value.name}()`;
  if (value instanceof Unknown) return value.name;
  return "unknown value";
}

function readEffects(input: unknown, omit: (what: string) => void): Fields[] {
  if (input === undefined) return [];
  if (!Array.isArray(input)) {
    omit(`effects ${nameOf(input)}`);
    return [];
  }
  return input.flatMap((item): Fields[] => {
    const effect = readEffect(item, EFFECT_KINDS, omit);
    return effect ? [effect] : [];
  });
}

function readEffect(input: unknown, kinds: readonly EffectKind[], omit: (what: string) => void): Fields | null {
  if (!(input instanceof Invocation) || !kinds.includes(input.name as EffectKind)) {
    omit(nameOf(input));
    return null;
  }
  const kind = input.name as EffectKind;
  const result: Fields = { ...LIBRARY_DEFAULTS[kind] };
  const options = input.args[0];
  if (options === undefined) return result;
  if (!isFields(options)) {
    omit(`${kind} options`);
    return result;
  }
  for (const [key, value] of Object.entries(options)) {
    const spec = EFFECT_PARAMS[kind].find((item) => item.key === key);
    if (spec && (spec.type === "toggle" ? typeof value === "boolean" : isNumber(value))) result[key] = value;
    else if (value !== undefined) omit(`${kind} ${key}`);
  }
  return result;
}

function readLayer(input: unknown, omit: (what: string) => void): Fields | null {
  if (!(input instanceof Invocation) || !KINDS.has(input.name)) {
    omit(nameOf(input));
    return null;
  }
  const kind = input.name as PartKind;
  const clip: Fields = { kind, offset: 0, ...LAYER_DEFAULTS[kind] };
  const args = [...input.args];
  if (KIT.has(kind)) {
    clip.frequency = args.shift();
    if (kind === "air") clip.to = args.shift();
  }
  const options = args[0] === undefined ? emptyFields() : args[0];
  if (!isFields(options)) {
    omit(`${kind} with unreadable options`);
    return null;
  }
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue;
    const choices = LAYER_CHOICES[kind][key] ?? (key === "from" ? FROM : undefined);
    if (key === "effects") clip.effects = readEffects(value, omit);
    else if (choices ? choices.includes(value as string) : isNumber(value) && (NUMBERS.includes(key) || LAYER_NUMBERS[kind].includes(key))) clip[key === "glideTo" ? "to" : key] = value;
    else omit(`${kind} ${key}`);
  }
  if (!isNumber(clip.frequency) || (kind === "air" && !isNumber(clip.to))) {
    omit(`${kind} without a fixed frequency`);
    return null;
  }
  return clip;
}

const CUE_FIELDS = new Set(["layers", "gain", "room", "effects"]);
const THEME_FIELDS = new Set(["name", "cues", "extends", "space"]);

function readCue(name: string, input: unknown, omit: (what: string) => void): Fields[] {
  const definition = input instanceof Invocation && input.name === "defineCue" ? input.args[0] : input;
  if (!isFields(definition) || !Array.isArray(definition.layers)) {
    omit(name.startsWith("...") ? `cues from ${name.slice(3)}` : `cue "${name}"`);
    return [];
  }
  for (const [key, value] of Object.entries(definition)) if (!CUE_FIELDS.has(key) && value !== undefined) omit(key);
  const scalar = (key: "gain" | "room") => {
    const value = definition[key];
    if (value !== undefined && !isNumber(value)) omit(key);
    return isNumber(value) ? value : 1;
  };
  const clips = (definition.layers.flat(Infinity) as unknown[]).flatMap((item): Fields[] => {
    const clip = readLayer(item, omit);
    return clip ? [clip] : [];
  });
  return [{ name, gain: scalar("gain"), room: scalar("room"), clips, effects: readEffects(definition.effects, omit) }];
}

export function readPack(source: string): Imported {
  const themes = findThemes(source);
  const theme = themes.at(-1);
  if (!theme) throw new ImportError("No pack found");
  const omitted = new Set<string>();
  const omit = (what: string) => void omitted.add(what);

  if (themes.length > 1) omit(`${themes.length - 1} other ${themes.length === 2 ? "theme" : "themes"}`);
  for (const [key, value] of Object.entries(theme)) if (!THEME_FIELDS.has(key) && value !== undefined) omit(`theme ${key}`);
  const base = theme.extends;
  if (base !== undefined && !(base instanceof Unknown && base.name === "glass")) omit(base instanceof Unknown ? `extends ${base.name}` : "extends");
  if (!isFields(theme.cues)) throw new ImportError("No cues found");

  const raw: Fields = {
    name: typeof theme.name === "string" ? theme.name.replace(/-+/g, " ").trim().slice(0, 40) || "my pack" : "my pack",
    cues: Object.entries(theme.cues).flatMap(([name, value]) => readCue(name, value, omit)),
  };
  if (theme.space === null) raw.space = null;
  else if (theme.space !== undefined) {
    const space = readEffect(theme.space, SPACE_KINDS, (what) => omit(`space ${what}`));
    if (space) raw.space = space;
  }
  const pack = sanitize(raw);
  if (!pack) throw new ImportError("No cues found");
  return { pack, omitted: [...omitted] };
}
