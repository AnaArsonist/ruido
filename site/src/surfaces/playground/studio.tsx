"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { play, renderToBuffer, type Handle } from "@anaarsonist/ruido";
import { motion, useReducedMotion } from "motion/react";
import { TextMorph } from "torph/react";
import { CodeBlock } from "@/components/code/code-block";
import { EMPHASES, useSoundSettings } from "@/components/sound/sound-settings";
import { Tabs } from "@/components/ui/tabs";
import { packCode, packFilename, usageCode } from "./codegen";
import { useDebounced, useHistory } from "./history";
import { CueCards } from "./cards";
import { ImportError, readPack } from "./import";
import { Inspector } from "./inspector";
import { PackBar } from "./packbar";
import {
  addEffect,
  buildCue,
  copyClip,
  copyCue,
  copyEffect,
  createClip,
  CUE_SCOPE,
  cueEnd,
  editClip,
  findEffect,
  nextCueName,
  previewTheme,
  replaceWithTemplate,
  sanitize,
  starterPack,
  TEMPLATES,
  uid,
  type Clip,
  type EffectSlot,
  type Pack,
  type PackCue,
  type PartKind,
  type SpaceSlot,
} from "./model";
import { Parts } from "./parts";
import { formatMs, OUT, Timeline } from "./timeline";
import styles from "./styles.module.css";

const STORAGE_KEY = "ruido:pack:v1";
const SPANS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6];
const WAVE_COLUMNS = 80;
const MAX_IMPORT_BYTES = 1_000_000;
const PROBLEM_MS = 3000;
const CODE_TABS = [
  { value: "pack", label: "Pack" },
  { value: "usage", label: "Usage" },
] as const;
const EMPHASIS_TABS = EMPHASES.map((emphasis) => ({
  value: emphasis,
  label: emphasis,
}));

function load(): { pack: Pack; active: string | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as {
      pack?: unknown;
      active?: unknown;
    } | null;
    const pack = sanitize(saved?.pack);
    if (pack)
      return {
        pack,
        active: typeof saved?.active === "string" ? saved.active : null,
      };
  } catch {}
  return { pack: starterPack(), active: null };
}

function fitSpan(end: number): number {
  return SPANS.find((span) => span >= end * 1.2) ?? Math.ceil(end * 1.2);
}

function columns(buffer: AudioBuffer, span: number, count: number): number[] {
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const perColumn = (span * buffer.sampleRate) / count;
  const peaks = Array.from({ length: count }, (_, column) => {
    let loudest = 0;
    const end = Math.min(left.length, Math.round((column + 1) * perColumn));
    for (let i = Math.round(column * perColumn); i < end; i++)
      loudest = Math.max(
        loudest,
        Math.abs(((left[i] ?? 0) + (right[i] ?? 0)) / 2),
      );
    return loudest;
  });
  const top = Math.max(...peaks);
  if (top <= 0) return peaks.map(() => 0);
  return peaks.map((value) =>
    value <= 0
      ? 0
      : Math.max(0, 1 + (20 * Math.log10(value / top)) / 42) ** 1.6,
  );
}

const settleFocus = () => {
  const active = document.activeElement as HTMLElement | null;
  if (active && active !== document.body && editable(active)) active.blur();
};

function editable(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  if (element.tagName === "INPUT")
    return !/^(range|checkbox|radio|button|submit|reset|color)$/.test(
      (element as HTMLInputElement).type,
    );
  return (
    element.isContentEditable ||
    element.tagName === "TEXTAREA" ||
    element.tagName === "SELECT"
  );
}

const PLAY_SHAPE = "M9 5.5 L9 18.5 L19.5 12 L19.5 12 Z";
const STOP_SHAPE = "M7 7 L7 17 L17 17 L17 7 Z";
const MORPH = { type: "spring", stiffness: 520, damping: 34 } as const;

function PlayButton({
  playing,
  disabled,
  name,
  onClick,
}: {
  playing: boolean;
  disabled: boolean;
  name: string;
  onClick: () => void;
}) {
  const reduced = useReducedMotion();
  return (
    <button
      type="button"
      className={styles.playButton}
      onClick={onClick}
      disabled={disabled}
      data-playing={playing || undefined}
      aria-label={playing ? `Stop ${name}` : `Play ${name}`}
      aria-keyshortcuts="Space"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <motion.path
          initial={false}
          animate={{ d: playing ? STOP_SHAPE : PLAY_SHAPE }}
          transition={reduced ? { duration: 0 } : MORPH}
        />
      </svg>
    </button>
  );
}

function loudest(buffer: AudioBuffer): number {
  let top = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const value of buffer.getChannelData(channel)) top = Math.max(top, Math.abs(value));
  }
  return top > 0 ? 20 * Math.log10(top) : -Infinity;
}

export function Studio() {
  const { emphasis, setEmphasis } = useSoundSettings();
  const [initial] = useState(load);
  const history = useHistory(() => initial.pack);
  const pack = history.value;
  const [activeId, setActiveId] = useState(() =>
    initial.pack.cues.some((cue) => cue.id === initial.active)
      ? initial.active!
      : initial.pack.cues[0]!.id,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [menuState, setMenuState] = useState<{
    cue: string;
    row: string;
  } | null>(null);
  const [ghost, setGhost] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [playhead, setPlayhead] = useState<{ token: number } | null>(null);
  const [wave, setWave] = useState<number[] | null>(null);
  const [peakDb, setPeakDb] = useState<number | null>(null);
  const [codeTab, setCodeTab] = useState<"pack" | "usage">("pack");
  const [renderError, setRenderError] = useState<string | null>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest || editor.current?.contains(target)) return;
      if (target.closest("[role='menu'], [role='dialog'], [role='listbox']")) return;
      setSelected(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [selected]);

  const cue = pack.cues.find((item) => item.id === activeId) ?? pack.cues[0]!;
  const end = cueEnd(cue);
  const menu = menuState?.cue === cue.id ? menuState.row : null;
  const openMenu = useCallback(
    (row: string | null) => setMenuState(row ? { cue: cue.id, row } : null),
    [cue.id],
  );

  const fitted = fitSpan(end);
  const span = held ?? fitted;
  const { commit, begin, live, end: endGesture, undo, redo, reset } = history;
  const { space } = pack;
  const theme = useMemo(() => previewTheme(space), [space]);

  const built = useMemo(() => buildCue(cue), [cue]);
  const settledCue = useDebounced(built, 90);
  const settledPack = useDebounced(pack, 200);

  useEffect(() => {
    const timer = setTimeout(
      () =>
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ pack, active: cue.id }),
        ),
      300,
    );
    return () => clearTimeout(timer);
  }, [pack, cue.id]);

  useEffect(() => {
    let cancelled = false;
    if (settledCue.layers.length === 0) return;
    renderToBuffer(settledCue, { theme, emphasis, sampleRate: 22050 })
      .then((buffer) => {
        if (cancelled) return;
        setRenderError(null);
        setWave(columns(buffer, span, WAVE_COLUMNS));
        setPeakDb(loudest(buffer));
      })
      .catch((problem: unknown) => {
        if (!cancelled)
          setRenderError(
            problem instanceof Error ? problem.message : String(problem),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [settledCue, theme, emphasis, span]);

  const updateCue = useCallback(
    (update: (cue: PackCue) => PackCue, group?: string) =>
      commit((current) => {
        let changed = false;
        const cues = current.cues.map((item) => {
          if (item.id !== cue.id) return item;
          const next = update(item);
          if (next !== item) changed = true;
          return next;
        });
        return changed ? { ...current, cues } : current;
      }, group),
    [commit, cue.id],
  );

  const updateClip = useCallback(
    (id: string, update: (clip: Clip) => Clip, group?: string) =>
      updateCue((current) => editClip(current, id, update), group),
    [updateCue],
  );

  const gesture = useMemo(
    () => ({
      begin,
      end: endGesture,
      live: (id: string, update: (clip: Clip) => Clip) =>
        live((current) => {
          let changed = false;
          const cues = current.cues.map((item) => {
            if (item.id !== cue.id) return item;
            const next = editClip(item, id, update);
            if (next !== item) changed = true;
            return next;
          });
          return changed ? { ...current, cues } : current;
        }),
      cue: (update: (cue: PackCue) => PackCue) =>
        live((current) => {
          let changed = false;
          const cues = current.cues.map((item) => {
            if (item.id !== cue.id) return item;
            const next = update(item);
            if (next !== item) changed = true;
            return next;
          });
          return changed ? { ...current, cues } : current;
        }),
    }),
    [begin, live, endGesture, cue.id],
  );

  const voices = useRef<Handle[]>([]);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function check() {
      voices.current = voices.current.filter((voice) => voice.playing);
      if (voices.current.length) frame = requestAnimationFrame(check);
      else setPlaying(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const playCue = useCallback(() => {
    if (built.layers.length === 0) return;
    voices.current.push(play(built, { theme, emphasis }));
    setPlaying(true);
    setPlayhead((current) => ({ token: (current?.token ?? 0) + 1 }));
  }, [built, theme, emphasis]);

  const stopCue = useCallback(() => {
    for (const voice of voices.current) voice.stop();
    voices.current = [];
    setPlaying(false);
    setPlayhead(null);
  }, []);

  const toggleCue = playing ? stopCue : playCue;

  const audition = useCallback(
    (id: string) => {
      const owner = findEffect(cue, id)?.scope;
      const row = owner ? ("cue" in owner ? OUT : owner.clip) : id;
      const solo = row === OUT ? buildCue(cue) : buildCue(cue, row);
      if (solo.layers.length) play(solo, { theme, emphasis });
    },
    [cue, theme, emphasis],
  );

  const trial = useRef<Handle | null>(null);
  const tryEffect = useCallback(
    (row: string, slot: EffectSlot) => {
      trial.current?.stop();
      trial.current = null;
      const next = addEffect(
        cue,
        row === OUT ? CUE_SCOPE : { clip: row },
        slot,
      );
      const solo = row === OUT ? buildCue(next) : buildCue(next, row);
      if (solo.layers.length) trial.current = play(solo, { theme, emphasis });
    },
    [cue, theme, emphasis],
  );

  const add = (kind: PartKind, offset?: number) => {
    const at = offset ?? 0;
    const next = createClip(kind, Math.round(at * 1000) / 1000);
    updateCue((current) => ({ ...current, clips: [...current.clips, next] }));
    setSelected(next.id);
    play(buildCue({ ...cue, clips: [next] }), { theme, emphasis });
  };

  const remove = useCallback(
    (id: string) => {
      const index = cue.clips.findIndex((item) => item.id === id);
      updateCue((current) => ({
        ...current,
        clips: current.clips.filter((item) => item.id !== id),
      }));
      const neighbour = cue.clips[index + 1] ?? cue.clips[index - 1];
      setSelected(neighbour?.id ?? null);
    },
    [cue.clips, updateCue],
  );

  const [fresh, setFresh] = useState<string | null>(null);
  const duplicate = useCallback(
    (id: string) => {
      const source = cue.clips.find((item) => item.id === id);
      const effect = source ? null : findEffect(cue, id);
      if (effect) {
        const copy = copyEffect(effect.slot);
        updateCue((current) =>
          addEffect(current, effect.scope, copy, effect.index + 1),
        );
        setFresh(copy.id);
        setSelected("cue" in effect.scope ? OUT : effect.scope.clip);
        return;
      }
      if (!source) return;
      const copy = copyClip(source);
      updateCue((current) => {
        const index = current.clips.findIndex((item) => item.id === id);
        const clips = [...current.clips];
        clips.splice(index + 1, 0, copy);
        return { ...current, clips };
      });
      setSelected(copy.id);
    },
    [cue, updateCue],
  );

  const stopTrial = () => {
    trial.current?.stop();
    trial.current = null;
  };

  const trySpace = (next: SpaceSlot | null | undefined) => {
    stopTrial();
    if (built.layers.length) trial.current = play(built, { theme: previewTheme(next), emphasis });
  };

  const tryTemplate = (name: string) => {
    stopTrial();
    const make = TEMPLATES[name];
    if (!make) return;
    const solo = buildCue({ id: "trial", name, ...make() });
    if (solo.layers.length) trial.current = play(solo, { theme, emphasis });
  };

  const addCue = (template = "blank") => {
    settleFocus();
    const make = TEMPLATES[template] ?? TEMPLATES.blank!;
    const fresh: PackCue = {
      id: uid("q"),
      name: nextCueName(pack),
      ...make(),
    };
    commit((current) => ({ ...current, cues: [...current.cues, fresh] }));
    setActiveId(fresh.id);
    setSelected(null);
    stopTrial();
    const built = buildCue(fresh);
    if (built.layers.length) play(built, { theme, emphasis });
  };

  const duplicateCue = (id: string) => {
    settleFocus();
    const source = pack.cues.find((item) => item.id === id);
    if (!source) return;
    const copy = copyCue(pack, source);
    commit((current) => {
      const index = current.cues.findIndex((item) => item.id === id);
      if (index === -1) return current;
      const cues = [...current.cues];
      cues.splice(index + 1, 0, copy);
      return { ...current, cues };
    });
    setActiveId(copy.id);
    setSelected(null);
  };

  const removeCue = (id: string) => {
    settleFocus();
    if (pack.cues.length <= 1) return;
    const index = pack.cues.findIndex((item) => item.id === id);
    if (index === -1) return;
    commit((current) => ({
      ...current,
      cues: current.cues.filter((item) => item.id !== id),
    }));
    if (id !== cue.id) return;
    setActiveId((pack.cues[index + 1] ?? pack.cues[index - 1])!.id);
    setSelected(null);
  };

  const applyTemplate = (name: string) => {
    if (!TEMPLATES[name]) return;
    settleFocus();
    const next = replaceWithTemplate(cue, name);
    updateCue((current) => ({ ...next, id: current.id, name: current.name }));
    setSelected(null);
    stopTrial();
    const built = buildCue(next);
    if (built.layers.length) play(built, { theme, emphasis });
  };

  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ text: string } | null>(null);
  const [dropping, setDropping] = useState(false);

  const importPack = async (source: string, read: () => Promise<string>) => {
    try {
      const { pack: next, omitted } = readPack(await read());
      settleFocus();
      stopTrial();
      stopCue();
      reset(next);
      setActiveId(next.cues[0]!.id);
      setSelected(null);
      setNotice(
        omitted.length
          ? `Imported ${source}, leaving out what the playground can't edit: ${omitted.join(", ")}.`
          : null,
      );
      setProblem(null);
    } catch (reason) {
      setProblem({ text: reason instanceof ImportError ? reason.message : "Can't read this pack" });
    }
  };

  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(() => setProblem(null), PROBLEM_MS);
    return () => clearTimeout(timer);
  }, [problem]);

  const importFile = (file: File) =>
    importPack(file.name, async () => {
      if (file.size > MAX_IMPORT_BYTES) throw new ImportError("Too large for a pack");
      return file.text();
    });

  const importClipboard = () =>
    importPack("from your clipboard", async () => {
      const text = await navigator.clipboard.readText().catch(() => {
        throw new ImportError("Clipboard is blocked");
      });
      if (!text.trim()) throw new ImportError("Clipboard is empty");
      if (text.length > MAX_IMPORT_BYTES) throw new ImportError("Too large for a pack");
      return text;
    });

  const onDropFile = useEffectEvent((file: File) => void importFile(file));

  useEffect(() => {
    const carriesFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const over = (event: DragEvent) => {
      if (!carriesFile(event)) return;
      event.preventDefault();
      setDropping(true);
    };
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDropping(false);
    };
    const drop = (event: DragEvent) => {
      if (!carriesFile(event)) return;
      event.preventDefault();
      setDropping(false);
      const file = event.dataTransfer?.files[0];
      if (file) onDropFile(file);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  const startOver = () => {
    setNotice(null);
    const fresh = starterPack();
    reset(fresh);
    setActiveId(fresh.cues[0]!.id);
    setSelected(null);
  };

  const download = () => {
    const blob = new Blob([packCode(pack)], { type: "text/typescript" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = packFilename(pack);
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const select = useCallback((id: string | null) => {
    settleFocus();
    setSelected(id);
  }, []);

  const parentOf = useCallback(
    (id: string): string | null => {
      if (id === OUT || cue.clips.some((item) => item.id === id)) return null;
      const found = findEffect(cue, id);
      if (!found) return null;
      return "cue" in found.scope ? OUT : found.scope.clip;
    },
    [cue],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (editable(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (mod && event.key.toLowerCase() === "d" && selected) {
        event.preventDefault();
        duplicate(selected);
      } else if (
        event.key.toLowerCase() === "e" &&
        !mod &&
        !event.altKey &&
        !event.defaultPrevented &&
        !(event.target as HTMLElement | null)?.closest?.(
          "[role='menu'], [role='dialog']",
        )
      ) {
        event.preventDefault();
        const row =
          selected &&
          selected !== OUT &&
          !cue.clips.some((item) => item.id === selected)
            ? parentOf(selected)
            : selected;
        openMenu(row ?? OUT);
      } else if (event.key === "Escape" && selected) {
        setSelected(parentOf(selected));
      }
    };
    const onSpace = (event: KeyboardEvent) => {
      if (event.key !== " " || event.metaKey || event.ctrlKey || event.altKey || editable(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "keydown" && !event.repeat) toggleCue();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onSpace, true);
    window.addEventListener("keyup", onSpace, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onSpace, true);
      window.removeEventListener("keyup", onSpace, true);
    };
  }, [
    undo,
    redo,
    selected,
    duplicate,
    toggleCue,
    cue.clips,
    parentOf,
    openMenu,
  ]);

  const code = useMemo(
    () => codeTab === "pack" ? packCode(settledPack) : usageCode(settledPack),
    [codeTab, settledPack],
  );

  return (
    <div className={styles.studio} data-dropping={dropping || undefined}>
      <PackBar
        pack={pack}
        inherited={
          pack.space === undefined && theme.space
            ? { kind: theme.space.kind, mix: theme.space.mix }
            : null
        }
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onName={(name) =>
          commit(
            (current) => (current.name === name ? current : { ...current, name }),
            "pack-name",
          )
        }
        onSpace={(next) =>
          commit((current) => {
            if (current.space === next) return current;
            const updated = { ...current };
            if (next === undefined) delete updated.space;
            else updated.space = next;
            return updated;
          })
        }
        onTrySpace={trySpace}
        onUndo={undo}
        onRedo={redo}
        onStartOver={startOver}
        problem={problem}
        onPaste={importClipboard}
        onFile={importFile}
      />

      {notice ? (
        <div className={styles.notice} role="status">
          <p>{notice}</p>
          <button type="button" className={styles.textButton} onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      <CueCards
        cues={pack.cues}
        activeId={cue.id}
        theme={theme}
        emphasis={emphasis}
        onSelect={(id) => {
          settleFocus();
          setActiveId(id);
          setSelected(null);
        }}
        onAdd={addCue}
        onTry={tryTemplate}
        onRemove={removeCue}
        onDuplicate={duplicateCue}
        onRename={(id, name) =>
          commit((current) =>
            current.cues.some((item) => item.id === id && item.name !== name)
              ? {
                  ...current,
                  cues: current.cues.map((item) =>
                    item.id === id ? { ...item, name } : item,
                  ),
                }
              : current,
          )
        }
      />

      <div className={styles.editorHead}>
        <div className={styles.headStart}>
          <h2 className={styles.cueCall}>
            <span>play(</span>
            {JSON.stringify(cue.name)}
            <span>)</span>
          </h2>
        </div>
        <div className={styles.transportEnd}>
          <span className={styles.duration}>
            <TextMorph>{`${formatMs(end)}ms`}</TextMorph>
          </span>
        </div>
      </div>

      <div className={styles.toolRow}>
        <Parts
          lanes={lanes}
          span={span}
          onAdd={add}
          onHover={(time) => {
            setGhost(time);
            setHeld((current) => (time === null ? null : (current ?? fitted)));
          }}
        />
        <Tabs
          label="Emphasis"
          items={EMPHASIS_TABS}
          value={emphasis}
          onChange={setEmphasis}
          sound={false}
        />
      </div>

      <div ref={editor} className={styles.editor}>
        <Timeline
          cue={cue}
          span={span}
          selected={selected}
          onSelect={setSelected}
          onAudition={audition}
          onRemove={remove}
          onNudge={(id, update) => updateClip(id, update, `nudge:${id}`)}
          onDragging={(dragging) => setHeld(dragging ? fitted : null)}
          gesture={gesture}
          lanes={lanes}
          wave={cue.clips.length ? wave : null}
          level={cue.clips.length ? peakDb : null}
          ghost={ghost}
          playhead={playhead}
          space={
            theme.space
              ? { kind: theme.space.kind, mix: theme.space.mix }
              : null
          }
          onCue={updateCue}
          onTry={tryEffect}
          onTemplate={applyTemplate}
          menu={menu}
          onMenu={openMenu}
          transport={
            <PlayButton
              playing={playing}
              disabled={cue.clips.length === 0}
              name={cue.name}
              onClick={toggleCue}
            />
          }
        />
        <Inspector
          key={cue.id}
          cue={cue}
          selected={selected}
          span={span}
          space={theme.space ? theme.space.kind : null}
          fresh={fresh}
          onSelect={select}
          onCue={updateCue}
          onAudition={audition}
          onDuplicate={duplicate}
          onRemoveClip={remove}
          onTry={tryEffect}
        />
      </div>

      {renderError ? <pre className={styles.error}>{renderError}</pre> : null}

      <div className={styles.output}>
        <div className={styles.outputBar}>
          <Tabs
            label="Code"
            items={CODE_TABS}
            value={codeTab}
            onChange={setCodeTab}
            sound={false}
          />
          <button
            type="button"
            className={styles.textButton}
            onClick={download}
          >
            Download {packFilename(pack)}
          </button>
        </div>
        <CodeBlock code={code} />
      </div>
    </div>
  );
}
