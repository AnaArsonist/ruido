"use client";

import { LayoutGroup, motion } from "motion/react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TextMorph } from "torph/react";
import styles from "./code-block.module.css";
import { tokenize, type Tone } from "./highlight";

const MOVE = { type: "spring", stiffness: 300, damping: 32 } as const;
const RESIZE = MOVE;

interface Piece {
  id: string;
  text: string;
  tone?: Tone;
}

function hash(text: string): string {
  let value = 0;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) | 0;
  return (value >>> 0).toString(36);
}

function lex(code: string): Piece[][] {
  const seen = new Map<string, number>();
  const salt = hash(code);
  return code.split("\n").map((line) =>
    tokenize(line).map((token) => {
      if (token.space) return { id: "", text: token.text };
      const count = seen.get(token.text) ?? 0;
      seen.set(token.text, count + 1);
      const id = token.glides ? `${token.text}#${count}` : `${salt}:${token.text}#${count}`;
      return { id, text: token.text, tone: token.tone };
    }),
  );
}

function MagicCode({ code }: { code: string }) {
  const scope = useId();
  const lines = lex(code);

  return (
    <LayoutGroup id={scope}>
      <pre className={styles.code}>
        <code>
          {lines.map((pieces, row) => (
            <span key={row} className={styles.line}>
              {pieces.length === 0 ? "\u200b" : null}
              {pieces.map((piece, column) =>
                piece.id ? (
                  <motion.span
                    key={piece.id}
                    layoutId={piece.id}
                    layout="position"
                    className={piece.tone ? styles[piece.tone] : undefined}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ layout: MOVE, opacity: { duration: 0.3, delay: 0.12 } }}
                  >
                    {piece.text}
                  </motion.span>
                ) : (
                  <span key={`space-${column}`}>{piece.text}</span>
                ),
              )}
            </span>
          ))}
        </code>
      </pre>
    </LayoutGroup>
  );
}

function AutoHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const element = inner.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div className={styles.resize} initial={false} animate={{ height }} transition={RESIZE}>
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

export function CodeBlock({
  code,
  prompt,
  hideScrollbar = false,
}: {
  code: string;
  prompt?: string;
  hideScrollbar?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  return (
    <div className={hideScrollbar ? `${styles.block} ${styles["no-scrollbar"]}` : styles.block}>
      {prompt ? (
        <pre className={styles.code}>
          <span className={styles.prompt}>{prompt}</span>
          <TextMorph as="code">{code}</TextMorph>
        </pre>
      ) : (
        <AutoHeight>
          <MagicCode code={code} />
        </AutoHeight>
      )}
      <button type="button" className={styles.copy} onClick={copy} data-ruido="success" data-ruido-emphasis="subtle">
        <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
      </button>
    </div>
  );
}
