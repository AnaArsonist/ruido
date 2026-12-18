"use client";

import { AnimatePresence, motion } from "motion/react";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { play } from "@anaarsonist/ruido";
import { TextMorph } from "torph/react";
import { useSoundSettings } from "@/components/sound/sound-settings";
import { Tabs } from "@/components/ui/tabs";
import { tokenize } from "@/components/code/highlight";
import { formatRendered, Waveform } from "@/components/sound/waveform";
import { compile, type Compiled } from "./compile";
import { insertPart, type Part } from "./palette";
import { Palette, type DragState } from "./parts";
import { PRESETS } from "./presets";
import styles from "./styles.module.css";

const STORAGE_KEY = "ruido:playground";
const PRESET_TABS = Object.keys(PRESETS).map((name) => ({ value: name, label: name }));

function load(): { preset: string; code: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { preset?: string; code?: string } | null;
    const preset = saved?.preset && PRESETS[saved.preset] ? saved.preset : "bell";
    return { preset, code: saved?.code ?? PRESETS[preset]! };
  } catch {
    return { preset: "bell", code: PRESETS.bell! };
  }
}

function Highlighted({ code }: { code: string }) {
  return code.split("\n").map((line, row) => (
    <Fragment key={row}>
      {tokenize(line).map((token, column) =>
        token.tone ? (
          <span key={column} className={styles[token.tone]}>
            {token.text}
          </span>
        ) : (
          token.text
        ),
      )}
      {"\n"}
    </Fragment>
  ));
}

function attempt(code: string): { compiled: Compiled | null; error: string | null } {
  try {
    return { compiled: compile(code), error: null };
  } catch (problem) {
    return { compiled: null, error: problem instanceof Error ? problem.message : String(problem) };
  }
}

export function Editor() {
  const { theme, emphasis } = useSoundSettings();
  const [initial] = useState(load);
  const [preset, setPreset] = useState(initial.preset);
  const [code, setCode] = useState(initial.code);
  const [result, setResult] = useState(() => attempt(initial.code));
  const [renderError, setRenderError] = useState<string | null>(null);
  const [meta, setMeta] = useState("");
  const [lastGood, setLastGood] = useState<Compiled | null>(result.compiled);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLPreElement>(null);
  const dropZone = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState>({ part: null, over: false });
  const [copied, setCopied] = useState(false);
  const playNext = useRef(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset, code }));
    const timer = setTimeout(() => {
      const next = attempt(code);
      setResult(next);
      setRenderError(null);
      if (next.compiled) setLastGood(next.compiled);
    }, 150);
    return () => clearTimeout(timer);
  }, [code, preset]);

  const playCurrent = (compiled: Compiled | null = lastGood) => {
    if (compiled) play(compiled.cue, { emphasis, theme, ...compiled.options });
  };

  useEffect(() => {
    if (!playNext.current || !result.compiled) return;
    playNext.current = false;
    play(result.compiled.cue, { emphasis, theme, ...result.compiled.options });
  }, [result, emphasis, theme]);

  const choose = (name: string) => {
    setPreset(name);
    setCode(PRESETS[name]!);
    playNext.current = true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      const next = attempt(event.currentTarget.value);
      setResult(next);
      if (next.compiled) {
        setLastGood(next.compiled);
        playCurrent(next.compiled);
      }
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const field = event.currentTarget;
      const { selectionStart, selectionEnd, value } = field;
      const next = `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}`;
      setCode(next);
      requestAnimationFrame(() => {
        if (textarea.current) textarea.current.selectionStart = textarea.current.selectionEnd = selectionStart + 2;
      });
    }
  };

  const add = (part: Part) => {
    const next = insertPart(code, part);
    if (!next) {
      setResult({ compiled: null, error: `Couldn't find a defineCue({ … }) to add ${part.name} to.` });
      return;
    }
    setCode(next);
    playNext.current = true;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  const syncScroll = () => {
    if (!mirror.current || !textarea.current) return;
    mirror.current.scrollTop = textarea.current.scrollTop;
    mirror.current.scrollLeft = textarea.current.scrollLeft;
  };

  const error = result.error ?? renderError;

  return (
    <div className={styles.layout}>
      <div className={styles.editor} data-invalid={error ? true : undefined}>
        <div className={styles.bar}>
          <Tabs label="Preset" items={PRESET_TABS} value={preset} onChange={choose} sound={false} />
          <div className={styles.actions}>
            <button type="button" className={styles.reset} data-ruido="close" data-ruido-emphasis="subtle" onClick={() => setCode(PRESETS[preset]!)}>
              Reset
            </button>
            <button type="button" className={styles.reset} data-ruido="success" data-ruido-emphasis="subtle" onClick={copy}>
              <TextMorph>{copied ? "Copied" : "Copy"}</TextMorph>
            </button>
          </div>
        </div>
        <div className={styles.source}>
          <pre ref={mirror} className={styles.mirror} aria-hidden="true">
            <Highlighted code={code} />
          </pre>
          <textarea
            ref={textarea}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={onKeyDown}
            onScroll={syncScroll}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            aria-label="Cue code"
          />
        </div>
      </div>
      <div className={styles.side}>
        <div
          ref={dropZone}
          className={styles.waveBox}
          data-armed={drag.part ? true : undefined}
          data-over={drag.over ? true : undefined}
        >
          <AnimatePresence>
            {drag.part ? (
              <motion.span
                className={styles.dropHint}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {drag.over ? `Drop to add ${drag.part.name}` : `Drag here to add ${drag.part.name}`}
              </motion.span>
            ) : null}
          </AnimatePresence>
          {lastGood ? (
            <Waveform
              cue={lastGood.cue}
              theme={theme}
              emphasis={emphasis}
              options={lastGood.options}
              height={96}
              pitch={6}
              weight={0.42}
              className={styles.wave}
              onRender={(rendered) => setMeta(`${lastGood.cue.layers.length} layers · ${formatRendered(rendered)}`)}
              onError={(problem) => setRenderError(problem instanceof Error ? problem.message : String(problem))}
            />
          ) : (
            <div className={styles.placeholder} />
          )}
        </div>
        <Palette target={dropZone} onAdd={add} onDrag={setDrag} />
        <div className={styles.row}>
          <button type="button" className={styles.play} onClick={() => playCurrent()}>
            Play
          </button>
          <span className={styles.meta}>{meta}</span>
        </div>
        {error ? <pre className={styles.error}>{error}</pre> : null}
        <div className={styles.help}>
          <h3>In scope</h3>
          <p>
            <code>defineCue</code>, <code>play</code>, <code>start</code>, every layer (<code>tone</code>, <code>fm</code>, <code>noise</code>,{" "}
            <code>struck</code>, <code>knock</code>, <code>tick</code>, <code>click</code>, <code>air</code>, <code>thud</code>), every effect (
            <code>reverb</code>, <code>room</code>, <code>hall</code>, <code>echo</code>, <code>saturate</code>) and the themes (<code>glass</code>,{" "}
            <code>wood</code>, <code>synth</code>). Import lines are optional.
          </p>
          <p>
            Drag a layer or effect onto the waveform, or click it, to add it to the cue. <kbd>⌘</kbd> <kbd>↵</kbd> plays. Your code
            is kept in this browser.
          </p>
        </div>
      </div>
    </div>
  );
}
