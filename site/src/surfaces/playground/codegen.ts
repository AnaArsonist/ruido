import { callFor, callText, cueRoom, effectCall, isCall, spaceCall, valueText, type Call, type Pack, type PackCue, type PartKind } from "./model";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const RESERVED = new Set(["break", "case", "catch", "class", "const", "continue", "debugger", "default", "delete", "do", "else", "export", "extends", "finally", "for", "function", "if", "import", "in", "instanceof", "new", "return", "super", "switch", "this", "throw", "try", "typeof", "var", "void", "while", "with", "yield", "let", "static", "enum", "await", "implements", "package", "protected", "interface", "private", "public", "null", "true", "false"]);
const TAKEN = new Set(["defineTheme", "setTheme", "play", "glass", "wood", "synth", "plastic", "tone", "fm", "noise", "struck", "knock", "tick", "click", "air", "thud", "room", "hall", "reverb", "echo", "saturate", "eval", "arguments"]);
const BUILTIN_THEMES = new Set(["glass", "wood", "synth", "plastic"]);
const LAYER_ORDER: PartKind[] = ["tone", "fm", "noise", "struck", "knock", "tick", "click", "air", "thud"];
const WIDTH = 74;

export function packIdentifier(name: string): string {
  const words = name.match(/[A-Za-z0-9]+/g) ?? [];
  const joined = words.map((word, i) => (i === 0 ? word.toLowerCase() : word[0]!.toUpperCase() + word.slice(1).toLowerCase())).join("");
  const safe = /^[0-9]/.test(joined) ? `pack${joined}` : joined;
  if (!safe) return "pack";
  return RESERVED.has(safe) || TAKEN.has(safe) ? `${safe}Pack` : safe;
}

export function packSlug(name: string): string {
  const slug = (name.match(/[A-Za-z0-9]+/g) ?? []).map((word) => word.toLowerCase()).join("-") || "pack";
  return BUILTIN_THEMES.has(slug) ? `${slug}-pack` : slug;
}

const key = (name: string) => (IDENTIFIER.test(name) && !RESERVED.has(name) ? name : JSON.stringify(name));

function wrapCall(call: Call, indent: string, end = ","): string {
  const flat = `${indent}${callText(call)}${end}`;
  if (flat.length <= WIDTH) return flat;
  const entries = Object.entries(call.options);
  const head = call.positional.length ? `${call.positional.join(", ")}, ` : "";
  const inner = `${indent}  `;
  const lines: string[] = [`${indent}${call.name}(${head}{`];
  let line = inner;
  const flush = () => {
    if (line.trim()) lines.push(line.replace(/\s+$/, ""));
    line = inner;
  };
  for (const [index, [name, item]] of entries.entries()) {
    const comma = index < entries.length - 1 ? "," : "";
    if (Array.isArray(item)) {
      flush();
      lines.push(listText(name, item, inner, comma));
      continue;
    }
    const piece = `${name}: ${valueText(item)}${comma}`;
    if (line.trim() && (line + " " + piece).length > WIDTH) flush();
    line += (line.trim() ? " " : "") + piece;
  }
  flush();
  lines.push(`${indent}})${end}`);
  return lines.join("\n");
}

function listText(name: string, items: readonly unknown[], indent: string, end: string): string {
  const flat = `${indent}${name}: ${valueText(items)}${end}`;
  if (flat.length <= WIDTH) return flat;
  const inner = `${indent}  `;
  return [`${indent}${name}: [`, ...items.map((item) => (isCall(item) ? wrapCall(item, inner) : `${inner}${valueText(item)},`)), `${indent}]${end}`].join("\n");
}

export function cueBody(cue: PackCue, indent: string): string {
  const lines: string[] = [];
  const inner = `${indent}  `;
  const gain = Math.round(cue.gain * 100) / 100;
  if (gain !== 1) lines.push(`${inner}gain: ${gain},`);
  const room = cueRoom(cue);
  if (room !== 1) lines.push(`${inner}room: ${room},`);
  if (cue.effects.length) lines.push(listText("effects", cue.effects.map(effectCall), inner, ","));
  if (cue.clips.length === 0) {
    lines.push(`${inner}layers: [],`);
  } else {
    lines.push(`${inner}layers: [`);
    for (const clip of cue.clips) lines.push(wrapCall(callFor(clip), `${inner}  `));
    lines.push(`${inner}],`);
  }
  return `{\n${lines.join("\n")}\n${indent}}`;
}

function importLine(names: string[], from: string): string {
  const flat = `import { ${names.join(", ")} } from "${from}";`;
  if (flat.length <= WIDTH) return flat;
  return `import {\n${names.map((name) => `  ${name},`).join("\n")}\n} from "${from}";`;
}

function imports(pack: Pack): string[] {
  const layers = new Set<string>();
  const effects = new Set<string>();
  for (const cue of pack.cues) {
    for (const clip of cue.clips) {
      layers.add(clip.kind);
      for (const slot of clip.effects ?? []) effects.add(slot.kind);
    }
    for (const slot of cue.effects) effects.add(slot.kind);
  }
  if (pack.space) effects.add(pack.space.kind);
  return [
    ...(layers.size ? [importLine(LAYER_ORDER.filter((kind) => layers.has(kind)), "@anaarsonist/ruido/layers")] : []),
    ...(effects.size ? [importLine([...effects].sort(), "@anaarsonist/ruido/effects")] : []),
  ];
}

export function packCode(pack: Pack): string {
  const id = packIdentifier(pack.name);
  const head = [`import { defineTheme, glass } from "@anaarsonist/ruido";`, ...imports(pack)];
  const settings = [
    "  extends: glass,",
    ...(pack.space === null ? ["  space: null,"] : pack.space ? [`  space: ${callText(spaceCall(pack.space))},`] : []),
  ];
  const seen = new Set<string>();
  const cues = pack.cues
    .filter((cue) => {
      if (seen.has(cue.name)) return false;
      seen.add(cue.name);
      return true;
    })
    .map((cue) => `    ${key(cue.name)}: ${cueBody(cue, "    ")},`);
  return `${head.join("\n")}

export const ${id} = defineTheme({
  name: ${JSON.stringify(packSlug(pack.name))},
${settings.map((line) => `${line}\n`).join("")}  cues: {
${cues.join("\n")}
  },
});
`;
}

export function usageCode(pack: Pack): string {
  const id = packIdentifier(pack.name);
  const first = pack.cues[0]?.name ?? "tap";
  return `import { setTheme, play } from "@anaarsonist/ruido";
import { ${id} } from "./${packSlug(pack.name)}";

setTheme(${id});
play(${JSON.stringify(first)});

// or in markup, once the theme is set
// <button data-ruido=${JSON.stringify(first)}>Save</button>
`;
}

export function packFilename(pack: Pack): string {
  return `${packSlug(pack.name)}.ts`;
}
