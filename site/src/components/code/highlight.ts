export type Tone = "muted" | "string" | "part";

interface Token {
  text: string;
  tone?: Tone;
  space: boolean;
  glides: boolean;
}

const KEYWORDS = new Set(["import", "from", "export", "default", "function", "const", "let", "var", "return", "async", "await", "new", "if", "else", "type", "interface", "as"]);
const PARTS = new Set(["tone", "fm", "noise", "struck", "knock", "tick", "click", "air", "thud", "reverb", "room", "hall", "echo", "saturate"]);
const CALL = /^\s*\(/;
const PIECE =
  /(?<space>\s+)|(?<comment>\/\/.*)|(?<string>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(?<punct>=>|\.{3}|<\/|\/>|[{}()[\]<>])|(?<word>[A-Za-z_$@][\w$-]*|\d+(?:\.\d+)?)|(?<other>[^\s])/g;

export function tokenize(line: string): Token[] {
  return Array.from(line.matchAll(PIECE), (match) => {
    const groups = match.groups ?? {};
    const text = match[0];
    const called = groups.word && PARTS.has(text) && CALL.test(line.slice((match.index ?? 0) + text.length));
    const tone: Tone | undefined = groups.string
      ? "string"
      : called
        ? "part"
        : groups.comment || groups.punct || KEYWORDS.has(text)
          ? "muted"
          : undefined;
    return { text, tone, space: Boolean(groups.space), glides: !groups.punct && !groups.other };
  });
}
