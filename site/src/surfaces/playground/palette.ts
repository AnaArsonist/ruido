export type Kind = "layers" | "effects";

export interface Part {
  name: string;
  kind: Kind;
  snippet: string;
}

export const PARTS: Part[] = [
  { name: "tone", kind: "layers", snippet: "tone({ frequency: 880, decay: 0.2, peak: 0.05 })" },
  { name: "fm", kind: "layers", snippet: "fm({ frequency: 440, ratio: 2, index: 2, decay: 0.4, peak: 0.05 })" },
  { name: "noise", kind: "layers", snippet: 'noise({ type: "bandpass", frequency: 3000, decay: 0.05, peak: 0.08 })' },
  { name: "struck", kind: "layers", snippet: 'struck({ frequency: 1200, material: "glass", decay: 0.5, peak: 0.04 })' },
  { name: "knock", kind: "layers", snippet: "knock(200, { decay: 0.03, peak: 0.1 })" },
  { name: "tick", kind: "layers", snippet: "tick(3000, { decay: 0.004, peak: 0.08 })" },
  { name: "click", kind: "layers", snippet: "click(2200, { peak: 0.12 })" },
  { name: "air", kind: "layers", snippet: "air(800, 4000, { decay: 0.2, peak: 0.05 })" },
  { name: "thud", kind: "layers", snippet: "thud(300, { decay: 0.06, peak: 0.3 })" },
  { name: "reverb", kind: "effects", snippet: "reverb({ mix: 0.2 })" },
  { name: "room", kind: "effects", snippet: "room({ mix: 0.15 })" },
  { name: "hall", kind: "effects", snippet: "hall({ mix: 0.3 })" },
  { name: "echo", kind: "effects", snippet: "echo({ time: 0.12, feedback: 0.4, mix: 0.2 })" },
  { name: "saturate", kind: "effects", snippet: "saturate({ drive: 3 })" },
];

const OPEN = new Set(["[", "(", "{"]);
const CLOSE = new Set(["]", ")", "}"]);
const QUOTES = new Set(['"', "'", "`"]);

function closing(code: string, open: number): number {
  let depth = 0;
  for (let i = open; i < code.length; i++) {
    const char = code[i]!;
    if (QUOTES.has(char)) {
      for (i++; i < code.length && code[i] !== char; i++) if (code[i] === "\\") i++;
      continue;
    }
    if (OPEN.has(char)) depth++;
    else if (CLOSE.has(char) && --depth === 0) return i;
  }
  return -1;
}

function indentAt(code: string, index: number): string {
  const start = code.lastIndexOf("\n", index - 1) + 1;
  return /^[ \t]*/.exec(code.slice(start))![0];
}

export function insertPart(code: string, part: Part): string | null {
  const key = new RegExp(`\\b${part.kind}\\s*:\\s*\\[`).exec(code);
  if (key) {
    const open = key.index + key[0].length - 1;
    const close = closing(code, open);
    if (close === -1) return null;
    const inner = code.slice(open + 1, close);
    const outer = indentAt(code, key.index);
    if (inner.trim() === "") {
      if (part.kind === "effects") return `${code.slice(0, open + 1)}${part.snippet}${code.slice(close)}`;
      return `${code.slice(0, open + 1)}\n${outer}  ${part.snippet},\n${outer}${code.slice(close)}`;
    }
    if (!inner.includes("\n")) {
      const head = code.slice(0, close).replace(/[\s,]*$/, "");
      return `${head}, ${part.snippet}${code.slice(close)}`;
    }
    const head = code.slice(0, close).replace(/\s*$/, "");
    const comma = head.endsWith(",") || head.endsWith("[") ? "" : ",";
    return `${head}${comma}\n${outer}  ${part.snippet},\n${outer}${code.slice(close)}`;
  }

  const cue = /defineCue\s*\(\s*\{/.exec(code);
  if (!cue) return null;
  const at = cue.index + cue[0].length;
  const indent = `${indentAt(code, cue.index)}  `;
  const entry =
    part.kind === "effects" ? `${indent}effects: [${part.snippet}],` : `${indent}layers: [\n${indent}  ${part.snippet},\n${indent}],`;
  return `${code.slice(0, at)}\n${entry}${code.slice(at)}`;
}
